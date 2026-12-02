import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  spaces() {
    return this.prisma.space.findMany({ orderBy: { name: 'asc' } });
  }

  async create(userId: number, dto: CreateBookingDto) {
    const parsedDate = new Date(`${dto.date}T00:00:00.000Z`);
    if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== dto.date) {
      throw new BadRequestException('Please provide a valid calendar date');
    }
    if (dto.startTime >= dto.endTime) {
      throw new BadRequestException('End time must be later than start time');
    }

    return this.prisma.$transaction(async (tx) => {
      // Every booking for the same space takes this lock before checking.
      // PostgreSQL releases it automatically when the transaction ends.
      const spaces = await tx.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "Space" WHERE "id" = ${dto.spaceId} FOR UPDATE
      `;
      if (spaces.length === 0) throw new NotFoundException('Space not found');
      const conflict = await tx.booking.findFirst({
        where: {
          spaceId: dto.spaceId,
          date: dto.date,
          status: 'CONFIRMED',
          startTime: { lt: dto.endTime },
          endTime: { gt: dto.startTime },
        },
      });
      if (conflict) throw new ConflictException('This space is already booked for that time');
      return tx.booking.create({ data: { ...dto, userId }, include: { space: true } });
    });
  }

  mine(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { space: true },
      orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
    });
  }

  findAll() {
    return this.prisma.booking.findMany({
      include: { space: true, user: { select: { id: true, email: true } } },
      orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
    });
  }

  async cancel(id: number) {
    const changed = await this.prisma.booking.updateMany({
      where: { id, status: 'CONFIRMED' },
      data: { status: 'CANCELLED' },
    });
    if (!changed.count) throw new NotFoundException('Confirmed booking not found');
    return this.prisma.booking.findUniqueOrThrow({ where: { id }, include: { space: true } });
  }
}
