import 'dotenv/config';
import { randomUUID } from 'crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/common/configure-app';
import { PrismaService } from '../src/prisma/prisma.service';

// Explicit opt-in: these tests create and clean up isolated records in DATABASE_URL.
const describeDatabase = process.env.RUN_DB_E2E === '1' ? describe : describe.skip;

describeDatabase('Week 5 workflows (database e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let patronId: number;
  let otherPatronId: number;
  let librarianId: number;
  let bookId: number;
  let genreId: number;
  let spaceId: number;
  let requestId: number;
  let patronToken: string;
  let otherToken: string;
  let librarianToken: string;
  const unique = randomUUID();
  const oldKey = process.env.PAYSTACK_SECRET_KEY;
  const oldCallback = process.env.PAYSTACK_CALLBACK_URL;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const patron = await prisma.user.create({
      data: { email: `week5-patron-${unique}@example.test`, password: 'test-only' },
    });
    patronId = patron.id;
    const other = await prisma.user.create({
      data: { email: `week5-other-${unique}@example.test`, password: 'test-only' },
    });
    otherPatronId = other.id;
    const librarian = await prisma.user.create({
      data: { email: `week5-librarian-${unique}@example.test`, password: 'test-only', role: 'LIBRARIAN' },
    });
    librarianId = librarian.id;
    const genre = await prisma.genre.create({ data: { name: `Test ${unique}`, slug: `test-${unique}` } });
    genreId = genre.id;
    const book = await prisma.book.create({
      data: { title: 'Integration test book', author: 'Judith Kerubo', isbn: unique, description: 'Test record', genreId, totalCopies: 1, availableCopies: 1 },
    });
    bookId = book.id;
    const space = await prisma.space.create({ data: { name: `Test space ${unique}`, capacity: 2 } });
    spaceId = space.id;
    const jwt = new JwtService({ secret: process.env.JWT_SECRET });
    patronToken = jwt.sign({ sub: patronId }, { algorithm: 'HS256' });
    otherToken = jwt.sign({ sub: otherPatronId }, { algorithm: 'HS256' });
    librarianToken = jwt.sign({ sub: librarianId }, { algorithm: 'HS256' });
  }, 120000);

  afterAll(async () => {
    jest.restoreAllMocks();
    if (oldKey === undefined) delete process.env.PAYSTACK_SECRET_KEY;
    else process.env.PAYSTACK_SECRET_KEY = oldKey;
    if (oldCallback === undefined) delete process.env.PAYSTACK_CALLBACK_URL;
    else process.env.PAYSTACK_CALLBACK_URL = oldCallback;
    if (prisma) {
      if (requestId) await prisma.finePayment.deleteMany({ where: { borrowRequestId: requestId } });
      if (spaceId) await prisma.booking.deleteMany({ where: { spaceId } });
      if (bookId) await prisma.borrowRequest.deleteMany({ where: { bookId } });
      if (bookId) await prisma.book.deleteMany({ where: { id: bookId } });
      if (spaceId) await prisma.space.deleteMany({ where: { id: spaceId } });
      if (genreId) await prisma.genre.deleteMany({ where: { id: genreId } });
      const userIds = [patronId, otherPatronId, librarianId].filter((id) => id !== undefined);
      if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    if (app) await app.close();
  }, 120000);

  it('enforces auth, status transitions, inventory and server-calculated fines', async () => {
    await request(app.getHttpServer()).post('/borrow-requests').send({ bookId }).expect(401);
    await request(app.getHttpServer()).get('/admin/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`).expect(403);
    await request(app.getHttpServer()).get('/admin/bookings')
      .set('Authorization', `Bearer ${patronToken}`).expect(403);

    const created = await request(app.getHttpServer()).post('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`).send({ bookId }).expect(201);
    requestId = created.body.id;
    expect(created.body.status).toBe('REQUESTED');
    await request(app.getHttpServer()).post('/borrow-requests')
      .set('Authorization', `Bearer ${patronToken}`).send({ bookId }).expect(409);
    await request(app.getHttpServer()).patch(`/admin/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${patronToken}`).send({ status: 'APPROVED' }).expect(403);
    await request(app.getHttpServer()).patch(`/admin/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${librarianToken}`).send({ status: 'RETURNED' }).expect(409);
    await request(app.getHttpServer()).patch(`/admin/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${librarianToken}`).send({ status: 'APPROVED' }).expect(200);
    await request(app.getHttpServer()).patch(`/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${librarianToken}`).send({ status: 'BORROWED' }).expect(200);
    expect((await prisma.book.findUniqueOrThrow({ where: { id: bookId } })).availableCopies).toBe(0);
    await prisma.borrowRequest.update({ where: { id: requestId }, data: { dueDate: new Date(Date.now() - 2 * 86400000) } });
    const returned = await request(app.getHttpServer()).patch(`/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${librarianToken}`).send({ status: 'RETURNED' }).expect(200);
    expect(returned.body.fineAmount).toBeGreaterThanOrEqual(20);
    expect((await prisma.book.findUniqueOrThrow({ where: { id: bookId } })).availableCopies).toBe(1);
    await request(app.getHttpServer()).patch(`/borrow-requests/${requestId}`)
      .set('Authorization', `Bearer ${librarianToken}`).send({ status: 'RETURNED' }).expect(409);
    expect((await prisma.book.findUniqueOrThrow({ where: { id: bookId } })).availableCopies).toBe(1);
  }, 120000);

  it('rejects overlapping concurrent bookings and permits touching boundaries', async () => {
    const booking = { spaceId, date: '2027-04-12', startTime: '10:00', endTime: '11:00' };
    const results = await Promise.all([
      request(app.getHttpServer()).post('/bookings').set('Authorization', `Bearer ${patronToken}`).send(booking),
      request(app.getHttpServer()).post('/bookings').set('Authorization', `Bearer ${otherToken}`).send(booking),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    await request(app.getHttpServer()).post('/bookings')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ ...booking, startTime: '10:30', endTime: '11:30' }).expect(409);
    await request(app.getHttpServer()).post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ ...booking, startTime: '11:00', endTime: '12:00' }).expect(201);
    await request(app.getHttpServer()).post('/bookings')
      .set('Authorization', `Bearer ${patronToken}`)
      .send({ ...booking, date: '2027-02-30' }).expect(400);
  }, 120000);

  it('only marks the owner\'s fine paid after Paystack confirms reference, test domain, amount and currency', async () => {
    process.env.PAYSTACK_SECRET_KEY = 'sk_test_fake_for_automated_test';
    process.env.PAYSTACK_CALLBACK_URL = 'http://localhost:5173/payment/callback';
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, options) => {
      const payload = JSON.parse(String(options?.body)) as { reference: string };
      return { ok: true, json: async () => ({
        status: true, data: { reference: payload.reference, authorization_url: 'https://checkout.paystack.com/test-only' },
      }) } as Response;
    });
    await request(app.getHttpServer()).post(`/payments/borrow-requests/${requestId}/initialize`)
      .set('Authorization', `Bearer ${otherToken}`).expect(404);
    await request(app.getHttpServer()).post(`/payments/borrow-requests/${requestId}/initialize`)
      .set('Authorization', `Bearer ${patronToken}`).expect(201);
    const payment = await prisma.finePayment.findUniqueOrThrow({ where: { borrowRequestId: requestId } });
    const data = { status: 'success', domain: 'test', reference: payment.reference, currency: payment.currency };
    await request(app.getHttpServer()).post(`/payments/verify/${payment.reference}`)
      .set('Authorization', `Bearer ${otherToken}`).expect(404);
    const invalidResponses = [
      { ...data, amount: payment.amountMinor + 1 },
      { ...data, amount: payment.amountMinor, domain: 'live' },
      { ...data, amount: payment.amountMinor, reference: 'wrong-reference' },
      { ...data, amount: payment.amountMinor, currency: 'USD' },
      { ...data, amount: payment.amountMinor, status: 'failed' },
    ];
    for (const invalid of invalidResponses) {
      fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ status: true, data: invalid }) } as Response);
      await request(app.getHttpServer()).post(`/payments/verify/${payment.reference}`)
        .set('Authorization', `Bearer ${patronToken}`).expect(409);
    }
    expect((await prisma.borrowRequest.findUniqueOrThrow({ where: { id: requestId } })).finePaid).toBe(false);
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ status: true, data: { ...data, amount: payment.amountMinor } }) } as Response);
    await request(app.getHttpServer()).post(`/payments/verify/${payment.reference}`)
      .set('Authorization', `Bearer ${patronToken}`).expect(201);
    expect((await prisma.borrowRequest.findUniqueOrThrow({ where: { id: requestId } })).finePaid).toBe(true);
    await request(app.getHttpServer()).post(`/payments/verify/${payment.reference}`)
      .set('Authorization', `Bearer ${patronToken}`).expect(201);
  }, 120000);
});
