import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInteractionDto } from './dto/create-interaction.dto';
import { AppError } from '../common/errors/app.error';

@Injectable()
export class InteractionsService {
  constructor(private prisma: PrismaService) {}

  async create(companyId: number, userId: number, dto: CreateInteractionDto) {
    // 1. التأكد إن العميل موجود وتابع لنفس الشركة
    const lead = await this.prisma.lead.findFirst({
      where: { id: dto.leadId, companyId, deletedAt: null },
    });

    if (!lead) {
      throw new AppError(`Lead with ID ${dto.leadId} not found`, 404);
    }

    const now = new Date();
    const followUpDate = dto.nextFollowUpAt
      ? new Date(dto.nextFollowUpAt)
      : undefined;

    // 2. تنفيذ العمليات في Transaction واحدة لضمان تناسق البيانات
    return this.prisma.$transaction(async (tx) => {
      // أ) إنشاء سجل التفاعل
      const interaction = await tx.interaction.create({
        data: {
          companyId,
          leadId: dto.leadId,
          userId,
          type: dto.type,
          content: dto.content,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });

      // ب) لو السيلز حدد متابعة جاية، نكريتها في جدول FollowUp
      if (followUpDate) {
        await tx.followUp.create({
          data: {
            companyId,
            leadId: dto.leadId,
            userId,
            dueAt: followUpDate,
            notes: `Follow-up scheduled after ${dto.type}: ${dto.content.slice(0, 100)}`,
          },
        });
      }

      // ج) تحديث آخر تواصل (وأقرب متابعة لو اتحددت) في جدول Lead
      await tx.lead.update({
        where: { id: dto.leadId },
        data: {
          lastContactAt: now,
          ...(followUpDate ? { nextFollowUpAt: followUpDate } : {}),
        },
      });

      return interaction;
    });
  }

  // جلب كل التفاعلات الخاصة بعميل معين (Timeline)
  async findByLead(companyId: number, leadId: number) {
    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, companyId, deletedAt: null },
    });

    if (!lead) {
      throw new AppError(`Lead with ID ${leadId} not found`, 404);
    }

    const interactions = await this.prisma.interaction.findMany({
      where: { companyId, leadId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, role: true } },
      },
    });

    return {
      status: 'success',
      results: interactions.length,
      data: interactions,
    };
  }
}
