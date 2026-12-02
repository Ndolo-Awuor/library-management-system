import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BorrowRequestsModule } from '../borrow-requests/borrow-requests.module';
import { BookingsModule } from '../bookings/bookings.module';
import { AdminController } from './admin.controller';

@Module({
  imports: [AuthModule, BorrowRequestsModule, BookingsModule],
  controllers: [AdminController],
})
export class AdminModule {}
