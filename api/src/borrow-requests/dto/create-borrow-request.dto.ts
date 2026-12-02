import { IsInt, Max, Min } from 'class-validator';

export class CreateBorrowRequestDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  bookId!: number;
}
