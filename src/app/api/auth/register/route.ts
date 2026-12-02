import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { hashPassword, createSession, setAuthCookies, createAuditLog } from '@/lib/auth';
import { AuditAction } from '@prisma/client';
import { z } from 'zod';

const registerSchema = z.object({
  companyName: z.string().min(2, 'Company name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1, 'First name is required').max(50),
  lastName: z.string().min(1, 'Last name is required').max(50),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validation = registerSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { companyName, email, password, firstName, lastName } = validation.data;

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    // Generate slug from company name
    const slug = companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      + '-' + crypto.randomUUID().slice(0, 8);

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create company and first user (SUPER_ADMIN) in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          name: companyName,
          slug,
          settings: {},
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          role: 'SUPER_ADMIN',
          status: 'ACTIVE', // First user is active immediately
          companyId: company.id,
        },
      });

      // Create default SystemSettings
      await tx.systemSettings.create({
        data: {
          companyId: company.id,
        },
      });

      // Create default AISettings (Prisma delegate for the AISettings model is `aISettings`)
      await tx.aISettings.create({
        data: {
          companyId: company.id,
        },
      });

      // Create default StorageUsage
      await tx.storageUsage.create({
        data: {
          companyId: company.id,
        },
      });

      // Create SystemHealth
      await tx.systemHealth.create({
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

      return { company, user };
    });

    // Create session
    const { accessToken, refreshToken, sessionId } = await createSession({
      id: result.user.id,
      companyId: result.company.id,
      email: result.user.email,
      role: result.user.role,
    });

    // Set cookies
    await setAuthCookies(accessToken, refreshToken);

    // Audit log
    await createAuditLog({
      userId: result.user.id,
      action: AuditAction.USER_CREATED,
      entityType: 'User',
      entityId: result.user.id,
      newValues: {
        email: result.user.email,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
        role: result.user.role,
        companyId: result.company.id,
      },
      companyId: result.company.id,
    });

    // Return user data (without password)
    const { passwordHash: _, ...userWithoutPassword } = result.user;

    return NextResponse.json({
      user: userWithoutPassword,
      company: result.company,
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}