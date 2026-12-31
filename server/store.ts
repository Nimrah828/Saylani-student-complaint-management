import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { DatabaseState, AuditLogRecord, NotificationRecord } from './types.ts';
import { createInitialSeedState } from './seedData.ts';
import { StateSnapshotModel } from './models.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'scms-db.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const LOGO_DIR = path.join(DATA_DIR, 'logo');

let state: DatabaseState = createInitialSeedState();
let storageMode: 'mongodb' | 'disk' = 'disk';
let mongoConnected = false;

export function ensureDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(LOGO_DIR, { recursive: true });
}

export async function initDatabase(): Promise<void> {
  ensureDirectories();

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
      mongoConnected = true;
      storageMode = 'mongodb';
      const existing = await StateSnapshotModel.findOne({ key: 'primary' }).lean() as { payload?: DatabaseState } | null;
      if (existing && existing.payload) {
        state = normalizeLoadedState(existing.payload);
      } else {
        state = createInitialSeedState();
        await persistState();
      }
      console.log('Connected to MongoDB via Mongoose.');
    } catch (err) {
      console.warn('MongoDB connection failed; using local persistent disk store:', (err as Error).message);
      mongoConnected = false;
      storageMode = 'disk';
      loadFromDisk();
    }
  } else {
    loadFromDisk();
  }

  // Sync admin password from process.env.ADMIN_INITIAL_PASSWORD when configured
  const envAdminPass = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  if (envAdminPass) {
    const existingAdmin = state.users.find((u) => u.role === 'admin');
    const hash = await bcrypt.hash(envAdminPass, 10);
    if (existingAdmin) {
      existingAdmin.passwordHash = hash;
      existingAdmin.updatedAt = new Date().toISOString();
    } else {
      state.users.unshift({
        id: 'usr-admin-root',
        fullName: 'SCMS Administrator',
        email: 'admin@saylani-scms.local',
        mobileNumber: '0300-0000000',
        role: 'admin',
        passwordHash: hash,
        isActive: true,
        isSample: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    state.adminClaimed = true;
    await persistState();
  }
}

function normalizeLoadedState(loaded: DatabaseState): DatabaseState {
  if (!Array.isArray(loaded.passwordResetRequests)) {
    loaded.passwordResetRequests = [];
  }
  loaded.complaints = loaded.complaints.map((c) => ({
    ...c,
    comments: Array.isArray(c.comments) ? c.comments : [],
  }));
  return loaded;
}

function loadFromDisk(): void {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.complaints)) {
        state = normalizeLoadedState(parsed);
        return;
      }
    }
  } catch (err) {
    console.warn('Could not read existing DB file, re-initializing:', (err as Error).message);
  }
  state = createInitialSeedState();
  saveToDisk();
}

function saveToDisk(): void {
  ensureDirectories();
  const tempPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_FILE);
}

export async function persistState(): Promise<void> {
  state.settings.smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  if (mongoConnected && storageMode === 'mongodb') {
    await StateSnapshotModel.findOneAndUpdate(
      { key: 'primary' },
      { key: 'primary', payload: state, updatedAt: new Date().toISOString() },
      { upsert: true }
    );
  }
  saveToDisk();
}

export function getDb(): DatabaseState {
  return state;
}

export function getStorageMode(): { mode: 'mongodb' | 'disk'; mongoConnected: boolean } {
  return { mode: storageMode, mongoConnected };
}

export function nextId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function nextTrackingId(): string {
  state.sequence += 1;
  const year = new Date().getFullYear();
  return `SCMS-${year}-${String(state.sequence).padStart(4, '0')}`;
}

export function addAuditLog(entry: Omit<AuditLogRecord, 'id' | 'createdAt'>): void {
  state.auditLogs.unshift({
    id: nextId('aud'),
    ...entry,
    createdAt: new Date().toISOString(),
  });
  if (state.auditLogs.length > 500) {
    state.auditLogs.length = 500;
  }
}

export function pushNotification(entry: Omit<NotificationRecord, 'id' | 'createdAt' | 'isRead'>): NotificationRecord {
  const ntf: NotificationRecord = {
    id: nextId('ntf'),
    ...entry,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  state.notifications.unshift(ntf);
  if (state.notifications.length > 1000) {
    state.notifications.length = 1000;
  }
  return ntf;
}

export interface BackupSnapshot {
  format: 'scms-backup-v1';
  exportedAt: string;
  data: Omit<DatabaseState, 'passwordResetRequests'> & {
    passwordResetRequests: Array<Omit<DatabaseState['passwordResetRequests'][number], 'codeHash'>>;
  };
}

export function createBackupSnapshot(): BackupSnapshot {
  return {
    format: 'scms-backup-v1',
    exportedAt: new Date().toISOString(),
    data: {
      version: state.version,
      sequence: state.sequence,
      adminClaimed: state.adminClaimed,
      settings: { ...state.settings },
      campuses: state.campuses.map((c) => ({ ...c })),
      departments: state.departments.map((d) => ({ ...d })),
      users: state.users.map((u) => ({ ...u })),
      studentProfiles: state.studentProfiles.map((p) => ({ ...p })),
      trainerProfiles: state.trainerProfiles.map((p) => ({ ...p })),
      complaints: state.complaints.map((c) => ({
        ...c,
        comments: Array.isArray(c.comments) ? c.comments.map((cm) => ({ ...cm })) : [],
        statusHistory: Array.isArray(c.statusHistory) ? c.statusHistory.map((h) => ({ ...h })) : [],
        investigationNotes: Array.isArray(c.investigationNotes) ? c.investigationNotes.map((n) => ({ ...n })) : [],
        attachments: Array.isArray(c.attachments) ? c.attachments.map((a) => ({ ...a })) : [],
      })),
      feedbacks: state.feedbacks.map((f) => ({ ...f })),
      notifications: state.notifications.map((n) => ({ ...n })),
      auditLogs: state.auditLogs.map((a) => ({ ...a })),
      passwordResetRequests: state.passwordResetRequests.map(({ codeHash: _ignored, ...rest }) => ({ ...rest })),
    },
  };
}

export async function restoreBackupSnapshot(
  raw: unknown,
  currentAdminId: string
): Promise<{ complaints: number; users: number; campuses: number; departments: number }> {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  const envelope = raw as Partial<BackupSnapshot>;
  if (envelope.format !== 'scms-backup-v1' || !envelope.data || typeof envelope.data !== 'object') {
    throw new Error('Unsupported backup format. Please upload a valid SCMS backup JSON file.');
  }
  const d = envelope.data;
  if (
    !Array.isArray(d.users) ||
    !Array.isArray(d.complaints) ||
    !Array.isArray(d.campuses) ||
    !Array.isArray(d.departments)
  ) {
    throw new Error('Backup file is missing required collections (users, complaints, campuses, departments).');
  }

  for (const c of d.complaints) {
    if (!c || typeof c.id !== 'string' || typeof c.trackingId !== 'string' || typeof c.title !== 'string') {
      throw new Error('Backup file contains an invalid complaint record.');
    }
  }
  for (const u of d.users) {
    if (!u || typeof u.id !== 'string' || typeof u.email !== 'string' || typeof u.role !== 'string') {
      throw new Error('Backup file contains an invalid user record.');
    }
  }

  const currentAdmin = state.users.find((u) => u.id === currentAdminId && u.role === 'admin');
  const nextUsers = [...d.users];
  if (currentAdmin && !nextUsers.some((u) => u.id === currentAdmin.id || u.email.toLowerCase() === currentAdmin.email.toLowerCase())) {
    nextUsers.unshift(currentAdmin);
  }

  // Ensure future tracking IDs never collide with restored records
  let maxSeq = Number(d.sequence) || 0;
  for (const c of d.complaints) {
    const match = /-(\d+)$/.exec(c.trackingId);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }

  const normalizedComplaints = d.complaints.map((c) => ({
    ...c,
    comments: Array.isArray(c.comments) ? c.comments : [],
    statusHistory: Array.isArray(c.statusHistory) ? c.statusHistory : [],
    investigationNotes: Array.isArray(c.investigationNotes) ? c.investigationNotes : [],
    attachments: Array.isArray(c.attachments) ? c.attachments : [],
  }));

  state = {
    version: typeof d.version === 'number' ? d.version : state.version,
    sequence: maxSeq,
    adminClaimed: nextUsers.some((u) => u.role === 'admin' && Boolean(u.passwordHash)),
    settings: d.settings && typeof d.settings === 'object' ? { ...state.settings, ...d.settings } : state.settings,
    campuses: d.campuses,
    departments: d.departments,
    users: nextUsers,
    studentProfiles: Array.isArray(d.studentProfiles) ? d.studentProfiles : state.studentProfiles,
    trainerProfiles: Array.isArray(d.trainerProfiles) ? d.trainerProfiles : state.trainerProfiles,
    complaints: normalizedComplaints,
    feedbacks: Array.isArray(d.feedbacks) ? d.feedbacks : [],
    notifications: Array.isArray(d.notifications) ? d.notifications : [],
    auditLogs: Array.isArray(d.auditLogs) ? d.auditLogs : [],
    passwordResetRequests: Array.isArray(d.passwordResetRequests)
      ? d.passwordResetRequests.map((r) => ({ ...r, codeHash: undefined }))
      : [],
  };

  await persistState();

  return {
    complaints: state.complaints.length,
    users: state.users.length,
    campuses: state.campuses.length,
    departments: state.departments.length,
  };
}
