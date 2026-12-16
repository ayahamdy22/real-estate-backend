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
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ActiveUser } from '../common/decorators/current-user.decorator';
import { UserRole } from '@prisma/client';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ChangePasswordDto,
  UpdateMyProfileDto,
} from './dto/update-profile.dto';

@ApiTags('Leads')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  create(
    @CurrentUser() user: ActiveUser,
    @Body() createUserDto: CreateUserDto,
  ) {
    return this.usersService.create(user.companyId, user.role, createUserDto);
  }

  @Get()
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  findAll(
    @CurrentUser('companyId') companyId: number,
    @Query() query: Record<string, any>,
  ) {
    return this.usersService.findAll(companyId, query);
  }

  @Get('me')
  getMyProfile(@CurrentUser() user: ActiveUser) {
    return this.usersService.findOne(user.companyId, user.userId);
  }

  @Patch('me')
  updateMyProfile(
    @CurrentUser() user: ActiveUser,
    @Body() dto: UpdateMyProfileDto,
  ) {
    return this.usersService.updateMyProfile(user.companyId, user.userId, dto);
  }

  @Patch('me/password')
  changePassword(
    @CurrentUser() user: ActiveUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(user.companyId, user.userId, dto);
  }

  @Get(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.SALES_MANAGER)
  findOne(
    @CurrentUser('companyId') companyId: number,
    @Param('id') id: string,
  ) {
    return this.usersService.findOne(companyId, +id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  update(
    @CurrentUser() user: ActiveUser,
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.update(
      user.companyId,
      user.role,
      +id,
      updateUserDto,
    );
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  remove(@CurrentUser() user: ActiveUser, @Param('id') id: string) {
    return this.usersService.remove(user.companyId, user.userId, +id);
  }
}
