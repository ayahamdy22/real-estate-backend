import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLeadSourceDto } from './dto/create-lead-source.dto';
import { UpdateLeadSourceDto } from './dto/update-lead-source.dto';
import { PrismaApiFeatures } from '../common/utils/prisma-api-features';
import { AppError } from '../common/errors/app.error';

@Injectable()
export class LeadSourcesService {
  constructor(private prisma: PrismaService) {}

  async create(companyId: number, dto: CreateLeadSourceDto) {
    const existing = await this.prisma.leadSource.findUnique({
      where: {
        companyId_name: {
          companyId,
          name: dto.name.trim(),
        },
      },
    });

    if (existing) {
      throw new AppError(
        `Lead source "${dto.name}" already exists in your company`,
        409,
      );
    }

    return this.prisma.leadSource.create({
      data: {
        ...dto,
        name: dto.name.trim(),
        companyId,
      },
    });
  }

  async findAll(companyId: number, query: Record<string, any>) {
    const features = new PrismaApiFeatures(query)
      .filter(['name'])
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

    const [sources, total] = await Promise.all([
      this.prisma.leadSource.findMany({
        where: whereCondition,
        orderBy: query.sort ? features.orderBy : { name: 'asc' },
        skip: features.skip,
        take: features.take,
        include: {
          _count: { select: { leads: true } },
        },
      }),
      this.prisma.leadSource.count({ where: whereCondition }),
    ]);

    return {
      status: 'success',
      results: sources.length,
      total,
      page: Number(query.page) || 1,
      totalPages: Math.ceil(total / features.take),
      data: sources,
    };
  }

  async findOne(companyId: number, id: number) {
    const source = await this.prisma.leadSource.findFirst({
      where: { id, companyId },
      include: {
        _count: { select: { leads: true } },
      },
    });

    if (!source) {
      throw new AppError(`Lead source with ID ${id} not found`, 404);
    }

    return source;
  }

  async update(companyId: number, id: number, dto: UpdateLeadSourceDto) {
    await this.findOne(companyId, id);

    return this.prisma.leadSource.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.name ? { name: dto.name.trim() } : {}),
      },
    });
  }

  async remove(companyId: number, id: number) {
    await this.findOne(companyId, id);

    await this.prisma.leadSource.delete({ where: { id } });

    return {
      status: 'success',
      message: 'Lead source deleted successfully',
    };
  }
}
