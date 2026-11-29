import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { AssignLeadDto } from './dto/assign-lead.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { ActiveUser } from '../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Leads')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  create(
    @CurrentUser() user: ActiveUser,
    @Body() createLeadDto: CreateLeadDto,
  ) {
    return this.leadsService.create(user, createLeadDto);
  }

  @Get()
  findAll(
    @CurrentUser() user: ActiveUser,
    @Query() query: Record<string, any>,
  ) {
    return this.leadsService.findAll(user, query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: ActiveUser, @Param('id') id: string) {
    return this.leadsService.findOne(user, +id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: ActiveUser,
    @Param('id') id: string,
    @Body() updateLeadDto: UpdateLeadDto,
  ) {
    return this.leadsService.update(user, +id, updateLeadDto);
  }

  @Patch(':id/assign')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  assignLead(
    @CurrentUser() user: ActiveUser,
    @Param('id') id: string,
    @Body() assignLeadDto: AssignLeadDto,
  ) {
    return this.leadsService.assignLead(
      user.companyId,
      user.userId,
      +id,
      assignLeadDto.ownerId,
    );
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  remove(@CurrentUser() user: ActiveUser, @Param('id') id: string) {
    return this.leadsService.remove(user, +id);
  }
}
