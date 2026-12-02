// Database connection and Prisma client setup
import { PrismaClient } from '@prisma/client';

declare global {
  // Allow global `var` declaration to prevent multiple Prisma Client instances in development
  var prisma: PrismaClient | undefined;
}

const { DATABASE_URL, NODE_ENV } = process.env;

if (!DATABASE_URL) {
  throw new Error('Please define DATABASE_URL environment variable inside .env');
}

// Connection pooling for production
const poolConfig = {
  min: NODE_ENV === 'production' ? 10 : 2,
  max: NODE_ENV === 'production' ? 50 : 10,
  idleTimeoutMillis: NODE_ENV === 'production' ? 30000 : 5000,
  connectionTimeoutMillis: 10000,
  poolTimeoutInMillis: 10000,
};

export const prisma =
  global.prisma ||
  new PrismaClient({
    log: NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
   datasources: {
      db: {
        url: DATABASE_URL,
      },
    },
  });

if (NODE_ENV !== 'production') {
  global.prisma = prisma;
}

export default prisma;