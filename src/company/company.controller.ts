import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import { CompanyService } from './company.service';
import { UpdateCompanyDto } from './dto/update-company.dto';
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
@Controller('company')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  @Get('profile')
  getProfile(@CurrentUser() user: ActiveUser) {
    return this.companyService.getProfile(user.companyId);
  }

  @Patch('profile')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  updateProfile(
    @CurrentUser() user: ActiveUser,
    @Body() dto: UpdateCompanyDto,
  ) {
    return this.companyService.updateProfile(user.companyId, dto);
  }
}
