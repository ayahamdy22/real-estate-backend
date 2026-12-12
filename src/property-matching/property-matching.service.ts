import { Injectable } from '@nestjs/common';
import { CreatePropertyMatchingDto } from './dto/create-property-matching.dto';
import { UpdateMatchStatusDto } from './dto/update-property-matching.dto';
import { PrismaService } from '../prisma/prisma.service';
import { AppError } from '../common/errors/app.error';
import {
  LeadPropertyInteractionType,
  MatchStatus,
  PropertyStatus,
  UserRole,
} from '@prisma/client';
import type { ActiveUser } from '../common/decorators/current-user.decorator';

@Injectable()
export class PropertyMatchingService {
  constructor(private prisma: PrismaService) {}

  // دالة مساعدة للتحقق من ملكية العميل وعزل بيانات السيلز
  private async validateLeadAccess(user: ActiveUser, leadId: number) {
    const roleScope =
      user.role === UserRole.SALES_AGENT ? { ownerId: user.userId } : {};

    const lead = await this.prisma.lead.findFirst({
      where: {
        id: leadId,
        companyId: user.companyId,
        deletedAt: null,
        ...roleScope,
      },
      include: {
        preferredAreas: { select: { areaId: true } },
      },
    });

    if (!lead) {
      throw new AppError(
        `Lead with ID ${leadId} not found or access denied`,
        404,
      );
    }

    return lead;
  }

  async runMatchingForLead(user: ActiveUser, leadId: number) {
    const lead = await this.validateLeadAccess(user, leadId);

    const companyProperties = await this.prisma.property.findMany({
      where: {
        deletedAt: null,
        status: PropertyStatus.AVAILABLE,
        companies: {
          some: { companyId: user.companyId },
        },
      },
      include: {
        area: { select: { id: true, name: true } },
      },
    });

    const preferredAreaIds = lead.preferredAreas.map((pa) => pa.areaId);
    const budgetMin = lead.budgetMin ? Number(lead.budgetMin) : null;
    const budgetMax = lead.budgetMax ? Number(lead.budgetMax) : null;

    const results: any[] = [];

    for (const property of companyProperties) {
      let score = 0;
      const reasons: string[] = [];
      const propPrice = Number(property.price);

      if (lead.propertyType) {
        if (property.propertyType === lead.propertyType) {
          score += 35;
          reasons.push(`Matches property type (${property.propertyType})`);
        }
      } else {
        score += 20;
      }

      if (budgetMin !== null || budgetMax !== null) {
        const min = budgetMin ?? 0;
        const max = budgetMax ?? Infinity;

        if (propPrice >= min && propPrice <= max) {
          score += 35;
          reasons.push('Within exact budget range');
        } else if (
          propPrice >= min * 0.85 &&
          propPrice <= (max === Infinity ? Infinity : max * 1.15)
        ) {
          score += 20;
          reasons.push('Close to budget (±15%)');
        }
      } else {
        score += 20;
      }

      if (preferredAreaIds.length > 0) {
        if (preferredAreaIds.includes(property.areaId)) {
          score += 20;
          reasons.push(`In preferred area (${property.area.name})`);
        }
      } else {
        score += 10;
      }

      if (lead.bedroomsMin !== null || lead.bedroomsMax !== null) {
        const bMin = lead.bedroomsMin ?? 0;
        const bMax = lead.bedroomsMax ?? 99;
        if (
          property.bedrooms !== null &&
          property.bedrooms >= bMin &&
          property.bedrooms <= bMax
        ) {
          score += 10;
          reasons.push(`Matches bedrooms (${property.bedrooms})`);
        }
      } else {
        score += 5;
      }

      // نحفظ فقط العقارات اللي حققت تطابق 40% فأكثر
      if (score >= 40) {
        const match = await this.prisma.leadPropertyMatch.upsert({
          where: {
            leadId_propertyId: {
              leadId: lead.id,
              propertyId: property.id,
            },
          },
          update: {
            score,
            reason: reasons.join(' | ') || 'General match',
          },
          create: {
            leadId: lead.id,
            propertyId: property.id,
            score,
            status: MatchStatus.SUGGESTED,
            reason: reasons.join(' | ') || 'General match',
          },
          include: {
            property: {
              include: {
                area: { select: { id: true, name: true } },
                images: { take: 1, orderBy: { sortOrder: 'asc' } },
              },
            },
          },
        });

        results.push(match);
      }
    }

    results.sort((a, b) => Number(b.score) - Number(a.score));

    return {
      status: 'success',
      leadId: lead.id,
      matchesCount: results.length,
      data: results,
    };
  }

  async getMatchesForLead(user: ActiveUser, leadId: number) {
    await this.validateLeadAccess(user, leadId);

    const matches = await this.prisma.leadPropertyMatch.findMany({
      where: { leadId },
      orderBy: { score: 'desc' },
      include: {
        property: {
          include: {
            area: { select: { id: true, name: true, city: true } },
            images: { orderBy: { sortOrder: 'asc' } },
          },
        },
      },
    });

    return {
      status: 'success',
      results: matches.length,
      data: matches,
    };
  }

  async updateMatchStatus(
    user: ActiveUser,
    matchId: number,
    dto: UpdateMatchStatusDto,
  ) {
    const match = await this.prisma.leadPropertyMatch.findUnique({
      where: { id: matchId },
    });

    if (!match) {
      throw new AppError(`Match with ID ${matchId} not found`, 404);
    }

    await this.validateLeadAccess(user, match.leadId);

    return this.prisma.leadPropertyMatch.update({
      where: { id: matchId },
      data: { status: dto.status },
      include: {
        property: { select: { id: true, title: true, price: true } },
      },
    });
  }

  async recordPropertyInteraction(
    user: ActiveUser,
    dto: CreatePropertyMatchingDto,
  ) {
    const lead = await this.validateLeadAccess(user, dto.leadId);

    const property = await this.prisma.property.findFirst({
      where: {
        id: dto.propertyId,
        deletedAt: null,
        companies: { some: { companyId: user.companyId } },
      },
    });

    if (!property) {
      throw new AppError(
        `Property with ID ${dto.propertyId} not found in your company`,
        404,
      );
    }

    if (
      dto.type === LeadPropertyInteractionType.RESERVED &&
      property.status === PropertyStatus.RESERVED
    ) {
      throw new AppError(
        `Property #${property.id} is already reserved. Release the current reservation first.`,
        409,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const interaction = await tx.leadPropertyInteraction.create({
        data: {
          companyId: user.companyId,
          leadId: dto.leadId,
          propertyId: dto.propertyId,
          userId: user.userId,
          type: dto.type,
          notes: dto.notes,
        },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
          property: {
            select: { id: true, title: true, price: true, status: true },
          },
          user: { select: { id: true, name: true } },
        },
      });

      const leadUpdateData: any = { lastContactAt: new Date() };

      if (dto.type === LeadPropertyInteractionType.RESERVED) {
        await tx.property.update({
          where: { id: dto.propertyId },
          data: { status: PropertyStatus.RESERVED },
        });

        await tx.interaction.create({
          data: {
            companyId: user.companyId,
            leadId: dto.leadId,
            userId: user.userId,
            type: 'NOTE',
            content: `Reserved property: ${property.title}${dto.notes ? ` — ${dto.notes}` : ''}`,
          },
        });

        const followUpDueAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await tx.followUp.create({
          data: {
            companyId: user.companyId,
            leadId: dto.leadId,
            userId: user.userId,
            dueAt: followUpDueAt,
            notes: `Follow up on reservation for "${property.title}"`,
          },
        });

        leadUpdateData.nextFollowUpAt = followUpDueAt;
        if (
          lead.status === 'INQUIRY' ||
          lead.status === 'QUALIFIED' ||
          lead.status === 'SERIOUS' ||
          lead.status === 'VIEWING'
        ) {
          leadUpdateData.status = 'NEGOTIATION';
        }
      }

      await tx.lead.update({
        where: { id: dto.leadId },
        data: leadUpdateData,
      });

      const statusMap: Partial<
        Record<LeadPropertyInteractionType, MatchStatus>
      > = {
        [LeadPropertyInteractionType.INTERESTED]: MatchStatus.INTERESTED,
        [LeadPropertyInteractionType.REJECTED]: MatchStatus.REJECTED,
        [LeadPropertyInteractionType.RESERVED]: MatchStatus.CONVERTED,
      };

      const mappedStatus = statusMap[dto.type];
      if (mappedStatus) {
        await tx.leadPropertyMatch.updateMany({
          where: { leadId: dto.leadId, propertyId: dto.propertyId },
          data: { status: mappedStatus },
        });
      }

      return interaction;
    });
  }

  async releaseReservation(
    user: ActiveUser,
    propertyId: number,
    notes?: string,
  ) {
    const property = await this.prisma.property.findFirst({
      where: {
        id: propertyId,
        deletedAt: null,
        companies: { some: { companyId: user.companyId } },
      },
    });

    if (!property) {
      throw new AppError(
        `Property with ID ${propertyId} not found in your company`,
        404,
      );
    }

    if (property.status !== PropertyStatus.RESERVED) {
      throw new AppError(
        `Property #${property.id} is not currently reserved`,
        400,
      );
    }

    const latestReservation =
      await this.prisma.leadPropertyInteraction.findFirst({
        where: {
          companyId: user.companyId,
          propertyId,
          type: LeadPropertyInteractionType.RESERVED,
        },
        orderBy: { createdAt: 'desc' },
      });

    return this.prisma.$transaction(async (tx) => {
      const updatedProperty = await tx.property.update({
        where: { id: propertyId },
        data: { status: PropertyStatus.AVAILABLE },
      });

      let logEntry = null;
      if (latestReservation) {
        logEntry = await tx.leadPropertyInteraction.create({
          data: {
            companyId: user.companyId,
            leadId: latestReservation.leadId,
            propertyId,
            userId: user.userId,
            type: LeadPropertyInteractionType.REJECTED,
            notes:
              notes?.trim() || 'Reservation released; unit set to AVAILABLE',
          },
          include: {
            lead: { select: { id: true, name: true, phone: true } },
            user: { select: { id: true, name: true } },
          },
        });

        await tx.interaction.create({
          data: {
            companyId: user.companyId,
            leadId: latestReservation.leadId,
            userId: user.userId,
            type: 'NOTE',
            content: `Released reservation for property: ${property.title}${notes?.trim() ? ` — ${notes.trim()}` : ''}`,
          },
        });

        await tx.leadPropertyMatch.updateMany({
          where: {
            leadId: latestReservation.leadId,
            propertyId,
            status: MatchStatus.CONVERTED,
          },
          data: { status: MatchStatus.INTERESTED },
        });
      }

      return {
        status: 'success',
        property: updatedProperty,
        releasedLog: logEntry,
      };
    });
  }

  async getLeadPropertyInteractions(user: ActiveUser, leadId: number) {
    await this.validateLeadAccess(user, leadId);

    return this.prisma.leadPropertyInteraction.findMany({
      where: { companyId: user.companyId, leadId },
      orderBy: { createdAt: 'desc' },
      include: {
        property: {
          select: { id: true, title: true, price: true, status: true },
        },
        user: { select: { id: true, name: true } },
      },
    });
  }
}
