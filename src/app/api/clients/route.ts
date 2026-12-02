// Clients API - Manage client database
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const createClientSchema = z.object({
  name: z.string().min(1).max(200),
  companyName: z.string().max(200).optional(),
  contactPerson: z.string().max(200).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  location: z.string().max(200).optional(),
  vendor: z.string().max(200).optional(),
  rateCard: z.record(z.unknown()).optional(),
  notes: z.string().max(5000).optional(),
});

const updateClientSchema = createClientSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

// ============================================
// GET /api/clients - List clients with filters
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'clients:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const { page, limit, search, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      companyId: auth.companyId,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { companyName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { contactPerson: { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Execute queries
    const [clients, total] = await Promise.all([
      prisma.client.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          recruiterOwner: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
          _count: {
            select: {
              jobDescriptions: true,
              submissions: true,
            },
          },
        },
      }),
      prisma.client.count({ where }),
    ]);

    return NextResponse.json({
      clients,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('[API:clients:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// POST /api/clients - Create client
// ============================================

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'clients:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = createClientSchema.parse(body);

    // Check for duplicate email
    if (data.email) {
      const existing = await prisma.client.findFirst({
        where: { companyId: auth.companyId, email: data.email },
      });
      if (existing) {
        return NextResponse.json({ error: 'Client with this email already exists' }, { status: 409 });
      }
    }

    const client = await prisma.client.create({
      data: {
        ...data,
        rateCard: data.rateCard ? (data.rateCard as any) : undefined,
        companyId: auth.companyId,
        createdById: auth.userId,
      },
      include: {
        recruiterOwner: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'SETTINGS_CHANGED',
        entityType: 'Client',
        entityId: client.id,
        newValues: {
          name: client.name,
          email: client.email,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    console.error('[API:clients:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
