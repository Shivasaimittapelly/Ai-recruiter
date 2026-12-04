// Calendar Reminders API - List and create reminders
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const createReminderSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  dueDate: z.string().datetime().or(z.string().min(10)), // ISO date string
});

const querySchema = z.object({
  from: z.string().optional(), // ISO date - show reminders from this date
  to: z.string().optional(),   // ISO date - show reminders up to this date
  completed: z.enum(['true', 'false']).optional(),
  sortBy: z.enum(['dueDate', 'createdAt']).default('dueDate'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

// ============================================
// GET /api/reminders - List reminders
// ============================================

export async function GET(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'reminders:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const query = querySchema.parse(Object.fromEntries(searchParams));

    const where: any = {
      userId: auth.userId,
      companyId: auth.companyId,
    };

    if (query.from || query.to) {
      where.dueDate = {};
      if (query.from) where.dueDate.gte = new Date(query.from);
      if (query.to) where.dueDate.lte = new Date(query.to);
    }

    if (query.completed === 'true') {
      where.completedAt = { not: null };
    } else if (query.completed === 'false') {
      where.completedAt = null;
    }

    const reminders = await prisma.reminder.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder },
      select: {
        id: true,
        title: true,
        description: true,
        dueDate: true,
        completedAt: true,
        isRecurring: true,
        createdAt: true,
        updatedAt: true,
      },
      take: 200,
    });

    return NextResponse.json({ reminders });
  } catch (error) {
    console.error('[API:reminders:GET] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid query parameters', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// POST /api/reminders - Create reminder
// ============================================

export async function POST(request: NextRequest) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'reminders:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const data = createReminderSchema.parse(body);

    const dueDate = new Date(data.dueDate);
    if (isNaN(dueDate.getTime())) {
      return NextResponse.json({ error: 'Invalid due date' }, { status: 400 });
    }

    const reminder = await prisma.reminder.create({
      data: {
        userId: auth.userId,
        companyId: auth.companyId,
        title: data.title,
        description: data.description,
        dueDate,
      },
    });

    return NextResponse.json({ success: true, reminder }, { status: 201 });
  } catch (error) {
    console.error('[API:reminders:POST] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}