import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { ActiveUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  create(
    @CurrentUser() user: ActiveUser,
    @Body() createLeadDto: CreateLeadDto,
  ) {
    return this.leadsService.create(user.companyId, user.userId, createLeadDto);
  }

  @Get()
  findAll(
    @CurrentUser('companyId') companyId: number,
    @Query() query: Record<string, any>,
  ) {
    return this.leadsService.findAll(companyId, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
  ) {
    return this.leadsService.findOne(companyId, +id);
  }

  @Patch(':id')
  update(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
    @Body() updateLeadDto: UpdateLeadDto,
  ) {
    return this.leadsService.update(companyId, +id, updateLeadDto);
  }

  @Delete(':id')
  remove(@CurrentUser('companyId') companyId: number, @Param('id') id: string) {
    return this.leadsService.remove(companyId, +id);
  }
}
