import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReadingListService {
  constructor(private prisma: PrismaService) {}

  async findAll(userId: number) {
    const entries = await this.prisma.readingListEntry.findMany({
      where: {
        userId,
      },

      include: {
        book: {
          include: {
            genre: true,
          },
        },
      },

      orderBy: [{ addedAt: 'asc' }, { bookId: 'asc' }],
    });

    return entries.map((entry) => entry.book);
  }

  async merge(userId: number, bookIds: number[]) {
    const uniqueIds = [...new Set(bookIds)];

    if (uniqueIds.length > 0) {
      await this.prisma.readingListEntry.createMany({
        data: uniqueIds.map((bookId) => ({
          userId,
          bookId,
        })),

        skipDuplicates: true,
      });
    }

    return this.findAll(userId);
  }

  async remove(userId: number, bookId: number) {
    await this.prisma.readingListEntry.deleteMany({
      where: {
        userId,
        bookId,
      },
    });

    return this.findAll(userId);
  }

  async clear(userId: number) {
    await this.prisma.readingListEntry.deleteMany({
      where: {
        userId,
      },
    });

    return this.findAll(userId);
  }
}
