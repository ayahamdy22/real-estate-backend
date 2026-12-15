import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { AppError } from '../common/errors/app.error';
import { PrismaApiFeatures } from '../common/utils/prisma-api-features';
import { UserRole } from '@prisma/client';
import type { ActiveUser } from '../common/decorators/current-user.decorator';

@Injectable()
export class LeadsService {
  constructor(private prisma: PrismaService) {}

  // create new lead
  async create(user: ActiveUser, createLeadDto: CreateLeadDto) {
    const { preferredAreaIds, ...leadData } = createLeadDto;

    const existingLead = await this.prisma.lead.findFirst({
      where: {
        companyId: user.companyId,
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
      const isPhoneMatch = existingLead.phone === createLeadDto.phone;
      const conflictField = isPhoneMatch ? 'phone number' : 'email address';
      const ownerName = existingLead.owner?.name || 'another agent';

      const leadInfo =
        user.role === UserRole.SALES_AGENT &&
        existingLead.ownerId !== user.userId
          ? ''
          : ` (${existingLead.name})`;

      throw new AppError(
        `A lead with this ${conflictField} already exists${leadInfo}, assigned to ${ownerName}.`,
        409,
      );
    }
    if (preferredAreaIds?.length) {
      const validAreasCount = await this.prisma.area.count({
        where: {
          id: { in: preferredAreaIds },
          companyId: user.companyId,
          isActive: true,
        },
      });

      if (validAreasCount !== preferredAreaIds.length) {
        throw new AppError(
          'One or more preferred areas are invalid or inactive',
          400,
        );
      }
    }

    return this.prisma.lead.create({
      data: {
        ...leadData,
        companyId: user.companyId,
        createdBy: user.userId,
        ownerId:
          user.role === UserRole.SALES_AGENT
            ? user.userId
            : leadData.ownerId || user.userId,
        ...(preferredAreaIds?.length
          ? {
              preferredAreas: {
                create: preferredAreaIds.map((areaId) => ({ areaId })),
              },
            }
          : {}),
      },
      include: {
        preferredAreas: {
          include: { area: { select: { id: true, name: true, city: true } } },
        },
      },
    });
  }

  async findAll(user: ActiveUser, query: Record<string, any>) {
    const searchTerm =
      typeof query.search === 'string' && query.search.trim()
        ? query.search.trim()
        : typeof query.name === 'string' && query.name.trim()
          ? query.name.trim()
          : typeof query.phone === 'string' && query.phone.trim()
            ? query.phone.trim()
            : undefined;

    const cleanQuery = { ...query };
    delete cleanQuery.search;
    if (searchTerm) {
      delete cleanQuery.name;
      delete cleanQuery.phone;
    }

    const features = new PrismaApiFeatures(cleanQuery)
      .filter(['email'])
      .sort()
      .paginate()
      .build();

    const roleScope =
      user.role === UserRole.SALES_AGENT ? { ownerId: user.userId } : {};

    const whereCondition = {
      ...features.where,
      ...roleScope,
      companyId: user.companyId,
      deletedAt: null,
      ...(searchTerm && {
        OR: [
          { name: { contains: searchTerm } },
          { phone: { contains: searchTerm } },
        ],
      }),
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
          preferredAreas: {
            include: { area: { select: { id: true, name: true } } },
          },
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

  async findOne(user: ActiveUser, id: number) {
    const roleScope =
      user.role === UserRole.SALES_AGENT ? { ownerId: user.userId } : {};

    const lead = await this.prisma.lead.findFirst({
      where: {
        id,
        companyId: user.companyId,
        deletedAt: null,
        ...roleScope,
      },
      include: {
        owner: { select: { id: true, name: true, email: true, phone: true } },
        source: { select: { id: true, name: true } },
        interactions: { orderBy: { createdAt: 'desc' } },
        followUps: { orderBy: { dueAt: 'asc' } },
        preferredAreas: {
          include: { area: { select: { id: true, name: true, city: true } } },
        },
      },
    });

    if (!lead) {
      throw new AppError(`Lead with ID ${id} not found or access denied`, 404);
    }

    return lead;
  }

  async update(user: ActiveUser, id: number, updateLeadDto: UpdateLeadDto) {
    await this.findOne(user, id);

    const { preferredAreaIds, ...leadData } = updateLeadDto;

    if (user.role === UserRole.SALES_AGENT && leadData.ownerId) {
      delete leadData.ownerId;
    }

    if (preferredAreaIds !== undefined) {
      if (preferredAreaIds.length > 0) {
        const validAreasCount = await this.prisma.area.count({
          where: {
            id: { in: preferredAreaIds },
            companyId: user.companyId,
            isActive: true,
          },
        });

        if (validAreasCount !== preferredAreaIds.length) {
          throw new AppError(
            'One or more preferred areas are invalid or inactive',
            400,
          );
        }
      }

      return this.prisma.$transaction(async (tx) => {
        await tx.leadPreferredArea.deleteMany({ where: { leadId: id } });

        return tx.lead.update({
          where: { id },
          data: {
            ...leadData,
            preferredAreas: {
              create: preferredAreaIds.map((areaId) => ({ areaId })),
            },
          },
          include: {
            preferredAreas: {
              include: {
                area: { select: { id: true, name: true, city: true } },
              },
            },
          },
        });
      });
    }

    return this.prisma.lead.update({
      where: { id },
      data: leadData,
    });
  }

  async remove(user: ActiveUser, id: number) {
    await this.findOne(user, id);

    return this.prisma.lead.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async assignLead(
    companyId: number,
    currentUserId: number,
    leadId: number,
    ownerId: number,
  ) {
    const lead = await this.prisma.lead.findFirst({
      where: { id: leadId, companyId, deletedAt: null },
    });

    if (!lead) {
      throw new AppError(`Lead with ID ${leadId} not found`, 404);
    }

    const assignee = await this.prisma.user.findFirst({
      where: {
        id: ownerId,
        companyId,
        deletedAt: null,
        status: 'ACTIVE',
      },
    });

    if (!assignee) {
      throw new AppError(
        `Active user with ID ${ownerId} not found in your company`,
        404,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedLead = await tx.lead.update({
        where: { id: leadId },
        data: { ownerId },
        include: {
          owner: { select: { id: true, name: true, email: true, role: true } },
        },
      });

      await tx.interaction.create({
        data: {
          companyId,
          leadId,
          userId: currentUserId,
          type: 'NOTE',
          content: `Lead assigned to ${assignee.name}`,
        },
      });

      return updatedLead;
    });
  }
}
