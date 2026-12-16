import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaApiFeatures } from '../common/utils/prisma-api-features';
import { AppError } from '../common/errors/app.error';
import { UserRole, UserStatus } from '@prisma/client';

import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  private readonly safeUserSelect = {
    id: true,
    companyId: true,
    name: true,
    email: true,
    phone: true,
    role: true,
    status: true,
    lastLoginAt: true,
    createdAt: true,
  };

  async create(companyId: number, currentUserRole: string, dto: CreateUserDto) {
    if (dto.role === UserRole.OWNER && currentUserRole !== UserRole.OWNER) {
      throw new AppError('Only a company OWNER can assign the OWNER role', 403);
    }

    const email = dto.email.toLowerCase().trim();

    // البحث بـ companyId + email لأن الـ Unique مركب في الـ Schema
    const existingUser = await this.prisma.user.findFirst({
      where: { companyId, email, deletedAt: null },
    });

    if (existingUser) {
      throw new AppError(
        'A user with this email already exists in your company',
        409,
      );
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        companyId,
        name: dto.name.trim(),
        email,
        password: hashedPassword,
        phone: dto.phone,
        role: dto.role,
        status: UserStatus.ACTIVE,
      },
      select: this.safeUserSelect,
    });
  }

  async findAll(companyId: number, query: Record<string, any>) {
    const features = new PrismaApiFeatures(query)
      .filter(['name', 'email', 'phone'])
      .sort()
      .paginate()
      .build();

    const whereCondition = {
      ...features.where,
      companyId,
      deletedAt: null,
    };

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where: whereCondition,
        orderBy: features.orderBy,
        skip: features.skip,
        take: features.take,
        select: {
          ...this.safeUserSelect,
          _count: {
            select: { ownedLeads: true },
          },
        },
      }),
      this.prisma.user.count({ where: whereCondition }),
    ]);

    return {
      status: 'success',
      results: users.length,
      total,
      page: Number(query.page) || 1,
      totalPages: Math.ceil(total / features.take),
      data: users,
    };
  }

  async findOne(companyId: number, id: number) {
    const user = await this.prisma.user.findFirst({
      where: { id, companyId, deletedAt: null },
      select: {
        ...this.safeUserSelect,
        _count: {
          select: { ownedLeads: true, followUps: true },
        },
      },
    });

    if (!user) {
      throw new AppError(`User with ID ${id} not found`, 404);
    }

    return user;
  }

  async update(
    companyId: number,
    currentUserRole: string,
    id: number,
    dto: UpdateUserDto,
  ) {
    const targetUser = await this.findOne(companyId, id);

    if (
      targetUser.role === UserRole.OWNER &&
      currentUserRole !== UserRole.OWNER
    ) {
      throw new AppError(
        'Only the company OWNER can modify an OWNER account',
        403,
      );
    }

    return this.prisma.user.update({
      where: { id },
      data: dto,
      select: this.safeUserSelect,
    });
  }

  async remove(companyId: number, currentUserId: number, id: number) {
    const targetUser = await this.findOne(companyId, id);

    if (targetUser.id === currentUserId) {
      throw new AppError('You cannot delete your own account', 400);
    }

    if (targetUser.role === UserRole.OWNER) {
      throw new AppError('The company OWNER account cannot be deleted', 403);
    }

    await this.prisma.user.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: UserStatus.SUSPENDED,
      },
    });

    return {
      status: 'success',
      message: 'User deactivated and removed successfully',
    };
  }

  async updateMyProfile(
    companyId: number,
    userId: number,
    dto: { name?: string; phone?: string },
  ) {
    await this.findOne(companyId, userId);

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
      },
      select: this.safeUserSelect,
    });
  }

  async changePassword(
    companyId: number,
    userId: number,
    dto: { currentPassword: string; newPassword: string },
  ) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, companyId, deletedAt: null },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const isMatch = await bcrypt.compare(dto.currentPassword, user.password);
    if (!isMatch) {
      throw new AppError('Current password is incorrect', 400);
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);

    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    return {
      status: 'success',
      message: 'Password updated successfully',
    };
  }
}
