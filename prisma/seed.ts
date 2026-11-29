import {
  PrismaClient,
  UserRole,
  UserStatus,
  LeadStatus,
  PropertyType,
  PropertyStatus,
  InteractionType,
  FollowUpStatus,
  PartnerType,
  CommissionType,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  const hashedPassword = await bcrypt.hash('Password@123', 10);

  // 1. إنشاء شركة تجريبية
  const company = await prisma.company.upsert({
    where: { name: 'Nile Horizon Real Estate' },
    update: {},
    create: {
      name: 'Nile Horizon Real Estate',
      email: 'info@nilehorizon.com',
      phone: '+201000000001',
      website: 'https://nilehorizon.com',
      isActive: true,
    },
  });

  // 2. إنشاء موظفين بمختلف الصلاحيات (OWNER, SALES_MANAGER, SALES_AGENT)
  const owner = await prisma.user.upsert({
    where: { name: 'Abdelhamid (Owner)' },
    update: {},
    create: {
      companyId: company.id,
      name: 'Abdelhamid (Owner)',
      email: 'abdelhamid@nilehorizon.com',
      password: hashedPassword,
      phone: '+201011111111',
      role: UserRole.OWNER,
      status: UserStatus.ACTIVE,
    },
  });

  const manager = await prisma.user.upsert({
    where: { name: 'Aya (Manager)' },
    update: {},
    create: {
      companyId: company.id,
      name: 'Aya (Manager)',
      email: 'aya@nilehorizon.com',
      password: hashedPassword,
      phone: '+201022222222',
      role: UserRole.SALES_MANAGER,
      status: UserStatus.ACTIVE,
    },
  });

  const agent1 = await prisma.user.upsert({
    where: { name: 'Mido (Agent 1)' },
    update: {},
    create: {
      companyId: company.id,
      name: 'Mido (Agent 1)',
      email: 'mido@nilehorizon.com',
      password: hashedPassword,
      phone: '+201033333333',
      role: UserRole.SALES_AGENT,
      status: UserStatus.ACTIVE,
    },
  });

  const agent2 = await prisma.user.upsert({
    where: { name: 'Yoy (Agent 2)' },
    update: {},
    create: {
      companyId: company.id,
      name: 'Yoy (Agent 2)',
      email: 'yoy@nilehorizon.com',
      password: hashedPassword,
      phone: '+201044444444',
      role: UserRole.SALES_AGENT,
      status: UserStatus.ACTIVE,
    },
  });

  // 3. إنشاء المناطق (Areas)
  const areaNewCairo = await prisma.area.upsert({
    where: { companyId_name: { companyId: company.id, name: 'New Cairo' } },
    update: {},
    create: {
      companyId: company.id,
      name: 'New Cairo',
      city: 'Cairo',
      country: 'Egypt',
    },
  });

  const areaSheikhZayed = await prisma.area.upsert({
    where: { companyId_name: { companyId: company.id, name: 'Sheikh Zayed' } },
    update: {},
    create: {
      companyId: company.id,
      name: 'Sheikh Zayed',
      city: 'Giza',
      country: 'Egypt',
    },
  });

  const areaNorthCoast = await prisma.area.upsert({
    where: { companyId_name: { companyId: company.id, name: 'North Coast' } },
    update: {},
    create: {
      companyId: company.id,
      name: 'North Coast',
      city: 'Matrouh',
      country: 'Egypt',
    },
  });

  // 4. إنشاء مصادر العملاء (Lead Sources)
  const sourceFacebook = await prisma.leadSource.upsert({
    where: { companyId_name: { companyId: company.id, name: 'Facebook Ads' } },
    update: {},
    create: { companyId: company.id, name: 'Facebook Ads' },
  });

  const sourceWebsite = await prisma.leadSource.upsert({
    where: {
      companyId_name: { companyId: company.id, name: 'Company Website' },
    },
    update: {},
    create: { companyId: company.id, name: 'Company Website' },
  });

  // 5. إنشاء عقارات وربطها بالشركة (Properties)
  const existingPropsCount = await prisma.propertyCompany.count({
    where: { companyId: company.id },
  });

  if (existingPropsCount === 0) {
    const prop1 = await prisma.property.create({
      data: {
        title: 'Luxury 3BR Apartment in Fifth Settlement',
        description: 'Super lux finishing overlooking wide garden view',
        price: 6500000,
        areaId: areaNewCairo.id,
        propertyType: PropertyType.APARTMENT,
        bedrooms: 3,
        bathrooms: 3,
        sizeSqm: 185,
        status: PropertyStatus.AVAILABLE,
        createdBy: manager.id,
        companies: {
          create: {
            companyId: company.id,
            partnerType: PartnerType.DEVELOPER,
            commissionType: CommissionType.PERCENTAGE,
            commissionValue: 2.5,
          },
        },
      },
    });

    await prisma.property.create({
      data: {
        title: 'Standalone Villa with Pool in Zayed',
        description: 'Corner villa in prime gated compound',
        price: 18500000,
        areaId: areaSheikhZayed.id,
        propertyType: PropertyType.VILLA,
        bedrooms: 5,
        bathrooms: 5,
        sizeSqm: 420,
        status: PropertyStatus.AVAILABLE,
        createdBy: owner.id,
        companies: {
          create: {
            companyId: company.id,
            partnerType: PartnerType.OWNER,
            commissionType: CommissionType.PERCENTAGE,
            commissionValue: 2.0,
          },
        },
      },
    });

    await prisma.property.create({
      data: {
        title: 'Sea View Chalet in Marassi',
        description: 'Fully furnished chalet steps away from the beach',
        price: 12000000,
        areaId: areaNorthCoast.id,
        propertyType: PropertyType.CHALET,
        bedrooms: 2,
        bathrooms: 2,
        sizeSqm: 115,
        status: PropertyStatus.RESERVED,
        createdBy: manager.id,
        companies: {
          create: {
            companyId: company.id,
            partnerType: PartnerType.AGENCY,
            commissionType: CommissionType.FIXED,
            commissionValue: 150000,
          },
        },
      },
    });

    // 6. إنشاء عملاء (Leads) + المناطق المفضلة + تفاعلات + متابعات
    const lead1 = await prisma.lead.create({
      data: {
        companyId: company.id,
        ownerId: agent1.id,
        createdBy: manager.id,
        name: 'Karim Mahmoud',
        phone: '+201111111111',
        email: 'karim.client@gmail.com',
        sourceId: sourceFacebook.id,
        status: LeadStatus.QUALIFIED,
        budgetMin: 5500000,
        budgetMax: 7500000,
        propertyType: PropertyType.APARTMENT,
        bedroomsMin: 3,
        bedroomsMax: 4,
        notes: 'Looking for ready-to-move apartment in New Cairo',
        lastContactAt: new Date(),
        nextFollowUpAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // بكرة
        preferredAreas: {
          create: [{ areaId: areaNewCairo.id }],
        },
      },
    });

    await prisma.lead.create({
      data: {
        companyId: company.id,
        ownerId: agent2.id,
        createdBy: owner.id,
        name: 'Hana Mostafa',
        phone: '+201222222222',
        email: 'hana.vip@gmail.com',
        sourceId: sourceWebsite.id,
        status: LeadStatus.WON,
        budgetMin: 15000000,
        budgetMax: 22000000,
        propertyType: PropertyType.VILLA,
        bedroomsMin: 4,
        bedroomsMax: 6,
        notes: 'Closed deal on Zayed villa',
        preferredAreas: {
          create: [{ areaId: areaSheikhZayed.id }],
        },
      },
    });

    // إضافة تفاعل ومتابعة للعميل الأول
    await prisma.interaction.create({
      data: {
        companyId: company.id,
        leadId: lead1.id,
        userId: agent1.id,
        type: InteractionType.CALL,
        content: 'Called client, confirmed budget up to 7.5M EGP in New Cairo.',
      },
    });

    await prisma.followUp.create({
      data: {
        companyId: company.id,
        leadId: lead1.id,
        userId: agent1.id,
        dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: FollowUpStatus.PENDING,
        notes: 'Send brochure for Fifth Settlement 3BR apartment',
      },
    });

    console.log(
      `✅ Created sample property ID ${prop1.id} & lead ID ${lead1.id} ready for matching!`,
    );
  }

  console.log('🎉 Seeding completed successfully!');
  console.log('-------------------------------------------');
  console.log('Test Accounts (Password for all: Password@123):');
  console.log('OWNER:   abdelhamid@nilehorizon.com');
  console.log('MANAGER: aya@nilehorizon.com');
  console.log('AGENT 1: mido@nilehorizon.com');
  console.log('AGENT 2: yoy@nilehorizon.com');
  console.log('-------------------------------------------');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
