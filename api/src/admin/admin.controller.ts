import { Body, Controller, Get, Param, ParseIntPipe, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { BorrowRequestsService } from '../borrow-requests/borrow-requests.service';
import { UpdateBorrowStatusDto } from '../borrow-requests/dto/update-borrow-status.dto';
import { BookingsService } from '../bookings/bookings.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('LIBRARIAN')
export class AdminController {
  constructor(
    private readonly requests: BorrowRequestsService,
    private readonly bookings: BookingsService,
  ) {}

  @Get('borrow-requests')
  requestsList() {
    return this.requests.findAll();
  }

  @Patch('borrow-requests/:id')
  updateRequest(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBorrowStatusDto) {
    return this.requests.updateStatus(id, dto.status);
  }

  @Get('bookings')
  bookingsList() {
    return this.bookings.findAll();
  }

  @Patch('bookings/:id/cancel')
  cancelBooking(@Param('id', ParseIntPipe) id: number) {
    return this.bookings.cancel(id);
  }
}
