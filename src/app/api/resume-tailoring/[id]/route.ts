// Individual Resume Tailoring API - Get details, download, version control
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { z } from 'zod';

// ============================================
// VALIDATION SCHEMAS
// ============================================

const updateTailoredSchema = z.object({
  content: z.string().optional(), // For manual edits in editor
  atsScore: z.number().min(0).max(100).optional(),
  format: z.enum(['PDF', 'DOCX', 'Both']).optional(),
});

// ============================================
// GET /api/resume-tailoring/[id] - Get tailored resume details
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

    const permissionCheck = requirePermission(auth, 'resumeTailoring:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const version = searchParams.get('version');
    const format = searchParams.get('format');
    const includeOriginal = searchParams.get('original') === 'true';

    // Get the resume (company isolation via candidate)
    const resume = await prisma.resume.findFirst({
      where: { id, candidate: { companyId: auth.companyId } },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            linkedIn: true,
            currentLocation: true,
            jobTitle: true,
            totalExperience: true,
          },
        },
        parentResume: {
          select: {
            id: true,
            fileName: true,
            originalName: true,
            version: true,
            versionLabel: true,
            extractedData: true,
          },
        },
        tailoredSubmissions: {
          select: {
            id: true,
            status: true,
            createdAt: true,
            jobDescription: { select: { id: true, title: true } },
          },
        },
      },
    });

    if (!resume) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    if (resume.versionType !== 'TAILORED') {
      return NextResponse.json({ error: 'Resume is not a tailored version' }, { status: 404 });
    }

    // Find the JD this resume was tailored for via its submissions
    const submission = resume.tailoredSubmissions[0];
    const jobDescription = submission?.jobDescription || null;

    const extractedData = resume.extractedData as any;

    const tailoredData = {
      resume: {
        id: resume.id,
        fileName: resume.fileName,
        originalName: resume.originalName,
        version: resume.version,
        versionLabel: resume.versionLabel,
        versionType: resume.versionType,
        parsingStatus: resume.parsingStatus,
        isPrimary: resume.isPrimary,
        filePath: resume.filePath,
        mimeType: resume.mimeType,
        fileSize: resume.fileSize,
        createdAt: resume.createdAt,
        updatedAt: resume.updatedAt,
      },
      candidate: resume.candidate,
      jobDescription,
      parentResume: resume.parentResume
        ? {
            id: resume.parentResume.id,
            fileName: resume.parentResume.fileName,
            version: resume.parentResume.version,
          }
        : null,
      tailoredContent: extractedData?.tailoredContent || null,
      tailoringOptions: extractedData?.tailoringOptions || null,
      tailoredAt: extractedData?.tailoredAt || null,
      tailoredForJD: submission?.jobDescription?.id || extractedData?.tailoredForJD || null,
      tailoringStatus: extractedData?.tailoringStatus || (resume.parsingStatus === 'COMPLETED' ? 'COMPLETED' : 'PROCESSING'),
      atsScore: resume.atsScore,
      verificationResults: extractedData?.verificationResults || null,
      changes: extractedData?.changes || null,
      originalParsedData: includeOriginal
        ? {
            extractedData: resume.parentResume?.extractedData || null,
          }
        : null,
    };

    // If format requested for download, we'd generate file
    if (format && ['PDF', 'DOCX'].includes(format)) {
      // This would trigger file generation - for now return download info
      return NextResponse.json({
        ...tailoredData,
        downloadUrl: `/api/resume-tailoring/${id}/download?format=${format}&version=${version || 'current'}`,
      });
    }

    return NextResponse.json(tailoredData);
  } catch (error) {
    console.error('[API:resume-tailoring:[id]:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// PUT /api/resume-tailoring/[id] - Update tailored resume (manual edits, ATS score)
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

    const permissionCheck = requirePermission(auth, 'resumeTailoring:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const data = updateTailoredSchema.parse(body);

    const resume = await prisma.resume.findFirst({
      where: { id, candidate: { companyId: auth.companyId } },
    });

    if (!resume) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    if (resume.versionType !== 'TAILORED') {
      return NextResponse.json({ error: 'Resume is not a tailored version' }, { status: 400 });
    }

    // Update extracted data with new content/score
    const extractedData = (resume.extractedData as any) || {};
    const updatedExtractedData = {
      ...extractedData,
      ...(data.content && { tailoredContent: data.content }),
      ...(data.format && { tailoringOptions: { ...extractedData.tailoringOptions, format: data.format } }),
      lastEditedAt: new Date().toISOString(),
      lastEditedBy: auth.userId,
    };

    const updatedResume = await prisma.resume.update({
      where: { id },
      data: {
        extractedData: updatedExtractedData,
        ...(data.atsScore !== undefined && { atsScore: data.atsScore }),
        updatedAt: new Date(),
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'RESUME_TAILORED',
        entityType: 'Resume',
        entityId: id,
        oldValues: {
          atsScore: resume.atsScore,
          hasContent: !!extractedData.tailoredContent,
        },
        newValues: {
          atsScore: data.atsScore ?? null,
          hasContent: !!data.content,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({ success: true, resume: updatedResume });
  } catch (error) {
    console.error('[API:resume-tailoring:[id]:PUT] Error:', error);
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid request body', details: error.errors }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// DELETE /api/resume-tailoring/[id] - Remove tailoring (revert to original)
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

    const permissionCheck = requirePermission(auth, 'resumeTailoring:delete');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const resume = await prisma.resume.findFirst({
      where: { id, candidate: { companyId: auth.companyId } },
    });

    if (!resume) {
      return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
    }

    if (resume.versionType !== 'TAILORED') {
      return NextResponse.json({ error: 'Resume is not a tailored version' }, { status: 400 });
    }

    // Strip tailoring metadata, keep the rest of extractedData
    const extractedData = (resume.extractedData as any) || {};
    const { tailoredForJD, tailoredAt, tailoredContent, tailoringOptions, tailoringStatus, verificationResults, changes, ...originalData } = extractedData;

    const updatedResume = await prisma.resume.update({
      where: { id },
      data: {
        extractedData: originalData,
        updatedAt: new Date(),
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'RESUME_TAILORED',
        entityType: 'Resume',
        entityId: id,
        oldValues: {
          tailoredForJD: tailoredForJD || null,
          tailoredAt: tailoredAt || null,
          tailoringStatus: tailoringStatus || null,
          removed: true,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({ success: true, message: 'Tailoring removed, reverted to original resume', resume: updatedResume });
  } catch (error) {
    console.error('[API:resume-tailoring:[id]:DELETE] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
