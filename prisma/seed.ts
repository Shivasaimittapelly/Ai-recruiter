import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Credentials come from env vars (set in .env) — no hardcoded secrets
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@ai-recruiter.com';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;

async function main() {
  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
    console.error('❌ Set SEED_ADMIN_PASSWORD (min 8 chars) in .env before seeding.');
    process.exit(1);
  }

  console.log('🌱 Seeding database...');

  const existingAdmin = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
  });

  if (existingAdmin) {
    console.log('✅ Admin user already exists:', ADMIN_EMAIL);
    return;
  }

  // Create company
  const company = await prisma.company.create({
    data: {
      name: 'AI Recruiter Demo',
      slug: 'ai-recruiter-demo',
      settings: {},
    },
  });
  console.log('✅ Created company:', company.name);

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  const admin = await prisma.user.create({
    data: {
      email: ADMIN_EMAIL,
      passwordHash,
      firstName: 'Admin',
      lastName: 'User',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
      companyId: company.id,
    },
  });
  console.log('✅ Created admin user:', admin.email);

  await prisma.systemSettings.create({ data: { companyId: company.id } });
  await prisma.aISettings.create({ data: { companyId: company.id } });
  await prisma.storageUsage.create({ data: { companyId: company.id } });
  await prisma.systemHealth.create({
    data: {
      companyId: company.id,
      dbStatus: 'healthy',
      storageStatus: 'healthy',
      redisStatus: 'healthy',
      queueStatus: 'healthy',
      queueDepth: 0,
      apiStatus: 'healthy',
      aiServiceStatus: 'healthy',
      storageUsed: 0,
      storageLimit: 107374182400,
    },
  });
  console.log('✅ Created default settings');

  console.log('🎉 Seeding completed! Admin login:', ADMIN_EMAIL);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });