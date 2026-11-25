import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFollowUpDto } from './dto/create-follow-up.dto';
import { UpdateFollowUpStatusDto } from './dto/update-follow-up-status.dto';
import { AppError } from '../common/errors/app.error';
import { PrismaApiFeatures } from '../common/utils/prisma-api-features';
import { FollowUpStatus } from '@prisma/client';

@Injectable()
export class FollowUpsService {
  constructor(private prisma: PrismaService) {}

  private async syncLeadNextFollowUp(
    tx: any,
    companyId: number,
    leadId: number,
  ) {
    const nextPending = await tx.followUp.findFirst({
      where: {
        companyId,
        leadId,
        status: FollowUpStatus.PENDING,
      },
      orderBy: { dueAt: 'asc' },
    });

    await tx.lead.update({
      where: { id: leadId },
      data: {
        nextFollowUpAt: nextPending ? nextPending.dueAt : null,
      },
    });
  }

  async create(companyId: number, userId: number, dto: CreateFollowUpDto) {
    const lead = await this.prisma.lead.findFirst({
      where: { id: dto.leadId, companyId, deletedAt: null },
    });

    if (!lead) {
      throw new AppError(`Lead with ID ${dto.leadId} not found`, 404);
    }

    return this.prisma.$transaction(async (tx) => {
      const followUp = await tx.followUp.create({
        data: {
          companyId,
          leadId: dto.leadId,
          userId,
          dueAt: new Date(dto.dueAt),
          notes: dto.notes,
        },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
        },
      });

      await this.syncLeadNextFollowUp(tx, companyId, dto.leadId);
      return followUp;
    });
  }

  async findAll(companyId: number, query: Record<string, any>) {
    const features = new PrismaApiFeatures(query)
      .filter(['notes'])
      .sort()
      .paginate()
      .build();

    const whereCondition = {
      ...features.where,
      companyId,
    };

    const [followUps, total] = await Promise.all([
      this.prisma.followUp.findMany({
        where: whereCondition,
        orderBy: query.sort ? features.orderBy : { dueAt: 'asc' },
        skip: features.skip,
        take: features.take,
        include: {
          lead: { select: { id: true, name: true, phone: true, status: true } },
          user: { select: { id: true, name: true } },
        },
      }),
      this.prisma.followUp.count({ where: whereCondition }),
    ]);

    return {
      status: 'success',
      results: followUps.length,
      total,
      page: Number(query.page) || 1,
      totalPages: Math.ceil(total / features.take),
      data: followUps,
    };
  }

  async updateStatus(
    companyId: number,
    id: number,
    dto: UpdateFollowUpStatusDto,
  ) {
    const existing = await this.prisma.followUp.findFirst({
      where: { id, companyId },
    });

    if (!existing) {
      throw new AppError(`Follow-up with ID ${id} not found`, 404);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.followUp.update({
        where: { id },
        data: {
          status: dto.status,
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          completedAt:
            dto.status === FollowUpStatus.COMPLETED ? new Date() : null,
        },
      });

      await this.syncLeadNextFollowUp(tx, companyId, existing.leadId);
      return updated;
    });
  }
}
