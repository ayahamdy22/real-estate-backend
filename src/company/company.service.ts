import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { AppError } from '../common/errors/app.error';

@Injectable()
export class CompanyService {
  constructor(private prisma: PrismaService) {}

  async getProfile(companyId: number) {
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        website: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            users: { where: { deletedAt: null } },
            leads: { where: { deletedAt: null } },
            properties: true,
          },
        },
      },
    });

    if (!company) {
      throw new AppError('Company not found', 404);
    }

    return company;
  }

  async updateProfile(companyId: number, dto: UpdateCompanyDto) {
    await this.getProfile(companyId);

    if (dto.name || dto.email) {
      const conflict = await this.prisma.company.findFirst({
        where: {
          id: { not: companyId },
          OR: [
            ...(dto.name ? [{ name: dto.name.trim() }] : []),
            ...(dto.email ? [{ email: dto.email.toLowerCase().trim() }] : []),
          ],
        },
      });

      if (conflict) {
        throw new AppError('Company name or email is already in use', 409);
      }
    }

    return this.prisma.company.update({
      where: { id: companyId },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.email !== undefined
          ? { email: dto.email.toLowerCase().trim() }
          : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
        ...(dto.website !== undefined ? { website: dto.website.trim() } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        website: true,
        updatedAt: true,
      },
    });
  }
}
