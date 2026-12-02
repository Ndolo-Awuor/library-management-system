import { randomUUID } from 'crypto';
import { BadGatewayException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type PaystackResponse = {
  status?: boolean;
  data?: {
    authorization_url?: string;
    reference?: string;
    status?: string;
    domain?: string;
    amount?: number;
    currency?: string;
  };
};

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  private secret() {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key || !key.startsWith('sk_test_')) {
      throw new ServiceUnavailableException('Paystack test mode is not configured');
    }
    return key;
  }

  private async paystack(path: string, init: RequestInit): Promise<PaystackResponse> {
    const key = this.secret();
    try {
      const response = await fetch(`https://api.paystack.co${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
      });
      const body = (await response.json()) as PaystackResponse;
      if (!response.ok || !body.status) throw new Error('Paystack rejected the request');
      return body;
    } catch {
      throw new BadGatewayException('Paystack test service could not confirm the request');
    }
  }

  async initialize(user: { id: number; email: string }, requestId: number) {
    // Check configuration before recording a payment attempt.
    this.secret();
    const request = await this.prisma.borrowRequest.findFirst({
      where: { id: requestId, userId: user.id },
      include: { payment: true },
    });
    if (!request) throw new NotFoundException('Borrow request not found');
    if (request.status !== 'RETURNED' || request.fineAmount <= 0 || request.finePaid) {
      throw new ConflictException('There is no unpaid fine for this request');
    }

    // One reference per fine prevents opening multiple payable sessions.
    const payment = await this.prisma.finePayment.upsert({
      where: { borrowRequestId: request.id },
      update: {},
      create: {
        borrowRequestId: request.id,
        reference: `library-${randomUUID()}`,
        amountMinor: request.fineAmount * 100,
      },
    });
    if (payment.status === 'PAID') throw new ConflictException('This fine is already paid');
    if (payment.amountMinor !== request.fineAmount * 100) {
      throw new ConflictException('The recorded payment amount no longer matches the fine');
    }
    if (payment.checkoutUrl) return { authorizationUrl: payment.checkoutUrl };

    const callbackUrl = process.env.PAYSTACK_CALLBACK_URL;
    if (!callbackUrl) throw new ServiceUnavailableException('Paystack callback URL is not configured');
    const result = await this.paystack('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: user.email,
        amount: payment.amountMinor,
        currency: payment.currency,
        reference: payment.reference,
        callback_url: callbackUrl,
      }),
    });
    const url = result.data?.authorization_url;
    let allowedUrl = false;
    try {
      const parsed = new URL(url || '');
      allowedUrl = parsed.protocol === 'https:' && parsed.hostname === 'checkout.paystack.com';
    } catch {
      allowedUrl = false;
    }
    if (!allowedUrl || result.data?.reference !== payment.reference) {
      throw new BadGatewayException('Paystack returned an invalid checkout session');
    }
    await this.prisma.finePayment.update({
      where: { id: payment.id },
      data: { checkoutUrl: url },
    });
    return { authorizationUrl: url };
  }

  async verify(userId: number, reference: string) {
    const payment = await this.prisma.finePayment.findUnique({
      where: { reference },
      include: { borrowRequest: true },
    });
    if (!payment || payment.borrowRequest.userId !== userId) {
      throw new NotFoundException('Payment not found');
    }
    if (payment.status === 'PAID' && payment.borrowRequest.finePaid) {
      return { paid: true };
    }
    const result = await this.paystack(`/transaction/verify/${encodeURIComponent(reference)}`, { method: 'GET' });
    const data = result.data;
    if (
      data?.status !== 'success' ||
      data.domain !== 'test' ||
      data.reference !== payment.reference ||
      data.amount !== payment.amountMinor ||
      data.currency !== payment.currency
    ) {
      throw new ConflictException('The test payment is not confirmed for this fine');
    }
    await this.prisma.$transaction(async (tx) => {
      const changed = await tx.borrowRequest.updateMany({
        where: {
          id: payment.borrowRequestId,
          userId,
          status: 'RETURNED',
          fineAmount: payment.amountMinor / 100,
        },
        data: { finePaid: true },
      });
      if (changed.count !== 1) throw new ConflictException('The fine has changed');
      await tx.finePayment.update({ where: { id: payment.id }, data: { status: 'PAID' } });
    });
    return { paid: true };
  }
}
