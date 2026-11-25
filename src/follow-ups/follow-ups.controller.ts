import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { FollowUpsService } from './follow-ups.service';
import { CreateFollowUpDto } from './dto/create-follow-up.dto';
import { UpdateFollowUpStatusDto } from './dto/update-follow-up-status.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { ActiveUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('follow-ups')
export class FollowUpsController {
  constructor(private readonly followUpsService: FollowUpsService) {}

  @Post()
  create(
    @CurrentUser() user: ActiveUser,
    @Body() createFollowUpDto: CreateFollowUpDto,
  ) {
    return this.followUpsService.create(
      user.companyId,
      user.userId,
      createFollowUpDto,
    );
  }

  @Get()
  findAll(
    @CurrentUser('companyId') companyId: number,
    @Query() query: Record<string, any>,
  ) {
    return this.followUpsService.findAll(companyId, query);
  }

  @Patch(':id/status')
  updateStatus(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
    @Body() updateDto: UpdateFollowUpStatusDto,
  ) {
    return this.followUpsService.updateStatus(companyId, +id, updateDto);
  }
}
