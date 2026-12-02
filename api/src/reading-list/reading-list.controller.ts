import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';

import { MergeReadingListDto } from './reading-list.dto';
import { ReadingListService } from './reading-list.service';

type AuthenticatedRequest = {
  user: {
    id: number;
  };
};

@UseGuards(JwtAuthGuard)
@Controller('reading-list')
export class ReadingListController {
  constructor(private readingList: ReadingListService) {}

  @Get()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.readingList.findAll(request.user.id);
  }

  @Post('merge')
  @HttpCode(200)
  merge(
    @Req() request: AuthenticatedRequest,
    @Body() dto: MergeReadingListDto,
  ) {
    return this.readingList.merge(request.user.id, dto.bookIds);
  }

  @Delete(':bookId')
  remove(
    @Req() request: AuthenticatedRequest,
    @Param('bookId', ParseIntPipe) bookId: number,
  ) {
    return this.readingList.remove(request.user.id, bookId);
  }

  @Delete()
  clear(@Req() request: AuthenticatedRequest) {
    return this.readingList.clear(request.user.id);
  }
}
