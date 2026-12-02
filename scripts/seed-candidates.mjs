// Seeds demo candidates so instant matching has data to score.
// Idempotent: skips candidates whose email already exists.
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const COMPANY_NAME = 'AI Recruiter Demo';

const DEMO_CANDIDATES = [
  {
    firstName: 'Aarav', lastName: 'Sharma', email: 'aarav.sharma@example.com',
    jobTitle: 'Senior Full Stack Engineer', currentCompany: 'TechNova',
    totalExperience: 7, primarySkill: 'React',
    secondarySkills: ['TypeScript', 'Node.js', 'PostgreSQL', 'AWS', 'GraphQL'],
    summary: 'Full stack engineer with 7 years building SaaS products with React, TypeScript, Node.js and PostgreSQL. Led teams of 5.',
  },
  {
    firstName: 'Priya', lastName: 'Nair', email: 'priya.nair@example.com',
    jobTitle: 'Frontend Developer', currentCompany: 'WebWorks',
    totalExperience: 4, primarySkill: 'JavaScript',
    secondarySkills: ['React', 'HTML', 'CSS', 'Tailwind'],
    summary: 'Frontend specialist focused on React and modern CSS. 4 years of experience.',
  },
  {
    firstName: 'Rahul', lastName: 'Verma', email: 'rahul.verma@example.com',
    jobTitle: 'Backend Engineer', currentCompany: 'DataSys',
    totalExperience: 6, primarySkill: 'Node.js',
    secondarySkills: ['Express', 'MongoDB', 'Redis', 'Docker', 'Kubernetes'],
    summary: 'Backend engineer, 6 years with Node.js microservices, MongoDB, Redis and Docker/Kubernetes deployments.',
  },
  {
    firstName: 'Sneha', lastName: 'Iyer', email: 'sneha.iyer@example.com',
    jobTitle: 'Data Scientist', currentCompany: 'InsightAI',
    totalExperience: 5, primarySkill: 'Python',
    secondarySkills: ['Machine Learning', 'TensorFlow', 'Pandas', 'SQL'],
    summary: 'Data scientist with 5 years in machine learning, NLP and predictive modeling using Python and TensorFlow.',
  },
  {
    firstName: 'Vikram', lastName: 'Patel', email: 'vikram.patel@example.com',
    jobTitle: 'DevOps Engineer', currentCompany: 'CloudOps',
    totalExperience: 8, primarySkill: 'AWS',
    secondarySkills: ['Terraform', 'Kubernetes', 'Docker', 'CI/CD', 'Linux'],
    summary: 'DevOps engineer with 8 years managing AWS infrastructure, Terraform IaC and Kubernetes clusters.',
  },
  {
    firstName: 'Ananya', lastName: 'Krishnan', email: 'ananya.krishnan@example.com',
    jobTitle: 'Full Stack Developer', currentCompany: 'StartupHub',
    totalExperience: 3, primarySkill: 'TypeScript',
    secondarySkills: ['React', 'Node.js', 'PostgreSQL'],
    summary: 'Early-career full stack developer skilled in TypeScript, React, Node.js and PostgreSQL.',
  },
];

async function main() {
  const company = await prisma.company.findFirst({ where: { name: COMPANY_NAME } });
  if (!company) {
    console.error('❌ Company not found — run the admin seed first (prisma/seed.ts).');
    process.exit(1);
  }

  const admin = await prisma.user.findFirst({
    where: { companyId: company.id, role: 'SUPER_ADMIN' },
  });
  if (!admin) {
    console.error('❌ Admin user not found — run prisma/seed.ts first.');
    process.exit(1);
  }

  let created = 0;
  for (const { summary, ...c } of DEMO_CANDIDATES) {
    const existing = await prisma.candidate.findFirst({
      where: { companyId: company.id, email: c.email },
    });
    if (existing) continue;

    await prisma.candidate.create({
      data: {
        ...c,
        notes: summary,
        companyId: company.id,
        createdById: admin.id,
        status: 'ACTIVE',
        source: 'MANUAL',
        secondarySkills: c.secondarySkills,
        certifications: [],
        tags: ['demo'],
        dateAdded: new Date(),
        lastUpdated: new Date(),
      },
    });
    created++;
  }

  console.log(`✅ Seeded ${created} demo candidates (${DEMO_CANDIDATES.length - created} already existed).`);
}

main()
  .catch((e) => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
