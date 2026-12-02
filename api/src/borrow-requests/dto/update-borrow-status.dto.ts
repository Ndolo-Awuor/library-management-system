import { IsEnum } from 'class-validator';
import { BorrowStatus } from '../../../generated/prisma/client';

export class UpdateBorrowStatusDto {
  @IsEnum(BorrowStatus)
  status!: BorrowStatus;
}
