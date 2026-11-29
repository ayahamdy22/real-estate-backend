import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAreaDto } from './dto/create-area.dto';
import { UpdateAreaDto } from './dto/update-area.dto';
import { PrismaApiFeatures } from '../common/utils/prisma-api-features';
import { AppError } from '../common/errors/app.error';

@Injectable()
export class AreasService {
  constructor(private prisma: PrismaService) {}

  async create(companyId: number, dto: CreateAreaDto) {
    const existing = await this.prisma.area.findUnique({
      where: {
        companyId_name: {
          companyId,
          name: dto.name.trim(),
        },
      },
    });

    if (existing) {
      throw new AppError(
        `Area "${dto.name}" already exists in your company`,
        409,
      );
    }

    return this.prisma.area.create({
      data: {
        ...dto,
        name: dto.name.trim(),
        companyId,
      },
    });
  }

  async findAll(companyId: number, query: Record<string, any>) {
    const features = new PrismaApiFeatures(query)
      .filter(['name', 'city', 'country'])
      .sort()
      .paginate()
      .build();

    if (features.where.isActive !== undefined) {
      features.where.isActive = features.where.isActive === 'true';
    }

    const whereCondition = {
      ...features.where,
      companyId,
    };

    const [areas, total] = await Promise.all([
      this.prisma.area.findMany({
        where: whereCondition,
        orderBy: query.sort ? features.orderBy : { name: 'asc' },
        skip: features.skip,
        take: features.take,
        include: {
          _count: {
            select: { propertyLocations: true, leadPreferences: true },
          },
        },
      }),
      this.prisma.area.count({ where: whereCondition }),
    ]);

    return {
      status: 'success',
      results: areas.length,
      total,
      page: Number(query.page) || 1,
      totalPages: Math.ceil(total / features.take),
      data: areas,
    };
  }

  async findOne(companyId: number, id: number) {
    const area = await this.prisma.area.findFirst({
      where: { id, companyId },
      include: {
        _count: {
          select: { propertyLocations: true, leadPreferences: true },
        },
      },
    });

    if (!area) {
      throw new AppError(`Area with ID ${id} not found`, 404);
    }

    return area;
  }

  async update(companyId: number, id: number, dto: UpdateAreaDto) {
    await this.findOne(companyId, id);

    return this.prisma.area.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.name ? { name: dto.name.trim() } : {}),
      },
    });
  }

  async remove(companyId: number, id: number) {
    const area = await this.findOne(companyId, id);

    if (area._count.propertyLocations > 0) {
      await this.prisma.area.update({
        where: { id },
        data: { isActive: false },
      });
      return {
        status: 'success',
        message:
          'Area has linked properties, so it was deactivated instead of deleted',
      };
    }

    await this.prisma.area.delete({ where: { id } });
    return {
      status: 'success',
      message: 'Area deleted successfully',
    };
  }
}
