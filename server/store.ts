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
        state = existing.payload;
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

function loadFromDisk(): void {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.complaints)) {
        state = parsed;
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
