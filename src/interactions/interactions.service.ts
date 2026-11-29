import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInteractionDto } from './dto/create-interaction.dto';
import { AppError } from '../common/errors/app.error';
import { UserRole } from '@prisma/client';
import type { ActiveUser } from '../common/decorators/current-user.decorator';

@Injectable()
export class InteractionsService {
  constructor(private prisma: PrismaService) {}

  async create(user: ActiveUser, dto: CreateInteractionDto) {
    const roleScope =
      user.role === UserRole.SALES_AGENT ? { ownerId: user.userId } : {};

    // 1. التأكد إن العميل موجود في نفس الشركة ومعين للسيلز لو دوره SALES_AGENT
    const lead = await this.prisma.lead.findFirst({
      where: {
        id: dto.leadId,
        companyId: user.companyId,
        deletedAt: null,
        ...roleScope,
      },
    });

    if (!lead) {
      throw new AppError(
        `Lead with ID ${dto.leadId} not found or access denied`,
        404,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const interaction = await tx.interaction.create({
        data: {
          companyId: user.companyId,
          leadId: dto.leadId,
          userId: user.userId,
          type: dto.type,
          content: dto.content,
        },
        include: {
          user: { select: { id: true, name: true } },
        },
      });

      // تحديث وقت آخر تواصل، وجدولة متابعة لو مبعوتة
      const leadUpdateData: any = { lastContactAt: new Date() };

      if (dto.nextFollowUpAt) {
        const dueDate = new Date(dto.nextFollowUpAt);
        await tx.followUp.create({
          data: {
            companyId: user.companyId,
            leadId: dto.leadId,
            userId: user.userId,
            dueAt: dueDate,
            notes: dto.content || `Follow-up after ${dto.type}`,
          },
        });
        leadUpdateData.nextFollowUpAt = dueDate;
      }

      await tx.lead.update({
        where: { id: dto.leadId },
        data: leadUpdateData,
      });

      return interaction;
    });
  }

  async findByLead(user: ActiveUser, leadId: number) {
    const roleScope =
      user.role === UserRole.SALES_AGENT ? { ownerId: user.userId } : {};

    const lead = await this.prisma.lead.findFirst({
      where: {
        id: leadId,
        companyId: user.companyId,
        deletedAt: null,
        ...roleScope,
      },
    });

    if (!lead) {
      throw new AppError(
        `Lead with ID ${leadId} not found or access denied`,
        404,
      );
    }

    return this.prisma.interaction.findMany({
      where: { companyId: user.companyId, leadId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, role: true } },
      },
    });
  }
}
