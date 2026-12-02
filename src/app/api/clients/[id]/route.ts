// Individual Client API - GET, PUT, DELETE for specific client
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const updateClientSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  companyName: z.string().max(200).optional(),
  contactPerson: z.string().max(200).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(50).optional(),
  location: z.string().max(200).optional(),
  vendor: z.string().max(200).optional(),
  rateCard: z.record(z.unknown()).optional(),
  notes: z.string().max(5000).optional(),
  recruiterOwnerId: z.string().cuid().optional().nullable(),
});

// ============================================
// GET /api/clients/[id] - Get client with full details
// ============================================

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'clients:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const client = await prisma.client.findFirst({
      where: { id, companyId: auth.companyId },
      include: {
        recruiterOwner: { select: { id: true, firstName: true, lastName: true, email: true, avatar: true } },
        jobDescriptions: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true, title: true, status: true, employmentType: true,
            location: true, yearsExperience: true,
            createdAt: true, _count: { select: { submissions: true, matches: true } },
          },
        },
        submissions: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            candidate: { select: { id: true, firstName: true, lastName: true, jobTitle: true, email: true } },
            jobDescription: { select: { id: true, title: true } },
          },
        },
        _count: {
          select: { jobDescriptions: true, submissions: true },
        },
      },
    });

    if (!client) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    return NextResponse.json(client);
  } catch (error) {
    console.error('[API:clients:[id]:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/clients/[id] - Update client
// ============================================

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'clients:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const data = updateClientSchema.parse(body);

    const existing = await prisma.client.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    // Check for duplicate email (if email is being changed)
    if (data.email && data.email !== existing.email) {
      const duplicate = await prisma.client.findFirst({
        where: { companyId: auth.companyId, email: data.email, NOT: { id } },
      });
      if (duplicate) {
        return NextResponse.json({ error: 'Client with this email already exists' }, { status: 409 });
      }
    }

    // Verify recruiter owner if provided
    if (data.recruiterOwnerId) {
      const owner = await prisma.user.findFirst({
        where: { id: data.recruiterOwnerId, companyId: auth.companyId },
      });
      if (!owner) {
        return NextResponse.json({ error: 'Recruiter owner not found' }, { status: 404 });
      }
    }

    const { rateCard, ...rest } = data;

    const client = await prisma.client.update({
      where: { id },
      data: {
        ...rest,
        rateCard: rateCard ? (rateCard as any) : undefined,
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
        entityId: id,
        oldValues: {
          name: existing.name,
          email: existing.email,
        },
        newValues: {
          name: client.name,
          email: client.email,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json(client);
  } catch (error) {
    console.error('[API:clients:[id]:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/clients/[id] - Delete client
// ============================================

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'clients:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const existing = await prisma.client.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    }

    // Check for dependencies
    const [jdCount, submissionCount] = await Promise.all([
      prisma.jobDescription.count({ where: { clientId: id } }),
      prisma.submission.count({ where: { clientId: id } }),
    ]);

    if (jdCount > 0 || submissionCount > 0) {
      return NextResponse.json({
        error: 'Client has associated job descriptions or submissions and cannot be deleted.',
        dependencies: { jobDescriptions: jdCount, submissions: submissionCount },
      }, { status: 409 });
    }

    await prisma.client.delete({ where: { id } });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'SETTINGS_CHANGED',
        entityType: 'Client',
        entityId: id,
        oldValues: { name: existing.name, email: existing.email },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Client deleted'
    });
  } catch (error) {
    console.error('[API:clients:[id]:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
