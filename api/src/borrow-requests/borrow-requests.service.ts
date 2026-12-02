import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BorrowStatus } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { calculateFine } from './fine-calculator';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';

const allowedTransitions: Record<BorrowStatus, BorrowStatus[]> = {
  REQUESTED: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['BORROWED', 'CANCELLED'],
  REJECTED: [],
  BORROWED: ['RETURNED', 'OVERDUE'],
  OVERDUE: ['RETURNED'],
  RETURNED: [],
  CANCELLED: [],
};

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateBorrowRequestDto) {
    const book = await this.prisma.book.findUnique({ where: { id: dto.bookId } });
    if (!book) throw new NotFoundException('Book not found');
    return this.prisma.borrowRequest.create({
      data: { userId, bookId: book.id, bookTitle: book.title, bookAuthor: book.author },
    });
  }

  mine(userId: number) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      orderBy: { requestDate: 'desc' },
      include: { payment: { select: { status: true, reference: true } } },
    });
  }

  findAll() {
    return this.prisma.borrowRequest.findMany({
      orderBy: { requestDate: 'desc' },
      include: { user: { select: { id: true, email: true } } },
    });
  }

  async updateStatus(id: number, status: BorrowStatus) {
    return this.prisma.$transaction(async (tx) => {
      // A row lock makes concurrent librarian actions agree on one status.
      await tx.$queryRaw`SELECT "id" FROM "BorrowRequest" WHERE "id" = ${id} FOR UPDATE`;
      const request = await tx.borrowRequest.findUnique({ where: { id } });
      if (!request) throw new NotFoundException('Borrow request not found');
      if (!allowedTransitions[request.status].includes(status)) {
        throw new ConflictException('This status change is not allowed');
      }

      if (status === 'BORROWED') {
        const changed = await tx.book.updateMany({
          where: { id: request.bookId, availableCopies: { gt: 0 } },
          data: { availableCopies: { decrement: 1 } },
        });
        if (changed.count !== 1) throw new ConflictException('No copies are currently available');
        return tx.borrowRequest.update({
          where: { id },
          data: { status, dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) },
        });
      }

      if (status === 'RETURNED') {
        if (!request.dueDate) throw new ConflictException('The request has no due date');
        const returnDate = new Date();
        await tx.book.update({
          where: { id: request.bookId },
          data: { availableCopies: { increment: 1 } },
        });
        return tx.borrowRequest.update({
          where: { id },
          data: { status, returnDate, fineAmount: calculateFine(request.dueDate, returnDate) },
        });
      }

      return tx.borrowRequest.update({ where: { id }, data: { status } });
    });
  }
}
