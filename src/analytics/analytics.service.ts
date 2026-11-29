import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  FollowUpStatus,
  LeadStatus,
  PropertyStatus,
  UserRole,
} from '@prisma/client';
import type { ActiveUser } from '../common/decorators/current-user.decorator';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getDashboardOverview(user: ActiveUser) {
    const isAgent = user.role === UserRole.SALES_AGENT;
    const companyId = user.companyId;
    const now = new Date();

    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const endOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999,
    );

    const leadScope = isAgent
      ? { companyId, ownerId: user.userId, deletedAt: null }
      : { companyId, deletedAt: null };

    const followUpScope = isAgent
      ? { companyId, userId: user.userId }
      : { companyId };

    const [
      totalLeads,
      leadsByStatusRaw,
      totalProperties,
      propertiesByStatusRaw,
      overdueFollowUps,
      todayFollowUps,
      recentInteractions,
      leadsBySourceRaw,
    ] = await Promise.all([
      this.prisma.lead.count({ where: leadScope }),

      this.prisma.lead.groupBy({
        by: ['status'],
        where: leadScope,
        _count: { id: true },
      }),

      this.prisma.property.count({
        where: {
          deletedAt: null,
          companies: { some: { companyId } },
        },
      }),

      this.prisma.property.groupBy({
        by: ['status'],
        where: {
          deletedAt: null,
          companies: { some: { companyId } },
        },
        _count: { id: true },
      }),

      this.prisma.followUp.count({
        where: {
          ...followUpScope,
          status: { in: [FollowUpStatus.PENDING, FollowUpStatus.OVERDUE] },
          dueAt: { lt: now },
        },
      }),

      this.prisma.followUp.count({
        where: {
          ...followUpScope,
          status: FollowUpStatus.PENDING,
          dueAt: { gte: startOfToday, lte: endOfToday },
        },
      }),

      this.prisma.interaction.findMany({
        where: isAgent ? { companyId, userId: user.userId } : { companyId },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          lead: { select: { id: true, name: true } },
          user: { select: { id: true, name: true } },
        },
      }),

      // 8. توزيع العملاء حسب مصدر العميل (Lead Sources)
      this.prisma.lead.groupBy({
        by: ['sourceId'],
        where: leadScope,
        _count: { id: true },
      }),
    ]);

    const wonCount =
      leadsByStatusRaw.find((item) => item.status === LeadStatus.WON)?._count
        .id || 0;
    const conversionRate =
      totalLeads > 0 ? Number(((wonCount / totalLeads) * 100).toFixed(2)) : 0;

    // تنسيق الـ Pipeline
    const leadsPipeline = Object.values(LeadStatus).reduce(
      (acc, status) => {
        const found = leadsByStatusRaw.find((i) => i.status === status);
        acc[status] = found ? found._count.id : 0;
        return acc;
      },
      {} as Record<LeadStatus, number>,
    );

    const propertiesBreakdown = Object.values(PropertyStatus).reduce(
      (acc, status) => {
        const found = propertiesByStatusRaw.find((i) => i.status === status);
        acc[status] = found ? found._count.id : 0;
        return acc;
      },
      {} as Record<PropertyStatus, number>,
    );

    // ربط أسماء مصادر العملاء
    const sources = await this.prisma.leadSource.findMany({
      where: { companyId },
      select: { id: true, name: true },
    });

    const leadsBySource = leadsBySourceRaw.map((item) => {
      const sourceObj = sources.find((s) => s.id === item.sourceId);
      return {
        sourceId: item.sourceId,
        sourceName: sourceObj ? sourceObj.name : 'Direct / Unassigned',
        count: item._count.id,
      };
    });

    return {
      status: 'success',
      scope: isAgent ? 'PERSONAL' : 'COMPANY',
      kpis: {
        totalLeads,
        wonDeals: wonCount,
        conversionRate,
        totalProperties,
        overdueFollowUps,
        todayFollowUps,
      },
      leadsPipeline,
      propertiesBreakdown,
      leadsBySource,
      recentInteractions,
    };
  }

  // ترتيب أداء فريق السيلز (للمديرين فقط)
  async getSalesPerformance(companyId: number) {
    const agents = await this.prisma.user.findMany({
      where: {
        companyId,
        deletedAt: null,
        role: { in: [UserRole.SALES_AGENT, UserRole.SALES_MANAGER] },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        _count: {
          select: {
            ownedLeads: { where: { deletedAt: null } },
            interactions: true,
          },
        },
        ownedLeads: {
          where: { deletedAt: null, status: LeadStatus.WON },
          select: { id: true },
        },
      },
    });

    const leaderboard = agents
      .map((agent) => {
        const totalLeads = agent._count.ownedLeads;
        const wonDeals = agent.ownedLeads.length;
        const conversionRate =
          totalLeads > 0
            ? Number(((wonDeals / totalLeads) * 100).toFixed(2))
            : 0;

        return {
          userId: agent.id,
          name: agent.name,
          email: agent.email,
          role: agent.role,
          totalLeads,
          wonDeals,
          conversionRate,
          totalInteractions: agent._count.interactions,
        };
      })
      .sort((a, b) => b.wonDeals - a.wonDeals || b.totalLeads - a.totalLeads);

    return {
      status: 'success',
      results: leaderboard.length,
      data: leaderboard,
    };
  }
}
