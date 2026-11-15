import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service'; // اتأكدي من مسار خدمة البرايزما عندك
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';

@Injectable()
class LeadsService {
  constructor(private prisma: PrismaService) {}

  // 1. إنشاء عميل جديد خاص بشركة معينة
  async create(
    companyId: number,
    userId: number,
    createLeadDto: CreateLeadDto,
  ) {
    return this.prisma.lead.create({
      data: {
        ...createLeadDto,
        companyId,
        createdBy: userId, // الموظف اللي أضاف العميل
        ownerId: createLeadDto.ownerId || userId, // لو متحددش موظف مسؤول، بيبقى هو اللي أضافه
      },
    });
  }

  // 2. جلب كل عملاء الشركة فقط (مع إمكانية البحث أو الفلترة البسيطة)
  async findAll(companyId: number) {
    return this.prisma.lead.findMany({
      where: {
        companyId,
        deletedAt: null, // بنستبعد العملاء المحذوفين (Soft Delete)
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        source: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // 3. جلب عميل معين مع التأكد إنه يخص نفس الشركة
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
      throw new NotFoundException(`Lead with ID ${id} not found`);
    }

    return lead;
  }

  // 4. تعديل بيانات عميل
  async update(companyId: number, id: number, updateLeadDto: UpdateLeadDto) {
    // التأكد إن العميل موجود ويخص الشركة أولاً
    await this.findOne(companyId, id);

    return this.prisma.lead.update({
      where: { id },
      data: updateLeadDto,
    });
  }

  // 5. حذف عميل (Soft Delete أفضل practices عشان الداتا ما تروحش نهائي)
  async remove(companyId: number, id: number) {
    await this.findOne(companyId, id);

    return this.prisma.lead.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}

export { LeadsService };
