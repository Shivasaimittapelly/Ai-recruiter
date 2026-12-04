// Authentication utilities: JWT, password hashing, session management
import { SignJWT, jwtVerify, JWTPayload } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { randomBytes } from 'crypto';
import { AuditAction } from '@prisma/client';
import { prisma } from './db';

// Types
export interface TokenPayload extends JWTPayload {
  userId: string;
  companyId: string;
  email: string;
  role: string;
  permissions: string[];
  sessionId: string;
}

export interface SessionData {
  userId: string;
  companyId: string;
  email: string;
  role: string;
  permissions: string[];
  sessionId: string;
  expiresAt: Date;
}

// Constants
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);
const REFRESH_SECRET = new TextEncoder().encode(process.env.JWT_SECRET! + '_refresh');
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const REFRESH_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';
const BCRYPT_ROUNDS = 12;

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};

const REFRESH_COOKIE_OPTIONS = {
  ...COOKIE_OPTIONS,
  maxAge: 60 * 60 * 24 * 7, // 7 days
};

// ============================================
// PASSWORD UTILITIES
// ============================================

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ============================================
// JWT TOKEN UTILITIES
// ============================================

export async function createAccessToken(payload: Omit<TokenPayload, 'exp' | 'iat'>): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(JWT_SECRET);
}

export async function createRefreshToken(payload: Omit<TokenPayload, 'exp' | 'iat'>): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(REFRESH_EXPIRES_IN)
    .sign(REFRESH_SECRET);
}

export async function verifyAccessToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as unknown as TokenPayload;
  } catch {
    return null;
  }
}

export async function verifyRefreshToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, REFRESH_SECRET);
    return payload as unknown as TokenPayload;
  } catch {
    return null;
  }
}

// ============================================
// SESSION MANAGEMENT
// ============================================

export async function createSession(user: {
  id: string;
  companyId: string;
  email: string;
  role: string;
}): Promise<{ accessToken: string; refreshToken: string; sessionId: string }> {
  const sessionId = crypto.randomUUID();
  const permissions = getPermissionsForRole(user.role);
  const payload = {
    userId: user.id,
    companyId: user.companyId,
    email: user.email,
    role: user.role,
    permissions,
    sessionId,
  };

  const [accessToken, refreshToken] = await Promise.all([
    createAccessToken(payload),
    createRefreshToken(payload),
  ]);

  // Store session in database
  await prisma.user.update({
    where: { id: user.id },
    data: {
      lastLoginAt: new Date(),
    },
  });

  return { accessToken, refreshToken, sessionId };
}

export async function refreshSession(refreshToken: string): Promise<{ accessToken: string; refreshToken: string } | null> {
  const payload = await verifyRefreshToken(refreshToken);
  if (!payload) return null;

  // Check if user still exists and is active
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, companyId: true, email: true, role: true, status: true },
  });

  if (!user || user.status !== 'ACTIVE') return null;

  const newPayload = {
    userId: user.id,
    companyId: user.companyId,
    email: user.email,
    role: user.role,
    permissions: getPermissionsForRole(user.role),
    sessionId: payload.sessionId,
  };

  const [accessToken, newRefreshToken] = await Promise.all([
    createAccessToken(newPayload),
    createRefreshToken(newPayload),
  ]);

  return { accessToken, refreshToken: newRefreshToken };
}

export async function destroySession(sessionId: string): Promise<void> {
  // In a more robust implementation, you'd store sessions in DB and mark as revoked
  // For now, we rely on token expiration
}

// ============================================
// COOKIE UTILITIES
// ============================================

export async function setAuthCookies(accessToken: string, refreshToken: string): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.set('access_token', accessToken, {
    ...COOKIE_OPTIONS,
    maxAge: 15 * 60, // 15 minutes
  });

  cookieStore.set('refresh_token', refreshToken, REFRESH_COOKIE_OPTIONS);
}

export async function clearAuthCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete('access_token');
  cookieStore.delete('refresh_token');
}

export async function getAccessTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get('access_token')?.value || null;
}

export async function getRefreshTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get('refresh_token')?.value || null;
}

// ============================================
// PERMISSION UTILITIES
// ============================================

export const PERMISSIONS = {
  // Candidate permissions
  VIEW_CANDIDATES: 'VIEW_CANDIDATES',
  ADD_CANDIDATES: 'ADD_CANDIDATES',
  EDIT_CANDIDATES: 'EDIT_CANDIDATES',
  DELETE_CANDIDATES: 'DELETE_CANDIDATES',
  UPLOAD_RESUMES: 'UPLOAD_RESUMES',

  // JD permissions
  VIEW_JDS: 'VIEW_JDS',
  CREATE_JDS: 'CREATE_JDS',
  EDIT_JDS: 'EDIT_JDS',
  DELETE_JDS: 'DELETE_JDS',

  // AI permissions
  RUN_AI_MATCHING: 'RUN_AI_MATCHING',
  TAILOR_RESUMES: 'TAILOR_RESUMES',

  // Resume permissions
  DOWNLOAD_RESUMES: 'DOWNLOAD_RESUMES',
  VIEW_RESUME_VERSIONS: 'VIEW_RESUME_VERSIONS',

  // Client permissions
  MANAGE_CLIENTS: 'MANAGE_CLIENTS',

  // Submission permissions
  MANAGE_SUBMISSIONS: 'MANAGE_SUBMISSIONS',

  // Export permissions
  EXPORT_DATA: 'EXPORT_DATA',

  // Analytics permissions
  VIEW_ANALYTICS: 'VIEW_ANALYTICS',

  // Notes permissions
  CREATE_NOTES: 'CREATE_NOTES',
  EDIT_NOTES: 'EDIT_NOTES',
  DELETE_NOTES: 'DELETE_NOTES',

  // Reminder permissions
  CREATE_REMINDERS: 'CREATE_REMINDERS',
  EDIT_REMINDERS: 'EDIT_REMINDERS',
  DELETE_REMINDERS: 'DELETE_REMINDERS',

  // Admin permissions
  MANAGE_USERS: 'MANAGE_USERS',
  MANAGE_SETTINGS: 'MANAGE_SETTINGS',
  VIEW_AUDIT_LOGS: 'VIEW_AUDIT_LOGS',
  MANAGE_AI_SETTINGS: 'MANAGE_AI_SETTINGS',
  VIEW_SYSTEM_HEALTH: 'VIEW_SYSTEM_HEALTH',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  SUPER_ADMIN: Object.values(PERMISSIONS),
  ADMIN: [
    PERMISSIONS.VIEW_CANDIDATES,
    PERMISSIONS.ADD_CANDIDATES,
    PERMISSIONS.EDIT_CANDIDATES,
    PERMISSIONS.DELETE_CANDIDATES,
    PERMISSIONS.UPLOAD_RESUMES,
    PERMISSIONS.VIEW_JDS,
    PERMISSIONS.CREATE_JDS,
    PERMISSIONS.EDIT_JDS,
    PERMISSIONS.DELETE_JDS,
    PERMISSIONS.RUN_AI_MATCHING,
    PERMISSIONS.TAILOR_RESUMES,
    PERMISSIONS.DOWNLOAD_RESUMES,
    PERMISSIONS.VIEW_RESUME_VERSIONS,
    PERMISSIONS.MANAGE_CLIENTS,
    PERMISSIONS.MANAGE_SUBMISSIONS,
    PERMISSIONS.EXPORT_DATA,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.MANAGE_SETTINGS,
    PERMISSIONS.VIEW_AUDIT_LOGS,
    PERMISSIONS.MANAGE_AI_SETTINGS,
    PERMISSIONS.VIEW_SYSTEM_HEALTH,
    PERMISSIONS.CREATE_NOTES,
    PERMISSIONS.EDIT_NOTES,
    PERMISSIONS.DELETE_NOTES,
    PERMISSIONS.CREATE_REMINDERS,
    PERMISSIONS.EDIT_REMINDERS,
    PERMISSIONS.DELETE_REMINDERS,
  ],
  MANAGER: [
    PERMISSIONS.VIEW_CANDIDATES,
    PERMISSIONS.ADD_CANDIDATES,
    PERMISSIONS.EDIT_CANDIDATES,
    PERMISSIONS.UPLOAD_RESUMES,
    PERMISSIONS.VIEW_JDS,
    PERMISSIONS.CREATE_JDS,
    PERMISSIONS.EDIT_JDS,
    PERMISSIONS.RUN_AI_MATCHING,
    PERMISSIONS.TAILOR_RESUMES,
    PERMISSIONS.DOWNLOAD_RESUMES,
    PERMISSIONS.VIEW_RESUME_VERSIONS,
    PERMISSIONS.MANAGE_CLIENTS,
    PERMISSIONS.MANAGE_SUBMISSIONS,
    PERMISSIONS.EXPORT_DATA,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.CREATE_NOTES,
    PERMISSIONS.EDIT_NOTES,
    PERMISSIONS.DELETE_NOTES,
    PERMISSIONS.CREATE_REMINDERS,
    PERMISSIONS.EDIT_REMINDERS,
    PERMISSIONS.DELETE_REMINDERS,
  ],
  RECRUITER: [
    PERMISSIONS.VIEW_CANDIDATES,
    PERMISSIONS.ADD_CANDIDATES,
    PERMISSIONS.EDIT_CANDIDATES,
    PERMISSIONS.UPLOAD_RESUMES,
    PERMISSIONS.VIEW_JDS,
    PERMISSIONS.CREATE_JDS,
    PERMISSIONS.EDIT_JDS,
    PERMISSIONS.RUN_AI_MATCHING,
    PERMISSIONS.TAILOR_RESUMES,
    PERMISSIONS.DOWNLOAD_RESUMES,
    PERMISSIONS.MANAGE_SUBMISSIONS,
    PERMISSIONS.CREATE_NOTES,
    PERMISSIONS.EDIT_NOTES,
    PERMISSIONS.DELETE_NOTES,
    PERMISSIONS.CREATE_REMINDERS,
    PERMISSIONS.EDIT_REMINDERS,
    PERMISSIONS.DELETE_REMINDERS,
  ],
};

export function getPermissionsForRole(role: string): Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}

/**
 * Maps kebab-case permission strings (used in API routes) to UPPER_SNAKE_CASE
 * PERMISSIONS enum values. This bridges the API convention ('candidates:read')
 * to the internal permission constants ('VIEW_CANDIDATES').
 */
const PERMISSION_MAP: Record<string, Permission> = {
  'candidates:read': PERMISSIONS.VIEW_CANDIDATES,
  'candidates:write': PERMISSIONS.ADD_CANDIDATES,
  'candidates:edit': PERMISSIONS.EDIT_CANDIDATES,
  'candidates:delete': PERMISSIONS.DELETE_CANDIDATES,
  'candidates:upload-resumes': PERMISSIONS.UPLOAD_RESUMES,
  'jobDescriptions:read': PERMISSIONS.VIEW_JDS,
  'jobDescriptions:write': PERMISSIONS.CREATE_JDS,
  'jobDescriptions:edit': PERMISSIONS.EDIT_JDS,
  'jobDescriptions:delete': PERMISSIONS.DELETE_JDS,
  'matching:run': PERMISSIONS.RUN_AI_MATCHING,
  'matching:read': PERMISSIONS.RUN_AI_MATCHING, // same permission
  'matching:write': PERMISSIONS.RUN_AI_MATCHING,
  'matching:delete': PERMISSIONS.RUN_AI_MATCHING,
  'resumeTailoring:read': PERMISSIONS.TAILOR_RESUMES,
  'resumeTailoring:write': PERMISSIONS.TAILOR_RESUMES,
  'resumeTailoring:delete': PERMISSIONS.TAILOR_RESUMES,
  'clients:read': PERMISSIONS.MANAGE_CLIENTS,
  'clients:write': PERMISSIONS.MANAGE_CLIENTS,
  'submissions:read': PERMISSIONS.MANAGE_SUBMISSIONS,
  'submissions:write': PERMISSIONS.MANAGE_SUBMISSIONS,
  'submissions:delete': PERMISSIONS.MANAGE_SUBMISSIONS,
  'talentPools:read': PERMISSIONS.VIEW_ANALYTICS, // closest mapping
  'talentPools:write': PERMISSIONS.VIEW_ANALYTICS,
  'talentPools:delete': PERMISSIONS.VIEW_ANALYTICS,
  'interviews:read': PERMISSIONS.VIEW_ANALYTICS,
  'interviews:write': PERMISSIONS.VIEW_ANALYTICS,
  'interviews:delete': PERMISSIONS.VIEW_ANALYTICS,

  // Notes permissions
  'notes:read': PERMISSIONS.EDIT_NOTES,
  'notes:write': PERMISSIONS.CREATE_NOTES,
  'notes:delete': PERMISSIONS.DELETE_NOTES,

  // Reminders permissions
  'reminders:read': PERMISSIONS.EDIT_REMINDERS,
  'reminders:write': PERMISSIONS.CREATE_REMINDERS,
  'reminders:delete': PERMISSIONS.DELETE_REMINDERS,
};

/**
 * Normalizes a permission string to the internal UPPER_SNAKE_CASE format.
 * Accepts both kebab-case API strings ('candidates:read') and internal
 * constants ('VIEW_CANDIDATES').
 */
export function normalizePermission(permission: string): Permission {
  // Already in internal format?
  if (Object.values(PERMISSIONS).includes(permission as Permission)) {
    return permission as Permission;
  }
  // Map from API kebab-case
  const mapped = PERMISSION_MAP[permission];
  if (mapped) return mapped;
  // Fallback: uppercase with underscores
  return permission.toUpperCase().replace(/:/g, '_') as Permission;
}

export function hasPermission(userPermissions: Permission[], requiredPermission: string): boolean {
  const normalized = normalizePermission(requiredPermission);
  return userPermissions.includes(normalized);
}

export function hasAnyPermission(userPermissions: Permission[], requiredPermissions: string[]): boolean {
  return requiredPermissions.some(p => hasPermission(userPermissions, p));
}

export function hasAllPermissions(userPermissions: Permission[], requiredPermissions: string[]): boolean {
  return requiredPermissions.every(p => hasPermission(userPermissions, p));
}

// ============================================
// AUTH HELPERS FOR API ROUTES
// ============================================

export interface AuthContext {
  userId: string;
  companyId: string;
  email: string;
  role: string;
  permissions: Permission[];
  sessionId: string;
}

export async function verifyAuth(request: NextRequest): Promise<AuthContext | null> {
  const accessToken = request.headers.get('authorization')?.replace('Bearer ', '') ||
    (await cookies()).get('access_token')?.value;

  if (!accessToken) return null;

  const payload = await verifyAccessToken(accessToken);
  if (!payload) return null;

  return {
    userId: payload.userId,
    companyId: payload.companyId,
    email: payload.email,
    role: payload.role,
    permissions: payload.permissions as Permission[],
    sessionId: payload.sessionId,
  };
}

export function requirePermission(auth: AuthContext, permission: string): { allowed: boolean; error?: string } {
  if (!hasPermission(auth.permissions, permission as Permission)) {
    return { allowed: false, error: `Missing permission: ${permission}` };
  }
  return { allowed: true };
}

// ============================================
// TWO-FACTOR AUTHENTICATION
// ============================================

import * as otplib from 'otplib';
import QRCode from 'qrcode';

export function generate2FASecret(): string {
  return otplib.authenticator.generateSecret();
}

export function get2FAAuthUrl(email: string, secret: string, companyName: string): string {
  return otplib.authenticator.keyuri(email, companyName, secret);
}

export async function generate2FAQRCode(email: string, secret: string, companyName: string): Promise<string> {
  const authUrl = get2FAAuthUrl(email, secret, companyName);
  return QRCode.toDataURL(authUrl);
}

export function verify2FAToken(token: string, secret: string): boolean {
  return otplib.authenticator.check(token, secret);
}

export function generateBackupCodes(count: number = 10): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    codes.push(randomBytes(4).toString('hex').toUpperCase());
  }
  return codes;
}

// ============================================
// LOGIN ATTEMPT TRACKING
// ============================================

export async function recordLoginAttempt(
  email: string,
  ipAddress: string,
  userAgent: string | undefined,
  success: boolean,
  failureReason?: string,
  companyId?: string
): Promise<void> {
  await prisma.loginAttempt.create({
    data: {
      email,
      ipAddress,
      userAgent,
      success,
      failureReason,
      companyId,
    },
  });
}

export async function checkLoginLockout(email: string, ipAddress: string): Promise<{
  locked: boolean;
  lockoutUntil?: Date;
  attempts: number;
}> {
  const recentAttempts = await prisma.loginAttempt.findMany({
    where: {
      OR: [
        { email },
        { ipAddress },
      ],
      createdAt: {
        gte: new Date(Date.now() - 15 * 60 * 1000), // Last 15 minutes
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  const failedAttempts = recentAttempts.filter(a => !a.success).length;

  const maxAttempts = 5;
  const lockoutDuration = 15 * 60 * 1000; // 15 minutes

  if (failedAttempts >= maxAttempts) {
    const lastFailed = recentAttempts.find(a => !a.success);
    if (lastFailed) {
      const lockoutUntil = new Date(lastFailed.createdAt.getTime() + lockoutDuration);
      if (lockoutUntil > new Date()) {
        return { locked: true, lockoutUntil, attempts: failedAttempts };
      }
    }
  }

  return { locked: false, attempts: failedAttempts };
}

// ============================================
// AUDIT LOGGING
// ============================================

export interface AuditLogData {
  userId?: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  oldValues?: any;
  newValues?: any;
  ipAddress?: string;
  userAgent?: string;
  companyId: string;
}

export async function createAuditLog(data: AuditLogData): Promise<void> {
  await prisma.auditLog.create({ data });
}

// ============================================
// PASSWORD RESET
// ============================================

export function generatePasswordResetToken(): string {
  return randomBytes(32).toString('hex');
}

export function generateEmailVerificationToken(): string {
  return randomBytes(32).toString('hex');
}