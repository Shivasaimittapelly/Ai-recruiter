import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const email = process.env.SEED_ADMIN_EMAIL || 'admin@ai-recruiter.com';
const password = process.env.SEED_ADMIN_PASSWORD || 'Admin123!';

const user = await prisma.user.findUnique({ where: { email } });

if (!user) {
  console.log('RESULT: USER NOT FOUND for', email);
  const all = await prisma.user.findMany({ select: { email: true, role: true, status: true } });
  console.log('ALL USERS:', JSON.stringify(all, null, 2));
} else {
  console.log('USER FOUND:', user.email, '| role:', user.role, '| status:', user.status);
  const match = await bcrypt.compare(password, user.passwordHash);
  console.log('PASSWORD MATCH:', match);

  if (!match || user.status !== 'ACTIVE') {
    const hash = await bcrypt.hash(password, 12);
    await prisma.user.update({
      where: { email },
      data: { passwordHash: hash, status: 'ACTIVE' },
    });
    console.log('FIXED: password reset to SEED_ADMIN_PASSWORD, status set to ACTIVE');
  } else {
    console.log('NO FIX NEEDED');
  }
}

await prisma.$disconnect();
