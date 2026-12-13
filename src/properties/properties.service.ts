import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { FilterPropertyDto } from './dto/filter-property.dto';
import { PrismaApiFeatures } from '../common/utils/prisma-api-features';
import { AppError } from '../common/errors/app.error';
import { PropertyMatchingService } from '../property-matching/property-matching.service';
import { UserRole } from '@prisma/client';

@Injectable()
export class PropertiesService {
  private readonly logger = new Logger(PropertiesService.name);

  constructor(
    private prisma: PrismaService,
    private propertyMatchingService: PropertyMatchingService,
  ) {}

  async create(companyId: number, userId: number, dto: CreatePropertyDto) {
    const area = await this.prisma.area.findFirst({
      where: { id: Number(dto.areaId), companyId },
    });

    if (!area) {
      throw new AppError(
        `Area with ID ${dto.areaId} not found in your company`,
        404,
      );
    }

    const { images, ...propertyData } = dto;

    const createdProperty = await this.prisma.property.create({
      data: {
        ...propertyData,
        areaId: Number(dto.areaId),
        createdBy: userId,
        companies: {
          create: {
            companyId,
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

    // تشغيل المطابقة تلقائياً لكل عملاء الشركة وتسجيلهم في LeadPropertyMatch
    if (createdProperty.status === 'AVAILABLE') {
      try {
        await this.propertyMatchingService.getMatchingLeadsForProperty(
          {
            userId,
            companyId,
            role: UserRole.ADMIN,
          },
          createdProperty.id,
        );
      } catch (err) {
        this.logger.warn(
          `Auto-matching skipped for property #${createdProperty.id}: ${(err as Error).message}`,
        );
      }
    }

    return createdProperty;
  }

  async findAll(companyId: number, query: FilterPropertyDto) {
    const { minPrice, maxPrice, ...restQuery } = query;

    const features = new PrismaApiFeatures(restQuery)
      .filter(['title', 'description'])
      .sort()
      .paginate()
      .build();

    const whereCondition: any = {
      ...features.where,
      deletedAt: null,
      companies: {
        some: { companyId },
      },
      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            price: {
              ...(minPrice !== undefined ? { gte: minPrice } : {}),
              ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
            },
          }
        : {}),
    };

    const [properties, total] = await Promise.all([
      this.prisma.property.findMany({
        where: whereCondition,
        orderBy: features.orderBy,
        skip: features.skip,
        take: features.take,
        include: {
          area: true,
          images: true,
          companies: {
            include: {
              company: {
                select: { id: true, name: true },
              },
            },
          },
          interactions: {
            where: { type: 'RESERVED' },
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: {
              lead: { select: { id: true, name: true, phone: true } },
              user: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.property.count({ where: whereCondition }),
    ]);

    return {
      status: 'success',
      results: properties.length,
      total,
      page: Number(query.page) || 1,
      totalPages: Math.ceil(total / features.take),
      data: properties,
    };
  }

  async findOne(companyId: number, id: number) {
    const property = await this.prisma.property.findFirst({
      where: {
        id,
        deletedAt: null,
        companies: { some: { companyId } },
      },
      include: {
        area: true,
        images: true,
        creator: { select: { id: true, name: true, email: true } },
        companies: {
          include: {
            company: {
              select: { id: true, name: true },
            },
          },
        },
        interactions: {
          where: { type: 'RESERVED' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            lead: { select: { id: true, name: true, phone: true } },
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!property) {
      throw new AppError(`Property with ID ${id} not found`, 404);
    }

    return property;
  }

  async update(companyId: number, id: number, dto: UpdatePropertyDto) {
    await this.findOne(companyId, id);

    const { images, removedImageIds, ...updateData } = dto;

    return this.prisma.$transaction(async (tx) => {
      if (removedImageIds && removedImageIds.length > 0) {
        await tx.propertyImage.deleteMany({
          where: {
            id: { in: removedImageIds },
            propertyId: id,
          },
        });
      }

      if (images && images.length > 0) {
        const lastImage = await tx.propertyImage.findFirst({
          where: { propertyId: id },
          orderBy: { sortOrder: 'desc' },
          select: { sortOrder: true },
        });
        let nextOrder = (lastImage?.sortOrder ?? -1) + 1;

        await tx.propertyImage.createMany({
          data: images.map((url) => ({
            propertyId: id,
            url,
            sortOrder: nextOrder++,
          })),
        });
      }

      return tx.property.update({
        where: { id },
        data: {
          ...updateData,
          ...(updateData.areaId ? { areaId: Number(updateData.areaId) } : {}),
        },
        include: {
          area: true,
          images: { orderBy: { sortOrder: 'asc' } },
        },
      });
    });
  }

  async remove(companyId: number, id: number) {
    await this.findOne(companyId, id);

    await this.prisma.property.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return {
      status: 'success',
      message: 'Property deleted successfully',
    };
  }
}
