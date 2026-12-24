import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { UserRecord, UserRole } from './types.ts';
import { getDb } from './store.ts';

// Use process.env.JWT_SECRET when provided; otherwise generate a strong ephemeral secret in memory.
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  return process.env.JWT_SECRET?.trim() || EPHEMERAL_SECRET;
}

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: UserRecord;
}

export function signToken(user: UserRecord): string {
  const payload: AuthTokenPayload = {
    sub: user.id,
    role: user.role,
    email: user.email,
  };
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '12h' });
}

export function sanitizeUser(user: UserRecord) {
  const db = getDb();
  const studentProfile =
    user.role === 'student'
      ? db.studentProfiles.find((s) => s.userId === user.id) || null
      : null;
  const trainerProfile =
    user.role === 'trainer'
      ? db.trainerProfiles.find((t) => t.userId === user.id) || null
      : null;
  const campus = user.campusId
    ? db.campuses.find((c) => c.id === user.campusId) || null
    : studentProfile
      ? db.campuses.find((c) => c.id === studentProfile.campusId) || null
      : trainerProfile
        ? db.campuses.find((c) => c.id === trainerProfile.campusId) || null
        : null;
  const department = user.departmentId
    ? db.departments.find((d) => d.id === user.departmentId) || null
    : trainerProfile
      ? db.departments.find((d) => d.id === trainerProfile.departmentId) || null
      : null;

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    mobileNumber: user.mobileNumber,
    role: user.role,
    isActive: user.isActive,
    isSample: Boolean(user.isSample),
    campusId: user.campusId || studentProfile?.campusId || trainerProfile?.campusId || '',
    campusName: campus?.name || '',
    departmentId: user.departmentId || trainerProfile?.departmentId || '',
    departmentName: department?.name || '',
    hasPassword: Boolean(user.passwordHash),
    studentProfile,
    trainerProfile,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing bearer token.' });
    return;
  }
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
    const user = getDb().users.find((u) => u.id === decoded.sub);
    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Session is invalid or account is deactivated.' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}
