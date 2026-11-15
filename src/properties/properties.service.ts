import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
// import { PropertyStatus } from '@prisma/client';
import type { CreatePropertyDto } from './dto/create-property.dto';
import type { FilterPropertyDto } from './dto/filter-property.dto';
// import { contains } from 'class-validator';

@Injectable()
export class PropertiesService {
  constructor(private prisma: PrismaService) {}

  async create(companyId: number, userId: number, dto: CreatePropertyDto) {
    const { images, ...propertyData } = dto;
    return this.prisma.property.create({
      data: {
        ...propertyData,
        createdBy: userId,
        companies: {
          create: {
            companyId: companyId,
            partnerType: 'AGENCY',
          },
        },

        images:
          images && images.length > 0
            ? { create: images.map((url) => ({ url })) }
            : undefined,
      },
      include: {
        images: true,
        area: true,
      },
    });
  }

  async findAllByCompany(companyId: number, filters: FilterPropertyDto) {
    const { propertyType, status, minPrice, maxPrice, bedrooms, search } =
      filters;

    const whereCondition = {
      companies: {
        some: {
          companyId: companyId,
        },
      },
      deletedAt: null,
      propertyType: propertyType ? propertyType : undefined,
      status: status ? status : undefined,
      bedrooms: bedrooms ? Number(bedrooms) : undefined,
      price: {
        gte: minPrice ? Number(minPrice) : undefined,
        lte: maxPrice ? Number(maxPrice) : undefined,
      },
      OR: search
        ? [
            { title: { contains: search } },
            { description: { contains: search } },
          ]
        : undefined,
    };

    const [properties, total] = await this.prisma.$transaction([
      this.prisma.property.findMany({
        where: whereCondition,
        include: {
          area: true,
          images: true,
        },
      }),
      this.prisma.property.count({
        where: whereCondition,
      }),
    ]);

    return {
      total,
      properties,
    };
  }
}
