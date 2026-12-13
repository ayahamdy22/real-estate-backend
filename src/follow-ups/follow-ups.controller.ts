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
import {
  UpdateFollowUpDto,
  UpdateFollowUpStatusDto,
} from './dto/update-follow-up.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { ActiveUser } from '../common/decorators/current-user.decorator';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Leads')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('follow-ups')
export class FollowUpsController {
  constructor(private readonly followUpsService: FollowUpsService) {}

  @Post()
  create(@CurrentUser() user: ActiveUser, @Body() dto: CreateFollowUpDto) {
    return this.followUpsService.create(user, dto);
  }

  @Get()
  findAll(
    @CurrentUser() user: ActiveUser,
    @Query() query: Record<string, any>,
  ) {
    return this.followUpsService.findAll(user, query);
  }

  @Get('stats')
  getStats(@CurrentUser() user: ActiveUser) {
    return this.followUpsService.getStats(user);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: ActiveUser,
    @Param('id') id: string,
    @Body() dto: UpdateFollowUpDto,
  ) {
    return this.followUpsService.update(user, +id, dto);
  }

  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: ActiveUser,
    @Param('id') id: string,
    @Body() dto: UpdateFollowUpStatusDto,
  ) {
    return this.followUpsService.updateStatus(user, +id, dto);
  }
}
