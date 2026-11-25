import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { AppError } from '../common/errors/app.error';
import { PrismaApiFeatures } from '../common/utils/prisma-api-features';

@Injectable()
export class LeadsService {
  constructor(private prisma: PrismaService) {}

  // create new lead
  async create(
    companyId: number,
    userId: number,
    createLeadDto: CreateLeadDto,
  ) {
    const existingLead = await this.prisma.lead.findFirst({
      where: {
        companyId,
        deletedAt: null,
        OR: [
          { phone: createLeadDto.phone },
          ...(createLeadDto.email ? [{ email: createLeadDto.email }] : []),
        ],
      },
      include: {
        owner: { select: { name: true } },
      },
    });

    if (existingLead) {
      const ownerName = existingLead.owner?.name || 'another agent';
      throw new AppError(
        `A lead with this phone or email already exists (${existingLead.name}), assigned to ${ownerName}`,
        409,
      );
    }

    // create if not exist
    return this.prisma.lead.create({
      data: {
        ...createLeadDto,
        companyId,
        createdBy: userId,
        ownerId: createLeadDto.ownerId || userId,
      },
    });
  }

  async findAll(companyId: number, query: Record<string, any>) {
    const features = new PrismaApiFeatures(query)
      .filter(['name', 'phone', 'email']) // الحقول المسموح فيها بالبحث النصي (?search=...)
      .sort()
      .paginate()
      .build();

    const whereCondition = {
      ...features.where,
      companyId,
      deletedAt: null,
    };

    const [leads, total] = await Promise.all([
      this.prisma.lead.findMany({
        where: whereCondition,
        orderBy: features.orderBy,
        skip: features.skip,
        take: features.take,
        include: {
          owner: { select: { id: true, name: true, email: true } },
          source: { select: { id: true, name: true } },
        },
      }),
      this.prisma.lead.count({ where: whereCondition }),
    ]);

    return {
      status: 'success',
      results: leads.length,
      total,
      page: Number(query.page) || 1,
      totalPages: Math.ceil(total / features.take),
      data: leads,
    };
  }

  async findOne(companyId: number, id: number) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, companyId, deletedAt: null },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        source: { select: { id: true, name: true } },
        interactions: true,
        followUps: true,
      },
    });

    if (!lead) {
      throw new AppError(`Lead with ID ${id} not found`, 404);
    }

    return lead;
  }

  async update(companyId: number, id: number, updateLeadDto: UpdateLeadDto) {
    await this.findOne(companyId, id);

    return this.prisma.lead.update({
      where: { id },
      data: updateLeadDto,
    });
  }

  async remove(companyId: number, id: number) {
    await this.findOne(companyId, id);

    return this.prisma.lead.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
