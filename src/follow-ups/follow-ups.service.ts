import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFollowUpDto } from './dto/create-follow-up.dto';
import {
  UpdateFollowUpDto,
  UpdateFollowUpStatusDto,
} from './dto/update-follow-up.dto';
import { AppError } from '../common/errors/app.error';
import { PrismaApiFeatures } from '../common/utils/prisma-api-features';
import { FollowUpStatus, UserRole } from '@prisma/client';
import type { ActiveUser } from '../common/decorators/current-user.decorator';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class FollowUpsService {
  constructor(private prisma: PrismaService) {}
  private readonly logger = new Logger(FollowUpsService.name);

  private ensureNotPastDueDate(dueAt: string | Date) {
    const dueDate = new Date(dueAt);
    if (Number.isNaN(dueDate.getTime())) {
      throw new AppError('Invalid follow-up due date', 400);
    }

    const minAllowedTime = Date.now() - 60 * 1000;
    if (dueDate.getTime() < minAllowedTime) {
      throw new AppError('Follow-up due date cannot be in the past', 400);
    }
  }

  /**
   * Start (inclusive) and end (exclusive) of "today" in the app timezone.
   * Used by both the list filter and the stats so the card count and the
   * list always match. Set APP_TIMEZONE to any IANA zone (default: Cairo).
   */
  private getTodayRange(timeZone = process.env.APP_TIMEZONE || 'Africa/Cairo') {
    const now = new Date();

    const [y, m, d] = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .format(now)
      .split('-')
      .map(Number);

    const zoneOffset = (date: Date) => {
      const inZone = new Date(date.toLocaleString('en-US', { timeZone }));
      const inUtc = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
      return inZone.getTime() - inUtc.getTime();
    };

    const midnight = (year: number, month: number, day: number) => {
      const guess = new Date(Date.UTC(year, month, day));
      return new Date(guess.getTime() - zoneOffset(guess));
    };

    return {
      start: midnight(y, m - 1, d),
      end: midnight(y, m - 1, d + 1),
    };
  }

  private async syncLeadNextFollowUp(
    tx: any,
    companyId: number,
    leadId: number,
  ) {
    const nextPending = await tx.followUp.findFirst({
      where: {
        companyId,
        leadId,
        status: { in: [FollowUpStatus.PENDING, FollowUpStatus.OVERDUE] },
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

  async create(user: ActiveUser, dto: CreateFollowUpDto) {
    this.ensureNotPastDueDate(dto.dueAt);

    const roleScope =
      user.role === UserRole.SALES_AGENT ? { ownerId: user.userId } : {};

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
      const followUp = await tx.followUp.create({
        data: {
          companyId: user.companyId,
          leadId: dto.leadId,
          userId: user.userId,
          dueAt: new Date(dto.dueAt),
          notes: dto.notes,
        },
        include: {
          lead: { select: { id: true, name: true, phone: true } },
        },
      });

      await this.syncLeadNextFollowUp(tx, user.companyId, dto.leadId);
      return followUp;
    });
  }

  async findAll(user: ActiveUser, query: Record<string, any>) {
    const features = new PrismaApiFeatures(query)
      .filter(['notes'])
      .sort()
      .paginate()
      .build();

    // Explicit sort: simple Prisma path (dueToday is not applied here)
    if (query.sort) {
      const roleScope =
        user.role === UserRole.SALES_AGENT
          ? { lead: { ownerId: user.userId, deletedAt: null } }
          : { lead: { deletedAt: null } };

      const whereCondition = {
        ...features.where,
        ...roleScope,
        companyId: user.companyId,
      };

      const total = await this.prisma.followUp.count({
        where: whereCondition,
      });

      const followUps = await this.prisma.followUp.findMany({
        where: whereCondition,
        orderBy: features.orderBy,
        skip: features.skip,
        take: features.take,
        include: {
          lead: { select: { id: true, name: true, phone: true, status: true } },
          user: { select: { id: true, name: true } },
        },
      });

      return {
        status: 'success',
        results: followUps.length,
        total,
        page: Number(query.page) || 1,
        totalPages: Math.ceil(total / features.take),
        data: followUps,
      };
    }

    // Default path: smart ordering (overdue first) with raw SQL
    const conditions: string[] = [`f.companyId = ?`, `l.deletedAt IS NULL`];
    const params: any[] = [user.companyId];

    if (user.role === UserRole.SALES_AGENT) {
      conditions.push(`l.ownerId = ?`);
      params.push(user.userId);
    }

    if (query.status && Object.values(FollowUpStatus).includes(query.status)) {
      conditions.push(`f.status = ?`);
      params.push(query.status);
    }

    const wantsDueToday = query.dueToday === true || query.dueToday === 'true';

    if (wantsDueToday) {
      const { start, end } = this.getTodayRange();
      // Same definition as getStats().dueToday
      conditions.push(`f.status IN ('PENDING', 'OVERDUE')`);
      conditions.push(`f.dueAt >= ? AND f.dueAt < ?`);
      params.push(start, end);
    }

    if (typeof query.notes === 'string' && query.notes.trim()) {
      conditions.push(`f.notes LIKE ?`);
      params.push(`%${query.notes.trim()}%`);
    }

    const whereSql = conditions.join(' AND ');

    // Count with the exact same conditions as the page query
    const countRows = await this.prisma.$queryRawUnsafe<
      Array<{ total: bigint | number }>
    >(
      `
      SELECT COUNT(*) AS total
      FROM FollowUp f
      INNER JOIN \`Lead\` l ON l.id = f.leadId
      WHERE ${whereSql}
      `,
      ...params,
    );
    const total = Number(countRows[0]?.total ?? 0);

    const rankExpr = `
      CASE
        WHEN f.status = 'OVERDUE' OR (f.status = 'PENDING' AND f.dueAt < NOW(3)) THEN 0
        WHEN f.status = 'PENDING' THEN 1
        ELSE 2
      END
    `;

    const orderedRows = await this.prisma.$queryRawUnsafe<
      Array<{ id: number }>
    >(
      `
      SELECT f.id
      FROM FollowUp f
      INNER JOIN \`Lead\` l ON l.id = f.leadId
      WHERE ${whereSql}
      ORDER BY
        ${rankExpr} ASC,
        CASE WHEN ${rankExpr} = 2 THEN f.dueAt END DESC,
        CASE WHEN ${rankExpr} <> 2 THEN f.dueAt END ASC,
        f.id ASC
      LIMIT ? OFFSET ?
      `,
      ...params,
      features.take,
      features.skip,
    );

    const pageIds = orderedRows.map((r) => r.id);

    const rawFollowUps =
      pageIds.length > 0
        ? await this.prisma.followUp.findMany({
            where: { id: { in: pageIds } },
            include: {
              lead: {
                select: { id: true, name: true, phone: true, status: true },
              },
              user: { select: { id: true, name: true } },
            },
          })
        : [];

    const orderMap = new Map(pageIds.map((id, idx) => [id, idx]));
    const followUps = rawFollowUps.sort(
      (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0),
    );

    return {
      status: 'success',
      results: followUps.length,
      total,
      page: Number(query.page) || 1,
      totalPages: Math.ceil(total / features.take),
      data: followUps,
    };
  }

  async getStats(user: ActiveUser) {
    const roleScope =
      user.role === UserRole.SALES_AGENT
        ? { lead: { ownerId: user.userId, deletedAt: null } }
        : { lead: { deletedAt: null } };

    const baseWhere = {
      companyId: user.companyId,
      ...roleScope,
    };

    const now = new Date();
    const { start: startOfToday, end: endOfToday } = this.getTodayRange();

    const [overdue, dueToday, pending, completed] = await Promise.all([
      this.prisma.followUp.count({
        where: {
          ...baseWhere,
          OR: [
            { status: FollowUpStatus.OVERDUE },
            { status: FollowUpStatus.PENDING, dueAt: { lt: now } },
          ],
        },
      }),
      this.prisma.followUp.count({
        where: {
          ...baseWhere,
          status: { in: [FollowUpStatus.PENDING, FollowUpStatus.OVERDUE] },
          dueAt: { gte: startOfToday, lt: endOfToday },
        },
      }),
      this.prisma.followUp.count({
        where: {
          ...baseWhere,
          status: FollowUpStatus.PENDING,
          dueAt: { gte: now },
        },
      }),
      this.prisma.followUp.count({
        where: {
          ...baseWhere,
          status: FollowUpStatus.COMPLETED,
        },
      }),
    ]);

    return { overdue, dueToday, pending, completed };
  }

  async update(user: ActiveUser, id: number, dto: UpdateFollowUpDto) {
    if (dto.dueAt) {
      this.ensureNotPastDueDate(dto.dueAt);
    }

    const roleScope =
      user.role === UserRole.SALES_AGENT
        ? { lead: { ownerId: user.userId } }
        : {};

    const existing = await this.prisma.followUp.findFirst({
      where: {
        id,
        companyId: user.companyId,
        ...roleScope,
      },
    });

    if (!existing) {
      throw new AppError(
        `Follow-up with ID ${id} not found or access denied`,
        404,
      );
    }

    const nextDueAt = dto.dueAt ? new Date(dto.dueAt) : existing.dueAt;
    const shouldResetToPending =
      dto.dueAt &&
      nextDueAt > new Date() &&
      existing.status === FollowUpStatus.OVERDUE;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.followUp.update({
        where: { id },
        data: {
          ...(dto.dueAt ? { dueAt: nextDueAt } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(shouldResetToPending ? { status: FollowUpStatus.PENDING } : {}),
        },
        include: {
          lead: { select: { id: true, name: true, phone: true, status: true } },
          user: { select: { id: true, name: true } },
        },
      });

      await this.syncLeadNextFollowUp(tx, user.companyId, existing.leadId);
      return updated;
    });
  }

  async updateStatus(
    user: ActiveUser,
    id: number,
    dto: UpdateFollowUpStatusDto,
  ) {
    const roleScope =
      user.role === UserRole.SALES_AGENT
        ? { lead: { ownerId: user.userId } }
        : {};

    const existing = await this.prisma.followUp.findFirst({
      where: {
        id,
        companyId: user.companyId,
        ...roleScope,
      },
    });

    if (!existing) {
      throw new AppError(
        `Follow-up with ID ${id} not found or access denied`,
        404,
      );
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

      if (dto.status === FollowUpStatus.COMPLETED) {
        const summaryNote =
          dto.notes?.trim() || existing.notes || 'Follow-up task';
        await tx.interaction.create({
          data: {
            companyId: user.companyId,
            leadId: existing.leadId,
            userId: user.userId,
            type: 'CALL',
            content: `Completed follow-up: ${summaryNote}`,
          },
        });

        await tx.lead.update({
          where: { id: existing.leadId },
          data: { lastContactAt: new Date() },
        });
      }

      await this.syncLeadNextFollowUp(tx, user.companyId, existing.leadId);
      return updated;
    });
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async markOverdueFollowUps() {
    const now = new Date();

    const overdueTargets = await this.prisma.followUp.findMany({
      where: {
        status: FollowUpStatus.PENDING,
        dueAt: { lt: now },
      },
      select: {
        id: true,
        companyId: true,
        leadId: true,
      },
    });

    if (overdueTargets.length === 0) return;

    const ids = overdueTargets.map((item) => item.id);

    const result = await this.prisma.followUp.updateMany({
      where: {
        id: { in: ids },
        status: FollowUpStatus.PENDING,
      },
      data: {
        status: FollowUpStatus.OVERDUE,
      },
    });

    const uniquePairsMap = new Map<
      string,
      { companyId: number; leadId: number }
    >();

    for (const item of overdueTargets) {
      const key = `${item.companyId}:${item.leadId}`;
      if (!uniquePairsMap.has(key)) {
        uniquePairsMap.set(key, {
          companyId: item.companyId,
          leadId: item.leadId,
        });
      }
    }

    for (const { companyId, leadId } of uniquePairsMap.values()) {
      await this.syncLeadNextFollowUp(this.prisma, companyId, leadId);
    }

    if (result.count > 0) {
      this.logger.log(
        `Marked ${result.count} follow-up(s) as OVERDUE and synced ${uniquePairsMap.size} lead(s).`,
      );
    }
  }
}
