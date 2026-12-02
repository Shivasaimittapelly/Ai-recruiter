// Candidate Resumes API - Upload, list, and manage resumes
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAuth, requirePermission } from '@/lib/auth';
import { enqueueResumeParsing, enqueueEmbeddingGeneration } from '@/lib/queue';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';

// ============================================
// CONFIGURATION
// ============================================

const UPLOAD_DIR = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

// ============================================
// POST /api/candidates/[id]/resumes - Upload resume
// ============================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await verifyAuth(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const permissionCheck = requirePermission(auth, 'candidates:write');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    // Verify candidate exists
    const candidate = await prisma.candidate.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!candidate) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const makePrimary = formData.get('makePrimary') === 'true';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Validate file type
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json({
        error: 'Invalid file type. Allowed: PDF, DOCX, TXT'
      }, { status: 400 });
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({
        error: `File too large. Maximum size: ${MAX_FILE_SIZE / 1024 / 1024}MB`
      }, { status: 400 });
    }

    // Create upload directory if not exists
    const companyUploadDir = join(UPLOAD_DIR, auth.companyId, 'resumes');
    await mkdir(companyUploadDir, { recursive: true });

    // Generate unique filename
    const fileExt = file.name.split('.').pop()?.toLowerCase() || 'pdf';
    const uniqueFileName = `${uuidv4()}.${fileExt}`;
    const filePath = join(companyUploadDir, uniqueFileName);

    // Save file
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filePath, buffer);

    // Get next version number
    const latestResume = await prisma.resume.findFirst({
      where: { candidateId: id },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const nextVersion = (latestResume?.version || 0) + 1;

    // If making primary, unset other primary resumes
    if (makePrimary) {
      await prisma.resume.updateMany({
        where: { candidateId: id, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    // Create resume record
    const resume = await prisma.resume.create({
      data: {
        candidateId: id,
        fileName: file.name,
        originalName: file.name,
        filePath,
        mimeType: file.type,
        fileSize: file.size,
        fileHash: '', // Will be computed during parsing
        version: nextVersion,
        versionType: 'ORIGINAL',
        parsingStatus: 'UPLOADED',
        isPrimary: makePrimary || nextVersion === 1,
      },
    });

    // Enqueue parsing job
    await enqueueResumeParsing({
      resumeId: resume.id,
      candidateId: id,
      companyId: auth.companyId,
      filePath,
      fileName: file.name,
      mimeType: file.type,
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        companyId: auth.companyId,
        userId: auth.userId,
        action: 'RESUME_UPLOADED',
        entityType: 'Resume',
        entityId: resume.id,
        newValues: {
          candidateId: id,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          version: nextVersion,
          isPrimary: resume.isPrimary,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return NextResponse.json({
      success: true,
      resume: {
        id: resume.id,
        fileName: resume.fileName,
        version: resume.version,
        parsingStatus: resume.parsingStatus,
        isPrimary: resume.isPrimary,
        createdAt: resume.createdAt,
      },
      message: 'Resume uploaded successfully. Parsing started in background.',
    }, { status: 201 });
  } catch (error) {
    console.error('[API:candidates:[id]:resumes:POST] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// ============================================
// GET /api/candidates/[id]/resumes - List resumes for candidate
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

    const permissionCheck = requirePermission(auth, 'candidates:read');
    if (!permissionCheck.allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    // Verify candidate exists
    const candidate = await prisma.candidate.findFirst({
      where: { id, companyId: auth.companyId },
    });

    if (!candidate) {
      return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });
    }

    const resumes = await prisma.resume.findMany({
      where: { candidateId: id },
      orderBy: { version: 'desc' },
      select: {
        id: true,
        fileName: true,
        originalName: true,
        mimeType: true,
        fileSize: true,
        version: true,
        versionType: true,
        versionLabel: true,
        parsingStatus: true,
        qualityScore: true,
        atsScore: true,
        isPrimary: true,
        createdAt: true,
        updatedAt: true,
        extractedData: true,
      },
    });

    return NextResponse.json({ resumes });
  } catch (error) {
    console.error('[API:candidates:[id]:resumes:GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}