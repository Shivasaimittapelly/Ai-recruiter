// Read-only database check: connection, users, data counts
import { PrismaClient } from '@prisma/client';

const p = new PrismaClient({
  log: ['error'],
});

try {
  const companies = await p.company.findMany();
  console.log('=== DB CONNECTION: OK ===');
  console.log('Companies:', companies.length);
  companies.forEach(c => console.log('  -', c.name, '| slug:', c.slug));

  const users = await p.user.findMany({
    select: { email: true, role: true, status: true, firstName: true, lastName: true, companyId: true },
  });
  console.log('Users:', users.length);
  users.forEach(u =>
    console.log('  -', u.email, '| role:', u.role, '| status:', u.status, '|', u.firstName, u.lastName)
  );

  const counts = {
    candidates: await p.candidate.count(),
    jobDescriptions: await p.jobDescription.count(),
    clients: await p.client.count(),
    submissions: await p.submission.count(),
    talentPools: await p.talentPool.count(),
    interviews: await p.interview.count(),
    auditLogs: await p.auditLog.count(),
  };
  console.log('Data counts:', JSON.stringify(counts, null, 2));
} catch (e) {
  console.error('DB ERROR:', e.message);
  process.exitCode = 1;
} finally {
  await p.$disconnect();
}
