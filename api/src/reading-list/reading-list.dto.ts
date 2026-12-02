import { ArrayMaxSize, IsArray, IsInt, Max, Min } from 'class-validator';

export class MergeReadingListDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(2147483647, { each: true })
  bookIds!: number[];
}
