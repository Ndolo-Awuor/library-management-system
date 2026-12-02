import { Controller, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentsService } from './payments.service';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('borrow-requests/:id/initialize')
  initialize(@Req() req: { user: { id: number; email: string } }, @Param('id', ParseIntPipe) id: number) {
    return this.payments.initialize(req.user, id);
  }

  @Post('verify/:reference')
  verify(@Req() req: { user: { id: number } }, @Param('reference') reference: string) {
    return this.payments.verify(req.user.id, reference);
  }
}
