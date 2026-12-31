import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  initDatabase,
  getDb,
  persistState,
  nextId,
  nextTrackingId,
  addAuditLog,
  pushNotification,
  getStorageMode,
  createBackupSnapshot,
  restoreBackupSnapshot,
  UPLOADS_DIR,
  LOGO_DIR,
  ensureDirectories,
} from './server/store.ts';
import {
  signToken,
  sanitizeUser,
  requireAuth,
  requireRole,
  AuthenticatedRequest,
} from './server/auth.ts';
import {
  ALL_COMPLAINT_CATEGORIES,
  TRAINER_RELATED_CATEGORIES,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintRecord,
  ComplaintStatus,
  UserRecord,
} from './server/types.ts';
import { dispatchExpoPush, registerExpoPushToken, getRegisteredTokensCount } from './server/pushService.ts';

ensureDirectories();

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Helper to ensure untrusted input is a clean string (prevents NoSQL operator injection objects)
function asStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const ALLOWED_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
  'Reopened',
];

const ALLOWED_PRIORITIES: ComplaintPriority[] = ['Low', 'Medium', 'High', 'Critical'];

const AVAILABLE_COURSES = [
  'Web & Mobile App Development',
  'AI & Data Science',
  'Flutter Mobile Development',
  'UI/UX & Product Design',
  'Cloud Native Computing',
  'Cybersecurity Fundamentals',
  'Python & Automation',
  'Graphic Design & Video Editing',
];

const CLASS_TIMINGS = [
  'Mon / Wed / Fri · 09:00 AM – 12:00 PM',
  'Mon / Wed / Fri · 02:00 PM – 05:00 PM',
  'Mon / Wed / Fri · 06:00 PM – 09:00 PM',
  'Tue / Thu / Sat · 09:00 AM – 12:00 PM',
  'Tue / Thu / Sat · 02:00 PM – 05:00 PM',
  'Tue / Thu / Sat · 06:00 PM – 09:00 PM',
  'Sat / Sun · 10:00 AM – 01:00 PM',
  'Sat / Sun · 02:00 PM – 05:00 PM',
  'Custom / Other Scheduled Session',
];

// Safe attachment storage (5 MB cap, strict extension + MIME allowlist)
const ALLOWED_UPLOAD_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.doc', '.docx']);
const ALLOWED_UPLOAD_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const attachmentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${ALLOWED_UPLOAD_EXTS.has(ext) ? ext : '.bin'}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_UPLOAD_EXTS.has(ext) || !ALLOWED_UPLOAD_MIMES.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, WebP, PDF, DOC, and DOCX files up to 5 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const ALLOWED_LOGO_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']);
const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, LOGO_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `official-logo-${Date.now()}${ALLOWED_LOGO_EXTS.has(ext) ? ext : '.png'}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_LOGO_EXTS.has(ext)) {
      cb(new Error('Logo must be a PNG, JPG, WebP, or SVG image up to 2 MB.'));
      return;
    }
    cb(null, true);
  },
});

function formatComplaintForRole(c: ComplaintRecord, user: UserRecord) {
  const db = getDb();
  const feedback = db.feedbacks.find((f) => f.complaintId === c.id) || null;
  const hideIdentity = user.role === 'trainer' && c.isAnonymous;
  const commentsList = Array.isArray(c.comments) ? c.comments : [];
  const base = {
    ...c,
    studentName: hideIdentity ? 'Anonymous Student' : c.studentName,
    studentCode: hideIdentity ? 'PROTECTED' : c.studentCode,
    contactNumber: hideIdentity ? 'Protected' : c.contactNumber,
    investigationNotes:
      user.role === 'student'
        ? c.investigationNotes.filter((n) => !n.internalOnly)
        : c.investigationNotes,
    comments: commentsList.map((cm) =>
      hideIdentity && cm.authorRole === 'student'
        ? { ...cm, authorName: 'Anonymous Student' }
        : cm
    ),
    adminRemarks: user.role === 'student' ? undefined : c.adminRemarks,
    feedback,
  };
  return base;
}

function canAccessComplaint(user: UserRecord, c: ComplaintRecord): boolean {
  if (user.role === 'admin') return true;
  if (user.role === 'student') return c.studentUserId === user.id;
  if (user.role === 'trainer') {
    const trainerProfile = getDb().trainerProfiles.find((t) => t.userId === user.id);
    const deptId = user.departmentId || trainerProfile?.departmentId;
    return (
      c.trainerUserId === user.id ||
      (Boolean(deptId) && c.assignedDepartmentId === deptId)
    );
  }
  return false;
}

async function createApp() {
  await initDatabase();

  const app = express();
  app.set('trust proxy', 1);

  // Security headers (frameguard & CSP adjusted for embedded preview iframe compatibility)
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again shortly.' },
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please wait a few minutes.' },
  });

  app.use('/api', apiLimiter);

  // =========================================================================
  // PUBLIC ENDPOINTS
  // =========================================================================

  app.get('/api/public/config', (_req: Request, res: Response) => {
    const db = getDb();
    const storage = getStorageMode();
    const trainers = db.users
      .filter((u) => u.role === 'trainer' && u.isActive)
      .map((u) => {
        const tp = db.trainerProfiles.find((p) => p.userId === u.id);
        return {
          id: u.id,
          fullName: u.fullName,
          trainerCode: tp?.trainerCode || '',
          campusId: u.campusId || tp?.campusId || '',
          departmentId: u.departmentId || tp?.departmentId || '',
          specialization: tp?.specialization || '',
          coursesAssigned: tp?.coursesAssigned || [],
          classTimings: tp?.classTimings || [],
        };
      });

    res.json({
      settings: {
        organizationName: db.settings.organizationName,
        programName: db.settings.programName,
        portalTitle: db.settings.portalTitle,
        allowAnonymousComplaints: db.settings.allowAnonymousComplaints,
        allowStudentRegistration: db.settings.allowStudentRegistration,
        defaultSlaHours: db.settings.defaultSlaHours,
        hasLogo: Boolean(db.settings.logoFilename),
        logoUrl: db.settings.logoFilename
          ? `/api/public/logo?v=${encodeURIComponent(db.settings.logoUpdatedAt || '1')}`
          : null,
        smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
      },
      needsAdminClaim: !db.adminClaimed && !process.env.ADMIN_INITIAL_PASSWORD?.trim(),
      storageMode: storage.mode,
      mongoConnected: storage.mongoConnected,
      campuses: db.campuses.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        city: c.city,
        activeBatches: c.activeBatches,
      })),
      departments: db.departments.map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        slaHours: d.slaHours,
      })),
      trainers,
      courses: AVAILABLE_COURSES,
      classTimings: CLASS_TIMINGS,
      categories: ALL_COMPLAINT_CATEGORIES,
      trainerCategories: TRAINER_RELATED_CATEGORIES,
    });
  });

  app.get('/api/public/logo', (_req: Request, res: Response) => {
    const db = getDb();
    if (!db.settings.logoFilename) {
      res.status(404).json({ error: 'No custom logo uploaded.' });
      return;
    }
    const safeName = path.basename(db.settings.logoFilename);
    const resolved = path.resolve(LOGO_DIR, safeName);
    if (!resolved.startsWith(LOGO_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Logo file not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (db.settings.logoMimeType) {
      res.setHeader('Content-Type', db.settings.logoMimeType);
    }
    res.sendFile(resolved);
  });

  app.get('/api/public/stats', (_req: Request, res: Response) => {
    const db = getDb();
    const total = db.complaints.length;
    const resolved = db.complaints.filter((c) => c.status === 'Resolved').length;
    const active = db.complaints.filter((c) =>
      ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Reopened'].includes(c.status)
    ).length;
    const avgRating =
      db.feedbacks.length > 0
        ? Number(
            (
              db.feedbacks.reduce((acc, f) => acc + f.rating, 0) / db.feedbacks.length
            ).toFixed(1)
          )
        : 0;
    res.json({
      totalComplaints: total,
      resolvedComplaints: resolved,
      activeComplaints: active,
      campusesCount: db.campuses.length,
      departmentsCount: db.departments.length,
      averageRating: avgRating,
      hasSampleRecords: db.complaints.some((c) => c.isSample),
    });
  });

  app.get('/api/public/track/:trackingId', (req: Request, res: Response) => {
    const trackingId = asStr(req.params.trackingId, 40).toUpperCase();
    const complaint = getDb().complaints.find(
      (c) => c.trackingId.toUpperCase() === trackingId
    );
    if (!complaint) {
      res.status(404).json({ error: `No complaint found matching tracking ID ${trackingId}.` });
      return;
    }
    res.json({
      trackingId: complaint.trackingId,
      title: complaint.title,
      category: complaint.category,
      campusName: complaint.campusName,
      courseName: complaint.courseName,
      batchNumber: complaint.batchNumber,
      classTiming: complaint.classTiming,
      status: complaint.status,
      priority: complaint.priority,
      assignedDepartmentName: complaint.assignedDepartmentName || 'Pending Assignment',
      studentResponse: complaint.studentResponse || null,
      resolutionDetails: complaint.resolutionDetails || null,
      isAnonymous: complaint.isAnonymous,
      isSample: Boolean(complaint.isSample),
      createdAt: complaint.createdAt,
      updatedAt: complaint.updatedAt,
      resolvedAt: complaint.resolvedAt || null,
      statusHistory: complaint.statusHistory.map((h) => ({
        status: h.status,
        note: h.note,
        timestamp: h.timestamp,
      })),
    });
  });

  // =========================================================================
  // AUTHENTICATION ENDPOINTS
  // =========================================================================

  app.get('/api/auth/setup-status', (_req: Request, res: Response) => {
    const db = getDb();
    res.json({
      needsAdminClaim: !db.adminClaimed && !process.env.ADMIN_INITIAL_PASSWORD?.trim(),
      allowStudentRegistration: db.settings.allowStudentRegistration,
    });
  });

  app.post('/api/auth/claim-admin', authLimiter, async (req: Request, res: Response) => {
    const db = getDb();
    if (db.adminClaimed || process.env.ADMIN_INITIAL_PASSWORD?.trim()) {
      res.status(409).json({ error: 'Administrator account is already configured.' });
      return;
    }
    const fullName = asStr(req.body.fullName, 120) || 'SCMS Administrator';
    const email = asStr(req.body.email, 160).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid administrator email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const adminUser: UserRecord = {
      id: nextId('usr-adm'),
      fullName,
      email,
      mobileNumber: asStr(req.body.mobileNumber, 30) || '',
      role: 'admin',
      passwordHash,
      isActive: true,
      isSample: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.users.unshift(adminUser);
    db.adminClaimed = true;
    addAuditLog({
      actorId: adminUser.id,
      actorName: adminUser.fullName,
      actorRole: 'admin',
      action: 'ADMIN_ACCOUNT_CLAIMED',
      entityType: 'auth',
      entityId: adminUser.id,
      summary: `Initial administrator account (${adminUser.email}) claimed via first-run setup.`,
      ipAddress: req.ip,
    });
    await persistState();

    const token = signToken(adminUser);
    res.status(201).json({ token, user: sanitizeUser(adminUser) });
  });

  app.post('/api/auth/register', authLimiter, async (req: Request, res: Response) => {
    const db = getDb();
    if (!db.settings.allowStudentRegistration) {
      res.status(403).json({ error: 'Student self-registration is currently closed by admin.' });
      return;
    }

    const fullName = asStr(req.body.fullName, 120);
    const email = asStr(req.body.email, 160).toLowerCase();
    const mobileNumber = asStr(req.body.mobileNumber, 30);
    const studentId = asStr(req.body.studentId, 50).toUpperCase();
    const campusId = asStr(req.body.campusId, 80);
    const courseName = asStr(req.body.courseName, 120);
    const batchNumber = asStr(req.body.batchNumber, 50);
    const classTiming = asStr(req.body.classTiming, 120);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!fullName || !isValidEmail(email) || !mobileNumber || !studentId || !campusId || !courseName || !batchNumber || !classTiming) {
      res.status(400).json({ error: 'Please complete all required registration fields.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (!db.campuses.some((c) => c.id === campusId)) {
      res.status(400).json({ error: 'Selected campus was not found.' });
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email is already registered.' });
      return;
    }
    if (db.studentProfiles.some((s) => s.studentId.toUpperCase() === studentId)) {
      res.status(409).json({ error: 'This Student ID is already registered.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();
    const newUser: UserRecord = {
      id: nextId('usr-stu'),
      fullName,
      email,
      mobileNumber,
      role: 'student',
      passwordHash,
      isActive: true,
      isSample: false,
      campusId,
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(newUser);
    db.studentProfiles.push({
      id: nextId('stp'),
      userId: newUser.id,
      studentId,
      campusId,
      courseName,
      batchNumber,
      classTiming,
      enrollmentYear: new Date().getFullYear(),
      isSample: false,
    });

    pushNotification({
      userId: newUser.id,
      type: 'submitted',
      title: 'Welcome to Saylani SCMS',
      message: 'Your student account is active. You can now submit and track campus complaints.',
    });

    addAuditLog({
      actorId: newUser.id,
      actorName: newUser.fullName,
      actorRole: 'student',
      action: 'STUDENT_REGISTERED',
      entityType: 'user',
      entityId: newUser.id,
      summary: `Student registered (${studentId}) for ${courseName} - ${batchNumber}.`,
      ipAddress: req.ip,
    });

    await persistState();
    const token = signToken(newUser);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/login', authLimiter, async (req: Request, res: Response) => {
    const email = asStr(req.body.email, 160).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Please provide both email address and password.' });
      return;
    }

    const user = getDb().users.find((u) => u.email.toLowerCase() === email);
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'This account has been deactivated. Contact campus administration.' });
      return;
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    addAuditLog({
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'auth',
      entityId: user.id,
      summary: `${user.role.toUpperCase()} signed in (${user.email}).`,
      ipAddress: req.ip,
    });
    await persistState();

    const token = signToken(user);
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/forgot-password', authLimiter, async (req: Request, res: Response) => {
    const db = getDb();
    const email = asStr(req.body.email, 160).toLowerCase();
    const note = asStr(req.body.note, 300);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const matchedUser = db.users.find((u) => u.email.toLowerCase() === email && u.isActive);
    const now = new Date().toISOString();

    if (matchedUser) {
      // Avoid flooding duplicate pending requests for the same email
      const existing = db.passwordResetRequests.find(
        (r) => r.email === email && (r.status === 'pending' || r.status === 'code_issued')
      );
      if (existing) {
        existing.note = note || existing.note;
        existing.requestedAt = now;
        existing.ipAddress = req.ip;
      } else {
        db.passwordResetRequests.unshift({
          id: nextId('pwr'),
          email,
          userId: matchedUser.id,
          userName: matchedUser.fullName,
          userRole: matchedUser.role,
          note: note || undefined,
          status: 'pending',
          failedAttempts: 0,
          requestedAt: now,
          ipAddress: req.ip,
        });
      }

      // Alert administrators so they can verify identity and issue a one-time reset code
      db.users
        .filter((u) => u.role === 'admin' && u.isActive)
        .forEach((adm) => {
          pushNotification({
            userId: adm.id,
            type: 'status_changed',
            title: 'Password Reset Request',
            message: `${matchedUser.fullName} (${matchedUser.email}) requested a password reset.`,
          });
        });

      addAuditLog({
        actorId: matchedUser.id,
        actorName: matchedUser.fullName,
        actorRole: matchedUser.role,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'auth',
        entityId: matchedUser.id,
        summary: `Submitted password reset request for ${email}.`,
        ipAddress: req.ip,
      });
      await persistState();
    }

    // Generic response prevents email enumeration
    res.json({
      message:
        'If an active account matches that email, a password reset request has been logged. Once your SCMS Administrator issues a 6-digit verification code (or if SMTP email delivery is configured), enter it in Step 2 below to set your new password.',
    });
  });

  app.post('/api/auth/reset-password', authLimiter, async (req: Request, res: Response) => {
    const db = getDb();
    const email = asStr(req.body.email, 160).toLowerCase();
    const code = asStr(req.body.code, 12).replace(/\s+/g, '');
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';

    if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter a valid email address and 6-digit verification code.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }

    const request = db.passwordResetRequests.find(
      (r) => r.email === email && r.status === 'code_issued' && r.codeHash && r.codeExpiresAt
    );
    if (!request || !request.codeHash || !request.codeExpiresAt) {
      res.status(400).json({ error: 'Invalid or expired reset code.' });
      return;
    }
    if (new Date(request.codeExpiresAt).getTime() < Date.now()) {
      request.status = 'dismissed';
      request.codeHash = undefined;
      await persistState();
      res.status(400).json({ error: 'This reset code has expired. Please request a new code.' });
      return;
    }
    if (request.failedAttempts >= 5) {
      request.status = 'dismissed';
      request.codeHash = undefined;
      await persistState();
      res.status(429).json({ error: 'Too many invalid attempts. Please submit a new reset request.' });
      return;
    }

    const incomingHash = crypto.createHash('sha256').update(code).digest('hex');
    const storedBuf = Buffer.from(request.codeHash, 'hex');
    const incomingBuf = Buffer.from(incomingHash, 'hex');
    const matches =
      storedBuf.length === incomingBuf.length && crypto.timingSafeEqual(storedBuf, incomingBuf);

    if (!matches) {
      request.failedAttempts += 1;
      await persistState();
      res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
      return;
    }

    const target = db.users.find((u) => u.email.toLowerCase() === email && u.isActive);
    if (!target) {
      res.status(404).json({ error: 'Account not found or inactive.' });
      return;
    }

    target.passwordHash = await bcrypt.hash(newPassword, 10);
    target.updatedAt = new Date().toISOString();
    request.status = 'completed';
    request.codeHash = undefined;
    request.codeExpiresAt = undefined;
    request.resolvedAt = target.updatedAt;

    addAuditLog({
      actorId: target.id,
      actorName: target.fullName,
      actorRole: target.role,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'auth',
      entityId: target.id,
      summary: `Password successfully reset using verified one-time code.`,
      ipAddress: req.ip,
    });
    await persistState();

    res.json({ message: 'Your password has been reset. You can now sign in with your new password.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: sanitizeUser(req.user!) });
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = req.user!;
    const fullName = asStr(req.body.fullName, 120);
    const mobileNumber = asStr(req.body.mobileNumber, 30);

    if (fullName) user.fullName = fullName;
    if (mobileNumber) user.mobileNumber = mobileNumber;
    user.updatedAt = new Date().toISOString();

    if (user.role === 'student') {
      const sp = db.studentProfiles.find((s) => s.userId === user.id);
      if (sp) {
        const courseName = asStr(req.body.courseName, 120);
        const batchNumber = asStr(req.body.batchNumber, 50);
        const classTiming = asStr(req.body.classTiming, 120);
        const campusId = asStr(req.body.campusId, 80);
        if (courseName) sp.courseName = courseName;
        if (batchNumber) sp.batchNumber = batchNumber;
        if (classTiming) sp.classTiming = classTiming;
        if (campusId && db.campuses.some((c) => c.id === campusId)) {
          sp.campusId = campusId;
          user.campusId = campusId;
        }
      }
    }

    if (user.role === 'trainer') {
      const tp = db.trainerProfiles.find((t) => t.userId === user.id);
      if (tp && typeof req.body.specialization === 'string') {
        tp.specialization = asStr(req.body.specialization, 180);
      }
    }

    await persistState();
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.updatedAt = new Date().toISOString();
    addAuditLog({
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      entityType: 'auth',
      entityId: user.id,
      summary: 'User changed their account password.',
      ipAddress: req.ip,
    });
    await persistState();
    res.json({ message: 'Password updated successfully.' });
  });

  // =========================================================================
  // MOBILE PUSH NOTIFICATION TOKEN REGISTRATION
  // =========================================================================

  app.post('/api/mobile/push-token', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const expoPushToken = asStr(req.body.expoPushToken, 200);
    const platformRaw = asStr(req.body.platform, 20);
    const platform = platformRaw === 'ios' || platformRaw === 'web' ? platformRaw : 'android';
    if (!expoPushToken) {
      res.status(400).json({ error: 'expoPushToken is required.' });
      return;
    }
    const entry = registerExpoPushToken(req.user!.id, expoPushToken, platform);
    res.json({ registered: true, entry, activeDevices: getRegisteredTokensCount() });
  });

  // =========================================================================
  // COMPLAINTS API (RBAC strictly enforced)
  // =========================================================================

  app.get('/api/complaints', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = req.user!;

    let list = db.complaints.filter((c) => canAccessComplaint(user, c));

    const search = asStr(req.query.search, 120).toLowerCase();
    const status = asStr(req.query.status, 40);
    const priority = asStr(req.query.priority, 40);
    const category = asStr(req.query.category, 100);
    const campusId = asStr(req.query.campusId, 80);
    const trainerName = asStr(req.query.trainerName, 120).toLowerCase();
    const batch = asStr(req.query.batch, 60).toLowerCase();
    const dateFrom = asStr(req.query.dateFrom, 20);
    const dateTo = asStr(req.query.dateTo, 20);

    if (search) {
      list = list.filter(
        (c) =>
          c.trackingId.toLowerCase().includes(search) ||
          c.title.toLowerCase().includes(search) ||
          (user.role !== 'trainer' || !c.isAnonymous
            ? c.studentName.toLowerCase().includes(search) || c.studentCode.toLowerCase().includes(search)
            : false) ||
          (c.trainerName || '').toLowerCase().includes(search) ||
          c.category.toLowerCase().includes(search)
      );
    }
    if (status && status !== 'All') list = list.filter((c) => c.status === status);
    if (priority && priority !== 'All') list = list.filter((c) => c.priority === priority);
    if (category && category !== 'All') list = list.filter((c) => c.category === category);
    if (campusId && campusId !== 'All') list = list.filter((c) => c.campusId === campusId);
    if (trainerName) {
      list = list.filter((c) => (c.trainerName || '').toLowerCase().includes(trainerName));
    }
    if (batch) {
      list = list.filter((c) => c.batchNumber.toLowerCase().includes(batch));
    }
    if (dateFrom) list = list.filter((c) => c.complaintDate >= dateFrom);
    if (dateTo) list = list.filter((c) => c.complaintDate <= dateTo);

    list = [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(5, Number(req.query.pageSize || 15)));
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const paginated = list.slice((page - 1) * pageSize, page * pageSize);

    res.json({
      items: paginated.map((c) => formatComplaintForRole(c, user)),
      pagination: { page, pageSize, total, totalPages },
    });
  });

  app.get('/api/complaints/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const idParam = asStr(req.params.id, 60);
    const complaint = db.complaints.find(
      (c) => c.id === idParam || c.trackingId.toUpperCase() === idParam.toUpperCase()
    );
    if (!complaint) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    if (!canAccessComplaint(req.user!, complaint)) {
      res.status(403).json({ error: 'You are not authorized to view this complaint.' });
      return;
    }
    res.json({ complaint: formatComplaintForRole(complaint, req.user!) });
  });

  app.post(
    '/api/complaints',
    requireAuth,
    requireRole('student', 'admin'),
    (req: AuthenticatedRequest, res: Response, next) => {
      attachmentUpload.array('attachments', 3)(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: (err as Error).message });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const user = req.user!;
      const sp = db.studentProfiles.find((s) => s.userId === user.id);

      const title = asStr(req.body.title, 180);
      const category = asStr(req.body.category, 100) as ComplaintCategory;
      const description = asStr(req.body.description, 4000);
      const complaintDate = asStr(req.body.complaintDate, 20) || new Date().toISOString().slice(0, 10);
      const preferredContactRaw = asStr(req.body.preferredContactMethod, 40);
      const preferredContactMethod =
        preferredContactRaw === 'Mobile Call' ||
        preferredContactRaw === 'SMS / WhatsApp' ||
        preferredContactRaw === 'In-Portal Only'
          ? preferredContactRaw
          : 'Email';

      const isAnonymous =
        db.settings.allowAnonymousComplaints &&
        (req.body.isAnonymous === true || req.body.isAnonymous === 'true');

      if (!title || !description || !ALL_COMPLAINT_CATEGORIES.includes(category)) {
        res.status(400).json({ error: 'Please provide a valid title, category, and complaint description.' });
        return;
      }

      const campusId = asStr(req.body.campusId, 80) || sp?.campusId || user.campusId || db.campuses[0]?.id || '';
      const campus = db.campuses.find((c) => c.id === campusId) || db.campuses[0];
      const courseName = asStr(req.body.courseName, 120) || sp?.courseName || 'General IT Track';
      const batchNumber = asStr(req.body.batchNumber, 60) || sp?.batchNumber || 'Batch 12';
      const classTiming = asStr(req.body.classTiming, 140) || sp?.classTiming || CLASS_TIMINGS[0];
      const contactNumber = asStr(req.body.contactNumber, 30) || user.mobileNumber;
      const studentCode = asStr(req.body.studentCode, 60) || sp?.studentId || 'SMIT-EXT';
      const priorityRaw = asStr(req.body.priority, 20) as ComplaintPriority;
      const priority: ComplaintPriority = ALLOWED_PRIORITIES.includes(priorityRaw) ? priorityRaw : 'Medium';

      const isTrainerRelated = TRAINER_RELATED_CATEGORIES.includes(category);
      const trainerUserId = isTrainerRelated ? asStr(req.body.trainerUserId, 80) : '';
      const matchedTrainer = trainerUserId
        ? db.users.find((u) => u.id === trainerUserId && u.role === 'trainer')
        : undefined;
      const matchedTrainerProfile = matchedTrainer
        ? db.trainerProfiles.find((tp) => tp.userId === matchedTrainer.id)
        : undefined;

      const files = (req.files as Express.Multer.File[] | undefined) || [];
      const attachments = files.map((file) => ({
        id: nextId('att'),
        originalName: path.basename(file.originalname).slice(0, 140),
        filename: file.filename,
        mimeType: file.mimetype,
        size: file.size,
        uploadedAt: new Date().toISOString(),
      }));

      const now = new Date().toISOString();
      const trackingId = nextTrackingId();

      const complaint: ComplaintRecord = {
        id: nextId('cmp'),
        trackingId,
        studentUserId: user.id,
        studentName: user.fullName,
        studentCode,
        contactNumber,
        preferredContactMethod,
        isAnonymous,
        campusId: campus.id,
        campusName: campus.name,
        courseName,
        batchNumber,
        classTiming,
        title,
        category,
        description,
        complaintDate,
        isTrainerRelated,
        trainerUserId: matchedTrainer?.id || undefined,
        trainerName: isTrainerRelated
          ? matchedTrainer?.fullName || asStr(req.body.trainerName, 120) || undefined
          : undefined,
        trainerCode: isTrainerRelated
          ? matchedTrainerProfile?.trainerCode || asStr(req.body.trainerCode, 60) || undefined
          : undefined,
        classSession: isTrainerRelated ? asStr(req.body.classSession, 140) || undefined : undefined,
        specificIssue: isTrainerRelated ? asStr(req.body.specificIssue, 180) || undefined : undefined,
        detailedExplanation: isTrainerRelated
          ? asStr(req.body.detailedExplanation, 2000) || undefined
          : undefined,
        status: 'Submitted',
        priority,
        attachments,
        statusHistory: [
          {
            status: 'Submitted',
            note: isAnonymous
              ? 'Complaint submitted confidentially under anonymous policy.'
              : 'Complaint submitted via SCMS portal.',
            actorName: isAnonymous ? 'Anonymous Student' : user.fullName,
            actorRole: user.role,
            timestamp: now,
          },
        ],
        investigationNotes: [],
        comments: [],
        isSample: false,
        createdAt: now,
        updatedAt: now,
      };

      db.complaints.unshift(complaint);

      pushNotification({
        userId: user.id,
        complaintId: complaint.id,
        trackingId: complaint.trackingId,
        type: 'submitted',
        title: `Complaint Submitted · ${complaint.trackingId}`,
        message: `Your complaint "${complaint.title}" has been received and queued for review.`,
      });

      // Notify all admins
      db.users
        .filter((u) => u.role === 'admin')
        .forEach((adm) => {
          pushNotification({
            userId: adm.id,
            complaintId: complaint.id,
            trackingId: complaint.trackingId,
            type: 'submitted',
            title: `New Complaint · ${complaint.trackingId}`,
            message: `${complaint.category} reported at ${complaint.campusName}.`,
          });
          void dispatchExpoPush(adm.id, `New Complaint ${complaint.trackingId}`, complaint.title, {
            complaintId: complaint.id,
            trackingId: complaint.trackingId,
          });
        });

      void dispatchExpoPush(
        user.id,
        `Submitted ${complaint.trackingId}`,
        `We received "${complaint.title}".`,
        { complaintId: complaint.id, trackingId: complaint.trackingId }
      );

      addAuditLog({
        actorId: user.id,
        actorName: isAnonymous ? 'Anonymous Student' : user.fullName,
        actorRole: user.role,
        action: 'COMPLAINT_CREATED',
        entityType: 'complaint',
        entityId: complaint.trackingId,
        summary: `Filed ${complaint.category} (${complaint.priority} priority) at ${complaint.campusName}.`,
        ipAddress: req.ip,
      });

      await persistState();
      res.status(201).json({ complaint: formatComplaintForRole(complaint, user) });
    }
  );

  app.patch(
    '/api/complaints/:id/admin',
    requireAuth,
    requireRole('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const admin = req.user!;
      const complaint = db.complaints.find((c) => c.id === req.params.id);
      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }

      const prevStatus = complaint.status;
      const statusRaw = asStr(req.body.status, 40) as ComplaintStatus;
      const priorityRaw = asStr(req.body.priority, 40) as ComplaintPriority;
      const assignedDepartmentId = asStr(req.body.assignedDepartmentId, 80);
      const assignedStaffName = asStr(req.body.assignedStaffName, 120);
      const trainerUserId = asStr(req.body.trainerUserId, 80);
      const adminRemarks = typeof req.body.adminRemarks === 'string' ? asStr(req.body.adminRemarks, 2000) : undefined;
      const studentResponse = typeof req.body.studentResponse === 'string' ? asStr(req.body.studentResponse, 2000) : undefined;
      const resolutionDetails = typeof req.body.resolutionDetails === 'string' ? asStr(req.body.resolutionDetails, 2000) : undefined;
      const note = asStr(req.body.statusNote, 400);

      const now = new Date().toISOString();
      let assignedChanged = false;

      if (assignedDepartmentId !== undefined && assignedDepartmentId !== '' && assignedDepartmentId !== complaint.assignedDepartmentId) {
        const dept = db.departments.find((d) => d.id === assignedDepartmentId);
        if (dept) {
          complaint.assignedDepartmentId = dept.id;
          complaint.assignedDepartmentName = dept.name;
          assignedChanged = true;
        }
      }
      if (assignedStaffName) complaint.assignedStaffName = assignedStaffName;
      if (trainerUserId) {
        const tr = db.users.find((u) => u.id === trainerUserId && u.role === 'trainer');
        if (tr) {
          complaint.trainerUserId = tr.id;
          complaint.trainerName = tr.fullName;
          const tp = db.trainerProfiles.find((p) => p.userId === tr.id);
          complaint.trainerCode = tp?.trainerCode;
          assignedChanged = true;
        }
      }
      if (ALLOWED_PRIORITIES.includes(priorityRaw)) {
        complaint.priority = priorityRaw;
      }
      if (adminRemarks !== undefined) complaint.adminRemarks = adminRemarks;
      if (studentResponse !== undefined && studentResponse !== complaint.studentResponse) {
        complaint.studentResponse = studentResponse;
        pushNotification({
          userId: complaint.studentUserId,
          complaintId: complaint.id,
          trackingId: complaint.trackingId,
          type: 'admin_response',
          title: `Response Received · ${complaint.trackingId}`,
          message: studentResponse.slice(0, 140),
        });
      }
      if (resolutionDetails !== undefined) complaint.resolutionDetails = resolutionDetails;

      if (ALLOWED_STATUSES.includes(statusRaw) && statusRaw !== prevStatus) {
        complaint.status = statusRaw;
        if (statusRaw === 'Resolved') {
          complaint.resolvedAt = now;
        }
        complaint.statusHistory.push({
          status: statusRaw,
          note: note || `Status updated to ${statusRaw} by ${admin.fullName}.`,
          actorName: admin.fullName,
          actorRole: 'admin',
          timestamp: now,
        });

        const ntfType =
          statusRaw === 'Resolved'
            ? 'resolved'
            : statusRaw === 'Reopened'
              ? 'reopened'
              : statusRaw === 'Assigned'
                ? 'assigned'
                : 'status_changed';

        pushNotification({
          userId: complaint.studentUserId,
          complaintId: complaint.id,
          trackingId: complaint.trackingId,
          type: ntfType,
          title: `Status: ${statusRaw} · ${complaint.trackingId}`,
          message: note || `Your complaint status changed from ${prevStatus} to ${statusRaw}.`,
        });

        void dispatchExpoPush(
          complaint.studentUserId,
          `${complaint.trackingId}: ${statusRaw}`,
          note || `Status updated to ${statusRaw}.`,
          { complaintId: complaint.id, trackingId: complaint.trackingId }
        );
      }

      if (assignedChanged) {
        // Notify assigned department trainers
        const deptTrainers = db.users.filter(
          (u) =>
            u.role === 'trainer' &&
            (u.id === complaint.trainerUserId ||
              (complaint.assignedDepartmentId && u.departmentId === complaint.assignedDepartmentId))
        );
        deptTrainers.forEach((tr) => {
          pushNotification({
            userId: tr.id,
            complaintId: complaint.id,
            trackingId: complaint.trackingId,
            type: 'assigned',
            title: `Complaint Assigned · ${complaint.trackingId}`,
            message: `${complaint.title} requires review (${complaint.priority} priority).`,
          });
          void dispatchExpoPush(tr.id, `Assigned ${complaint.trackingId}`, complaint.title, {
            complaintId: complaint.id,
            trackingId: complaint.trackingId,
          });
        });
      }

      complaint.updatedAt = now;
      addAuditLog({
        actorId: admin.id,
        actorName: admin.fullName,
        actorRole: 'admin',
        action: 'COMPLAINT_UPDATED_ADMIN',
        entityType: 'complaint',
        entityId: complaint.trackingId,
        summary: `Updated status=${complaint.status}, priority=${complaint.priority}, dept=${complaint.assignedDepartmentName || 'Unassigned'}.`,
        ipAddress: req.ip,
      });

      await persistState();
      res.json({ complaint: formatComplaintForRole(complaint, admin) });
    }
  );

  app.post(
    '/api/complaints/:id/investigation-note',
    requireAuth,
    requireRole('trainer', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const user = req.user!;
      const complaint = db.complaints.find((c) => c.id === req.params.id);
      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      if (!canAccessComplaint(user, complaint)) {
        res.status(403).json({ error: 'You are not authorized to update this complaint.' });
        return;
      }

      const message = asStr(req.body.message, 2000);
      const internalOnly = Boolean(req.body.internalOnly);
      const markInProgress = Boolean(req.body.markInProgress);
      const markInvestigationComplete = Boolean(req.body.markInvestigationComplete);

      if (!message) {
        res.status(400).json({ error: 'Please write an investigation note before submitting.' });
        return;
      }

      const now = new Date().toISOString();
      complaint.investigationNotes.unshift({
        id: nextId('note'),
        authorId: user.id,
        authorName: user.fullName,
        authorRole: user.role,
        message,
        internalOnly,
        createdAt: now,
      });

      if (markInProgress && ['Assigned', 'Submitted', 'Under Review'].includes(complaint.status)) {
        complaint.status = 'In Progress';
        complaint.statusHistory.push({
          status: 'In Progress',
          note: `Investigation started by ${user.fullName}.`,
          actorName: user.fullName,
          actorRole: user.role,
          timestamp: now,
        });
      }

      if (markInvestigationComplete) {
        complaint.statusHistory.push({
          status: complaint.status,
          note: `Investigation completed by ${user.fullName}. Awaiting final administrative decision.`,
          actorName: user.fullName,
          actorRole: user.role,
          timestamp: now,
        });
      }

      // Notify admins of trainer update
      db.users
        .filter((u) => u.role === 'admin' && u.id !== user.id)
        .forEach((adm) => {
          pushNotification({
            userId: adm.id,
            complaintId: complaint.id,
            trackingId: complaint.trackingId,
            type: 'status_changed',
            title: `Investigation Update · ${complaint.trackingId}`,
            message: `${user.fullName} posted a ${internalOnly ? 'private admin' : 'shared'} update.`,
          });
        });

      complaint.updatedAt = now;
      addAuditLog({
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'INVESTIGATION_NOTE_ADDED',
        entityType: 'complaint',
        entityId: complaint.trackingId,
        summary: `${user.role} submitted investigation update (${internalOnly ? 'internal' : 'shared'}).`,
        ipAddress: req.ip,
      });

      await persistState();
      res.status(201).json({ complaint: formatComplaintForRole(complaint, user) });
    }
  );

  app.post(
    '/api/complaints/:id/reopen',
    requireAuth,
    requireRole('student', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const user = req.user!;
      const complaint = db.complaints.find((c) => c.id === req.params.id);
      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      if (user.role === 'student' && complaint.studentUserId !== user.id) {
        res.status(403).json({ error: 'Not authorized to reopen this complaint.' });
        return;
      }
      const reason = asStr(req.body.reason, 1000) || 'Issue requires further review.';
      const now = new Date().toISOString();
      complaint.status = 'Reopened';
      complaint.statusHistory.push({
        status: 'Reopened',
        note: reason,
        actorName: user.role === 'student' && complaint.isAnonymous ? 'Anonymous Student' : user.fullName,
        actorRole: user.role,
        timestamp: now,
      });
      complaint.updatedAt = now;

      db.users
        .filter((u) => u.role === 'admin')
        .forEach((adm) => {
          pushNotification({
            userId: adm.id,
            complaintId: complaint.id,
            trackingId: complaint.trackingId,
            type: 'reopened',
            title: `Complaint Reopened · ${complaint.trackingId}`,
            message: reason.slice(0, 140),
          });
        });

      addAuditLog({
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'COMPLAINT_REOPENED',
        entityType: 'complaint',
        entityId: complaint.trackingId,
        summary: `Reopened with note: ${reason.slice(0, 100)}`,
        ipAddress: req.ip,
      });

      await persistState();
      res.json({ complaint: formatComplaintForRole(complaint, user) });
    }
  );

  // Two-way complaint communication thread (Student, Admin, Assigned Trainer/Staff)
  app.post(
    '/api/complaints/:id/comments',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const user = req.user!;
      const complaint = db.complaints.find((c) => c.id === req.params.id);
      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      if (!canAccessComplaint(user, complaint)) {
        res.status(403).json({ error: 'You are not authorized to comment on this complaint.' });
        return;
      }
      const message = asStr(req.body.message, 2000);
      if (!message) {
        res.status(400).json({ error: 'Comment message cannot be empty.' });
        return;
      }
      if (!Array.isArray(complaint.comments)) {
        complaint.comments = [];
      }

      const now = new Date().toISOString();
      const displayName =
        user.role === 'student' && complaint.isAnonymous ? 'Anonymous Student' : user.fullName;

      complaint.comments.push({
        id: nextId('cmt'),
        authorId: user.id,
        authorName: displayName,
        authorRole: user.role,
        message,
        createdAt: now,
      });
      complaint.updatedAt = now;

      // Notify relevant participants other than the author
      const recipients = new Set<string>();
      if (complaint.studentUserId !== user.id) recipients.add(complaint.studentUserId);
      if (complaint.trainerUserId && complaint.trainerUserId !== user.id) {
        recipients.add(complaint.trainerUserId);
      }
      db.users
        .filter((u) => u.role === 'admin' && u.isActive && u.id !== user.id)
        .forEach((adm) => recipients.add(adm.id));

      recipients.forEach((uid) => {
        pushNotification({
          userId: uid,
          complaintId: complaint.id,
          trackingId: complaint.trackingId,
          type: 'comment',
          title: `New Reply · ${complaint.trackingId}`,
          message: `${displayName}: ${message.slice(0, 120)}`,
        });
        void dispatchExpoPush(uid, `Reply on ${complaint.trackingId}`, message.slice(0, 120), {
          complaintId: complaint.id,
          trackingId: complaint.trackingId,
        });
      });

      addAuditLog({
        actorId: user.id,
        actorName: displayName,
        actorRole: user.role,
        action: 'COMPLAINT_COMMENT_POSTED',
        entityType: 'complaint',
        entityId: complaint.trackingId,
        summary: `Posted reply on communication thread (${complaint.trackingId}).`,
        ipAddress: req.ip,
      });

      await persistState();
      res.status(201).json({ complaint: formatComplaintForRole(complaint, user) });
    }
  );

  // Authenticated attachment download with path traversal protection
  app.get('/api/uploads/:filename', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rawName = path.basename(asStr(req.params.filename, 160));
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    const complaint = getDb().complaints.find((c) =>
      c.attachments.some((a) => a.filename === rawName)
    );
    if (!complaint || !canAccessComplaint(req.user!, complaint)) {
      res.status(403).json({ error: 'Not authorized to download this attachment.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // =========================================================================
  // FEEDBACK & RATING
  // =========================================================================

  app.post(
    '/api/complaints/:id/feedback',
    requireAuth,
    requireRole('student'),
    async (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const user = req.user!;
      const complaint = db.complaints.find((c) => c.id === req.params.id);
      if (!complaint || complaint.studentUserId !== user.id) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      if (complaint.status !== 'Resolved') {
        res.status(400).json({ error: 'Feedback can be submitted once the complaint is Resolved.' });
        return;
      }
      if (db.feedbacks.some((f) => f.complaintId === complaint.id)) {
        res.status(409).json({ error: 'Feedback has already been submitted for this complaint.' });
        return;
      }

      const rating = Math.round(Number(req.body.rating));
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
        return;
      }
      const satRaw = asStr(req.body.resolutionSatisfaction, 40);
      const resolutionSatisfaction =
        satRaw === 'Very Satisfied' || satRaw === 'Satisfied' || satRaw === 'Neutral' || satRaw === 'Dissatisfied'
          ? satRaw
          : rating >= 4
            ? 'Satisfied'
            : rating === 3
              ? 'Neutral'
              : 'Dissatisfied';

      const fb = {
        id: nextId('fb'),
        complaintId: complaint.id,
        trackingId: complaint.trackingId,
        studentUserId: user.id,
        studentName: complaint.isAnonymous ? 'Anonymous Student' : user.fullName,
        rating,
        resolutionSatisfaction: resolutionSatisfaction as 'Very Satisfied' | 'Satisfied' | 'Neutral' | 'Dissatisfied',
        comments: asStr(req.body.comments, 1500),
        suggestions: asStr(req.body.suggestions, 1000) || undefined,
        isSample: false,
        createdAt: new Date().toISOString(),
      };

      db.feedbacks.unshift(fb);
      addAuditLog({
        actorId: user.id,
        actorName: user.fullName,
        actorRole: 'student',
        action: 'FEEDBACK_SUBMITTED',
        entityType: 'feedback',
        entityId: complaint.trackingId,
        summary: `Rated resolution ${rating}/5 (${resolutionSatisfaction}).`,
        ipAddress: req.ip,
      });

      await persistState();
      res.status(201).json({ feedback: fb });
    }
  );

  app.get('/api/feedback', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = req.user!;
    const items =
      user.role === 'admin'
        ? db.feedbacks
        : user.role === 'student'
          ? db.feedbacks.filter((f) => f.studentUserId === user.id)
          : [];
    const avgRating =
      items.length > 0
        ? Number((items.reduce((acc, f) => acc + f.rating, 0) / items.length).toFixed(2))
        : 0;
    res.json({ items, averageRating: avgRating, total: items.length });
  });

  // =========================================================================
  // NOTIFICATIONS
  // =========================================================================

  app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const items = getDb()
      .notifications.filter((n) => n.userId === req.user!.id)
      .slice(0, 80);
    const unreadCount = items.filter((n) => !n.isRead).length;
    res.json({ items, unreadCount });
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const ntf = getDb().notifications.find(
      (n) => n.id === req.params.id && n.userId === req.user!.id
    );
    if (!ntf) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    ntf.isRead = true;
    await persistState();
    res.json({ notification: ntf });
  });

  app.post('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    getDb()
      .notifications.filter((n) => n.userId === req.user!.id)
      .forEach((n) => {
        n.isRead = true;
      });
    await persistState();
    res.json({ ok: true });
  });

  // =========================================================================
  // ADMIN ANALYTICS & MANAGEMENT
  // =========================================================================

  app.get('/api/analytics', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const complaints = db.complaints;

    const statusCounts: Record<string, number> = {};
    const priorityCounts: Record<string, number> = { Low: 0, Medium: 0, High: 0, Critical: 0 };
    const categoryCounts: Record<string, number> = {};
    const campusCounts: Record<string, { campus: string; total: number; resolved: number; open: number }> = {};
    const trainerCounts: Record<string, { trainer: string; total: number; resolved: number }> = {};

    const monthlyMap = new Map<string, { month: string; submitted: number; resolved: number }>();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, {
        month: `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
        submitted: 0,
        resolved: 0,
      });
    }

    for (const c of complaints) {
      statusCounts[c.status] = (statusCounts[c.status] || 0) + 1;
      priorityCounts[c.priority] = (priorityCounts[c.priority] || 0) + 1;
      categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1;

      if (!campusCounts[c.campusName]) {
        campusCounts[c.campusName] = { campus: c.campusName.replace(' Campus', ''), total: 0, resolved: 0, open: 0 };
      }
      campusCounts[c.campusName].total += 1;
      if (c.status === 'Resolved') campusCounts[c.campusName].resolved += 1;
      else if (c.status !== 'Rejected') campusCounts[c.campusName].open += 1;

      if (c.isTrainerRelated && c.trainerName) {
        if (!trainerCounts[c.trainerName]) {
          trainerCounts[c.trainerName] = { trainer: c.trainerName, total: 0, resolved: 0 };
        }
        trainerCounts[c.trainerName].total += 1;
        if (c.status === 'Resolved') trainerCounts[c.trainerName].resolved += 1;
      }

      const monthKey = c.createdAt.slice(0, 7);
      if (monthlyMap.has(monthKey)) {
        const slot = monthlyMap.get(monthKey)!;
        slot.submitted += 1;
        if (c.status === 'Resolved') slot.resolved += 1;
      }
    }

    const totalResolved = statusCounts['Resolved'] || 0;
    const totalPending =
      (statusCounts['Submitted'] || 0) +
      (statusCounts['Under Review'] || 0) +
      (statusCounts['Assigned'] || 0) +
      (statusCounts['Reopened'] || 0);

    const avgRating =
      db.feedbacks.length > 0
        ? Number((db.feedbacks.reduce((acc, f) => acc + f.rating, 0) / db.feedbacks.length).toFixed(2))
        : 0;

    res.json({
      summary: {
        totalComplaints: complaints.length,
        pendingComplaints: totalPending,
        inProgressComplaints: statusCounts['In Progress'] || 0,
        resolvedComplaints: totalResolved,
        rejectedComplaints: statusCounts['Rejected'] || 0,
        reopenedComplaints: statusCounts['Reopened'] || 0,
        totalStudents: db.users.filter((u) => u.role === 'student').length,
        totalTrainers: db.users.filter((u) => u.role === 'trainer').length,
        totalCampuses: db.campuses.length,
        totalDepartments: db.departments.length,
        averageRating: avgRating,
        feedbackCount: db.feedbacks.length,
      },
      monthlyTrends: Array.from(monthlyMap.values()),
      byCategory: Object.entries(categoryCounts)
        .map(([category, count]) => ({
          category: category.replace(' Complaint', '').replace(' Issue', ''),
          fullCategory: category,
          count,
        }))
        .sort((a, b) => b.count - a.count),
      byCampus: Object.values(campusCounts).sort((a, b) => b.total - a.total),
      byTrainer: Object.values(trainerCounts).sort((a, b) => b.total - a.total),
      byPriority: Object.entries(priorityCounts).map(([priority, count]) => ({ priority, count })),
      byStatus: ALLOWED_STATUSES.map((status) => ({ status, count: statusCounts[status] || 0 })),
      recentActivities: db.auditLogs.slice(0, 10),
    });
  });

  app.get('/api/admin/users', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const roleFilter = asStr(req.query.role, 20);
    let users = getDb().users;
    if (roleFilter === 'student' || roleFilter === 'trainer' || roleFilter === 'admin') {
      users = users.filter((u) => u.role === roleFilter);
    }
    res.json({ items: users.map(sanitizeUser) });
  });

  app.post('/api/admin/trainers', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const fullName = asStr(req.body.fullName, 120);
    const email = asStr(req.body.email, 160).toLowerCase();
    const mobileNumber = asStr(req.body.mobileNumber, 30);
    const trainerCode = asStr(req.body.trainerCode, 50).toUpperCase();
    const departmentId = asStr(req.body.departmentId, 80);
    const campusId = asStr(req.body.campusId, 80);
    const specialization = asStr(req.body.specialization, 180);
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!fullName || !isValidEmail(email) || !trainerCode || !departmentId || !campusId || password.length < 8) {
      res.status(400).json({ error: 'All trainer fields and a password (min 8 chars) are required.' });
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'Email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const passwordHash = await bcrypt.hash(password, 10);
    const trainerUser: UserRecord = {
      id: nextId('usr-tr'),
      fullName,
      email,
      mobileNumber,
      role: 'trainer',
      passwordHash,
      isActive: true,
      isSample: false,
      departmentId,
      campusId,
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(trainerUser);
    db.trainerProfiles.push({
      id: nextId('trp'),
      userId: trainerUser.id,
      trainerCode,
      departmentId,
      campusId,
      specialization: specialization || 'IT Training Faculty',
      coursesAssigned: Array.isArray(req.body.coursesAssigned)
        ? req.body.coursesAssigned.map((v: unknown) => asStr(v, 100)).filter(Boolean)
        : [AVAILABLE_COURSES[0]],
      classTimings: Array.isArray(req.body.classTimings)
        ? req.body.classTimings.map((v: unknown) => asStr(v, 100)).filter(Boolean)
        : [CLASS_TIMINGS[0]],
      isSample: false,
    });

    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'TRAINER_CREATED',
      entityType: 'user',
      entityId: trainerUser.id,
      summary: `Created trainer account ${fullName} (${trainerCode}).`,
      ipAddress: req.ip,
    });

    await persistState();
    res.status(201).json({ user: sanitizeUser(trainerUser) });
  });

  app.post('/api/admin/users/:id/reset-password', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const target = getDb().users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    target.passwordHash = await bcrypt.hash(newPassword, 10);
    target.updatedAt = new Date().toISOString();
    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'USER_PASSWORD_RESET',
      entityType: 'user',
      entityId: target.id,
      summary: `Administrator updated password for ${target.fullName} (${target.role}).`,
      ipAddress: req.ip,
    });
    await persistState();
    res.json({ ok: true, user: sanitizeUser(target) });
  });

  app.patch('/api/admin/users/:id/status', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const target = getDb().users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.id === req.user!.id) {
      res.status(400).json({ error: 'You cannot deactivate your own active admin account.' });
      return;
    }
    target.isActive = Boolean(req.body.isActive);
    target.updatedAt = new Date().toISOString();
    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: target.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'user',
      entityId: target.id,
      summary: `${target.fullName} (${target.role}) set to ${target.isActive ? 'Active' : 'Inactive'}.`,
      ipAddress: req.ip,
    });
    await persistState();
    res.json({ user: sanitizeUser(target) });
  });

  // Admin Password Reset Request Queue
  app.get('/api/admin/password-resets', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
    const items = getDb().passwordResetRequests.map((r) => ({
      id: r.id,
      email: r.email,
      userId: r.userId,
      userName: r.userName,
      userRole: r.userRole,
      note: r.note,
      status: r.status,
      codeExpiresAt: r.codeExpiresAt,
      failedAttempts: r.failedAttempts,
      requestedAt: r.requestedAt,
      resolvedAt: r.resolvedAt,
    }));
    res.json({ items });
  });

  app.post('/api/admin/password-resets/:id/issue-code', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const request = db.passwordResetRequests.find((r) => r.id === req.params.id);
    if (!request) {
      res.status(404).json({ error: 'Password reset request not found.' });
      return;
    }
    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    request.codeHash = crypto.createHash('sha256').update(code).digest('hex');
    request.codeExpiresAt = expiresAt;
    request.status = 'code_issued';
    request.failedAttempts = 0;

    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'PASSWORD_RESET_CODE_ISSUED',
      entityType: 'auth',
      entityId: request.email,
      summary: `Issued 15-minute one-time reset code for ${request.email}.`,
      ipAddress: req.ip,
    });
    await persistState();

    // Return plaintext code once strictly to the authenticated Admin for secure handoff
    res.json({
      id: request.id,
      email: request.email,
      code,
      expiresAt,
    });
  });

  app.delete('/api/admin/password-resets/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const idx = db.passwordResetRequests.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Password reset request not found.' });
      return;
    }
    db.passwordResetRequests.splice(idx, 1);
    await persistState();
    res.json({ ok: true });
  });

  // Campuses CRUD
  app.get('/api/admin/campuses', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ items: getDb().campuses });
  });

  app.post('/api/admin/campuses', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const name = asStr(req.body.name, 140);
    const code = asStr(req.body.code, 30).toUpperCase();
    const city = asStr(req.body.city, 80);
    if (!name || !code || !city) {
      res.status(400).json({ error: 'Campus name, code, and city are required.' });
      return;
    }
    const campus = {
      id: nextId('camp'),
      name,
      code,
      city,
      address: asStr(req.body.address, 240),
      headOfCampus: asStr(req.body.headOfCampus, 120),
      contactEmail: asStr(req.body.contactEmail, 160),
      activeBatches: Math.max(0, Number(req.body.activeBatches || 0)),
      isSample: false,
      createdAt: new Date().toISOString(),
    };
    db.campuses.push(campus);
    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'CAMPUS_CREATED',
      entityType: 'campus',
      entityId: campus.id,
      summary: `Added campus ${campus.name} (${campus.code}).`,
      ipAddress: req.ip,
    });
    await persistState();
    res.status(201).json({ campus });
  });

  app.delete('/api/admin/campuses/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const idx = db.campuses.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Campus not found.' });
      return;
    }
    const [removed] = db.campuses.splice(idx, 1);
    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'CAMPUS_DELETED',
      entityType: 'campus',
      entityId: removed.id,
      summary: `Removed campus ${removed.name}.`,
      ipAddress: req.ip,
    });
    await persistState();
    res.json({ ok: true });
  });

  // Departments CRUD
  app.get('/api/admin/departments', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ items: getDb().departments });
  });

  app.post('/api/admin/departments', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const name = asStr(req.body.name, 140);
    const code = asStr(req.body.code, 30).toUpperCase();
    if (!name || !code) {
      res.status(400).json({ error: 'Department name and code are required.' });
      return;
    }
    const dept = {
      id: nextId('dept'),
      name,
      code,
      description: asStr(req.body.description, 320),
      headName: asStr(req.body.headName, 120),
      email: asStr(req.body.email, 160),
      slaHours: Math.max(1, Number(req.body.slaHours || 48)),
      isSample: false,
      createdAt: new Date().toISOString(),
    };
    db.departments.push(dept);
    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'DEPARTMENT_CREATED',
      entityType: 'department',
      entityId: dept.id,
      summary: `Added department ${dept.name} (${dept.code}).`,
      ipAddress: req.ip,
    });
    await persistState();
    res.status(201).json({ department: dept });
  });

  app.delete('/api/admin/departments/:id', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const idx = db.departments.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Department not found.' });
      return;
    }
    const [removed] = db.departments.splice(idx, 1);
    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'DEPARTMENT_DELETED',
      entityType: 'department',
      entityId: removed.id,
      summary: `Removed department ${removed.name}.`,
      ipAddress: req.ip,
    });
    await persistState();
    res.json({ ok: true });
  });

  // Audit Logs
  app.get('/api/admin/audit-logs', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
    res.json({ items: getDb().auditLogs });
  });

  // Settings & Official Logo Management
  app.get('/api/admin/settings', requireAuth, requireRole('admin'), (_req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const storage = getStorageMode();
    res.json({
      settings: {
        ...db.settings,
        hasLogo: Boolean(db.settings.logoFilename),
        logoUrl: db.settings.logoFilename
          ? `/api/public/logo?v=${encodeURIComponent(db.settings.logoUpdatedAt || '1')}`
          : null,
        storageMode: storage.mode,
        mongoConnected: storage.mongoConnected,
        registeredMobileDevices: getRegisteredTokensCount(),
      },
    });
  });

  app.patch('/api/admin/settings', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const s = db.settings;
    if (typeof req.body.portalTitle === 'string' && req.body.portalTitle.trim()) {
      s.portalTitle = asStr(req.body.portalTitle, 140);
    }
    if (typeof req.body.allowAnonymousComplaints === 'boolean') {
      s.allowAnonymousComplaints = req.body.allowAnonymousComplaints;
    }
    if (typeof req.body.allowStudentRegistration === 'boolean') {
      s.allowStudentRegistration = req.body.allowStudentRegistration;
    }
    if (typeof req.body.defaultSlaHours === 'number' && req.body.defaultSlaHours >= 1) {
      s.defaultSlaHours = Math.min(720, Math.round(req.body.defaultSlaHours));
    }
    if (typeof req.body.emailNotificationsEnabled === 'boolean') {
      s.emailNotificationsEnabled = req.body.emailNotificationsEnabled;
    }
    s.updatedAt = new Date().toISOString();

    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'SETTINGS_UPDATED',
      entityType: 'settings',
      entityId: 'scms-core',
      summary: 'Updated SCMS system configuration settings.',
      ipAddress: req.ip,
    });
    await persistState();
    res.json({ settings: s });
  });

  app.post(
    '/api/admin/settings/logo',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response, next) => {
      logoUpload.single('logo')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: (err as Error).message });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select an official logo image file.' });
        return;
      }
      const db = getDb();
      if (db.settings.logoFilename) {
        const oldPath = path.resolve(LOGO_DIR, path.basename(db.settings.logoFilename));
        if (oldPath.startsWith(LOGO_DIR + path.sep) && fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
      db.settings.logoFilename = file.filename;
      db.settings.logoMimeType = file.mimetype;
      db.settings.logoUpdatedAt = new Date().toISOString();
      db.settings.updatedAt = db.settings.logoUpdatedAt;

      addAuditLog({
        actorId: req.user!.id,
        actorName: req.user!.fullName,
        actorRole: 'admin',
        action: 'OFFICIAL_LOGO_UPDATED',
        entityType: 'settings',
        entityId: 'scms-logo',
        summary: `Uploaded authorized organization logo (${file.originalname}).`,
        ipAddress: req.ip,
      });
      await persistState();
      res.json({
        logoUrl: `/api/public/logo?v=${encodeURIComponent(db.settings.logoUpdatedAt)}`,
      });
    }
  );

  app.delete('/api/admin/settings/logo', requireAuth, requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    if (db.settings.logoFilename) {
      const oldPath = path.resolve(LOGO_DIR, path.basename(db.settings.logoFilename));
      if (oldPath.startsWith(LOGO_DIR + path.sep) && fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    db.settings.logoFilename = undefined;
    db.settings.logoMimeType = undefined;
    db.settings.logoUpdatedAt = undefined;
    db.settings.updatedAt = new Date().toISOString();
    await persistState();
    res.json({ ok: true });
  });

  // Admin Database Backup & Restore
  const backupUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 8 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (file.mimetype === 'application/json' || file.originalname.toLowerCase().endsWith('.json')) {
        cb(null, true);
      } else {
        cb(new Error('Only .json backup files are allowed.'));
      }
    },
  });

  app.get('/api/admin/backup', requireAuth, requireRole('admin'), (req: AuthenticatedRequest, res: Response) => {
    const snapshot = createBackupSnapshot();
    const dateStamp = new Date().toISOString().slice(0, 10);
    addAuditLog({
      actorId: req.user!.id,
      actorName: req.user!.fullName,
      actorRole: 'admin',
      action: 'DATABASE_BACKUP_DOWNLOADED',
      entityType: 'settings',
      entityId: 'scms-backup',
      summary: `Exported database backup (${snapshot.data.complaints.length} complaints, ${snapshot.data.users.length} users).`,
      ipAddress: req.ip,
    });
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="scms-backup-${dateStamp}.json"`);
    res.send(JSON.stringify(snapshot, null, 2));
  });

  app.post(
    '/api/admin/backup/restore',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response, next) => {
      backupUpload.single('backup')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: (err as Error).message });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Please select a valid SCMS backup (.json) file.' });
          return;
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(req.file.buffer.toString('utf-8'));
        } catch {
          res.status(400).json({ error: 'The selected file does not contain valid JSON.' });
          return;
        }
        const counts = await restoreBackupSnapshot(parsed, req.user!.id);
        addAuditLog({
          actorId: req.user!.id,
          actorName: req.user!.fullName,
          actorRole: 'admin',
          action: 'DATABASE_BACKUP_RESTORED',
          entityType: 'settings',
          entityId: 'scms-backup',
          summary: `Restored backup (${counts.complaints} complaints, ${counts.users} users, ${counts.campuses} campuses, ${counts.departments} departments).`,
          ipAddress: req.ip,
        });
        await persistState();
        res.json({ ok: true, counts });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message || 'Could not restore backup.' });
      }
    }
  );

  // 404 for unknown API routes
  app.use('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE / STATIC PRODUCTION BUILD
  // =========================================================================

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SCMS server running on http://localhost:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

createApp().catch((err) => {
  console.error('Failed to boot SCMS server:', err);
  process.exit(1);
});
