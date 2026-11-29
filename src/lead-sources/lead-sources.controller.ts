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
import { LeadSourcesService } from './lead-sources.service';
import { CreateLeadSourceDto } from './dto/create-lead-source.dto';
import { UpdateLeadSourceDto } from './dto/update-lead-source.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Leads')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('lead-sources')
export class LeadSourcesController {
  constructor(private readonly leadSourcesService: LeadSourcesService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  @Post()
  create(
    @CurrentUser('companyId') companyId: number,
    @Body() createLeadSourceDto: CreateLeadSourceDto,
  ) {
    return this.leadSourcesService.create(companyId, createLeadSourceDto);
  }

  @Get()
  findAll(
    @CurrentUser('companyId') companyId: number,
    @Query() query: Record<string, any>,
  ) {
    return this.leadSourcesService.findAll(companyId, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
  ) {
    return this.leadSourcesService.findOne(companyId, +id);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  @Patch(':id')
  update(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
    @Body() updateLeadSourceDto: UpdateLeadSourceDto,
  ) {
    return this.leadSourcesService.update(companyId, +id, updateLeadSourceDto);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  @Delete(':id')
  remove(@CurrentUser('companyId') companyId: number, @Param('id') id: string) {
    return this.leadSourcesService.remove(companyId, +id);
  }
}
