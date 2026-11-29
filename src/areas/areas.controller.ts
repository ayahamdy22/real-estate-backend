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
import { AreasService } from './areas.service';
import { CreateAreaDto } from './dto/create-area.dto';
import { UpdateAreaDto } from './dto/update-area.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RolesGuard } from 'src/common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Leads')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('areas')
export class AreasController {
  constructor(private readonly areasService: AreasService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  @Post()
  create(
    @CurrentUser('companyId') companyId: number,
    @Body() createAreaDto: CreateAreaDto,
  ) {
    return this.areasService.create(companyId, createAreaDto);
  }

  @Get()
  findAll(
    @CurrentUser('companyId') companyId: number,
    @Query() query: Record<string, any>,
  ) {
    return this.areasService.findAll(companyId, query);
  }

  @Get(':id')
  findOne(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
  ) {
    return this.areasService.findOne(companyId, +id);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  @Patch(':id')
  update(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
    @Body() updateAreaDto: UpdateAreaDto,
  ) {
    return this.areasService.update(companyId, +id, updateAreaDto);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  @Delete(':id')
  remove(@CurrentUser('companyId') companyId: number, @Param('id') id: string) {
    return this.areasService.remove(companyId, +id);
  }
}
