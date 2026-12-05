import {
  buildSeedAssessments,
  DEFAULT_WEIGHT_HASIL,
  FORMULA_NOTE,
  SEED_ANNOUNCEMENTS,
  SEED_AREAS,
  SEED_INDICATORS,
  SEED_MILESTONES,
  SEED_QUARTERS,
  SEED_REMINDERS,
  SEED_USERS,
  SEED_WBBM_REQUIREMENTS,
} from './seedData';
import type {
  AnnouncementRecord,
  AnnouncementScope,
  AreaCode,
  AreaDefinition,
  AreaSummaryMetric,
  CompletenessStatus,
  DashboardPayload,
  IndicatorStatus,
  IndicatorWithAssessment,
  LoginOption,
  LoginTargetCode,
  MilestoneRecord,
  PinAccountSummary,
  QuarterCode,
  QuarterFilter,
  QuarterlyReportDetail,
  QuarterlyReportRow,
  QuarterRecord,
  QuarterStatus,
  ReminderRecord,
  SessionUser,
  SettingsPayload,
  UserDirectoryEntry,
  UserRole,
  ValidationStatus,
  WbbmRequirement,
  WbbmReqStatus,
} from '../types/mozaig';

const STORAGE_KEY = 'mozaig_bdk_dps_store_v1';
const SCHEMA_VERSION = 1;
const VALID_AREA_CODES: AreaCode[] = [
  'AREA_1',
  'AREA_2',
  'AREA_3',
  'AREA_4',
  'AREA_5',
  'AREA_6',
];
const VALID_LOGIN_TARGETS: LoginTargetCode[] = [...VALID_AREA_CODES, 'ADMIN'];
const VALID_QUARTER_CODES: QuarterCode[] = ['TW1', 'TW2', 'TW3', 'TW4'];
const VALID_INDICATOR_STATUSES: IndicatorStatus[] = [
  'ya',
  'proses',
  'belum',
  'tidak_berlaku',
];
const VALID_VALIDATION_STATUSES: ValidationStatus[] = [
  'menunggu',
  'tervalidasi',
  'revisi',
];
const VALID_QUARTER_STATUSES: QuarterStatus[] = [
  'belum_mulai',
  'berjalan',
  'selesai',
];
const VALID_WBBM_STATUSES: WbbmReqStatus[] = [
  'terpenuhi',
  'proses',
  'perhatian',
];
const VALID_ANNOUNCEMENT_SCOPES: AnnouncementScope[] = [
  'GLOBAL',
  ...VALID_AREA_CODES,
];
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const ANNOUNCEMENT_SCOPE_LABELS: Record<AnnouncementScope, string> = {
  GLOBAL: 'Umum (Ketua Tim ZI)',
  AREA_1: 'Area I · Manajemen Perubahan',
  AREA_2: 'Area II · Penataan Tatalaksana',
  AREA_3: 'Area III · SDM Aparatur',
  AREA_4: 'Area IV · Akuntabilitas Kinerja',
  AREA_5: 'Area V · Penguatan Pengawasan',
  AREA_6: 'Area VI · Pelayanan Publik',
};

const ANNOUNCEMENT_DEFAULT_TAGS: Record<AnnouncementScope, string> = {
  GLOBAL: 'Info Resmi',
  AREA_1: 'Area I',
  AREA_2: 'Area II',
  AREA_3: 'Area III',
  AREA_4: 'Area IV',
  AREA_5: 'Area V',
  AREA_6: 'Area VI',
};

export class StoreError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface StoredArea {
  code: AreaCode;
  roman: string;
  name: string;
  shortName: string;
  description: string;
  weightPengungkit: number;
  weightReform: number;
  sortOrder: number;
}

interface StoredPinAccount {
  code: LoginTargetCode;
  roman: string;
  label: string;
  pinHash: string;
  pinSalt: string;
  isDefaultPin: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

interface StoredUser {
  id: number;
  fullName: string;
  role: UserRole;
  areaCode: LoginTargetCode;
  email: string | null;
  nip: string | null;
  authProvider: 'pin' | 'email';
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface StoredQuarter {
  code: QuarterCode;
  label: string;
  period: string;
  year: number;
  targetPct: number;
  deadlineDate: string;
  status: QuarterStatus;
  manualHasilBersih: number;
  manualHasilLayanan: number;
}

interface StoredAssessment {
  id: number;
  indicatorId: string;
  quarterCode: QuarterCode;
  status: IndicatorStatus;
  score: number;
  reformScore: number;
  evidenceNote: string;
  followUpNote: string;
  validationStatus: ValidationStatus;
  validatorNote: string;
  validatedBy: string | null;
  validatedAt: string | null;
  updatedBy: string;
  updatedByUserId: number | null;
  updatedAt: string;
}

interface StoredMilestone {
  id: number;
  stageOrder: number;
  title: string;
  description: string;
  quarterCode: QuarterCode;
  scheduleDate: string;
  pic: string;
  status: QuarterStatus;
  updatedAt: string | null;
}

interface StoredReminder {
  id: number;
  quarterCode: QuarterCode;
  targetArea: string;
  remindDate: string;
  messageText: string;
  createdBy: string;
  createdAt: string;
}

interface StoredAnnouncement {
  id: number;
  scopeCode: AnnouncementScope;
  tag: string;
  text: string;
  isUrgent: boolean;
  isActive: boolean;
  updatedBy: string;
  updatedAt: string;
}

interface StoredSettings {
  weightHasil: number;
  hasilMode: 'auto' | 'manual';
  year: number;
}

interface MozaigDatabase {
  version: number;
  nextIds: {
    user: number;
    assessment: number;
    milestone: number;
    reminder: number;
    announcement: number;
  };
  areas: StoredArea[];
  areaPins: StoredPinAccount[];
  users: StoredUser[];
  quarters: StoredQuarter[];
  assessments: StoredAssessment[];
  milestones: StoredMilestone[];
  reminders: StoredReminder[];
  wbbmRequirements: WbbmRequirement[];
  announcements: StoredAnnouncement[];
  settings: StoredSettings;
}

// Compact pure-JS SHA-256 for synchronous salted PIN hashing across all browser contexts
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Hex(message: string): string {
  const utf8 = new TextEncoder().encode(message);
  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(utf8);
  padded[utf8.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function derivePinHash(pin: string, salt: string): string {
  let digest = `mozaig-v1:${salt}:${pin}`;
  for (let i = 0; i < 64; i++) {
    digest = sha256Hex(`${digest}:${salt}:${i}`);
  }
  return digest;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function hashPin(pin: string): { hash: string; salt: string } {
  const salt = randomHex(16);
  return { hash: derivePinHash(pin, salt), salt };
}

function getInitialTrialPin(index: number, isAdmin: boolean): string {
  const digit = isAdmin ? '9' : String(index);
  return digit.repeat(4);
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round1(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

export function scoreToGrade(score: number): 'A' | 'B' | 'C' | 'D' {
  if (score >= 88) return 'A';
  if (score >= 63) return 'B';
  if (score >= 38) return 'C';
  return 'D';
}

function createInitialDatabase(): MozaigDatabase {
  const now = new Date().toISOString();

  const areaPins: StoredPinAccount[] = SEED_AREAS.map((a, idx) => {
    const trial = getInitialTrialPin(idx + 1, false);
    const { hash, salt } = hashPin(trial);
    return {
      code: a.code,
      roman: a.roman,
      label: `Area ${a.roman} - ${a.name}`,
      pinHash: hash,
      pinSalt: salt,
      isDefaultPin: true,
      updatedAt: now,
      updatedBy: 'Sistem Awal',
    };
  });
  const adminHashed = hashPin(getInitialTrialPin(9, true));
  areaPins.push({
    code: 'ADMIN',
    roman: 'ZI',
    label: 'Ketua Tim ZI / Admin',
    pinHash: adminHashed.hash,
    pinSalt: adminHashed.salt,
    isDefaultPin: true,
    updatedAt: now,
    updatedBy: 'Sistem Awal',
  });

  const users: StoredUser[] = SEED_USERS.map((u, idx) => ({
    id: idx + 1,
    fullName: u.fullName,
    role: u.role,
    areaCode: u.areaCode,
    email: null,
    nip: null,
    authProvider: 'pin',
    isActive: true,
    lastLoginAt: u.lastLoginAt,
    createdAt: now,
  }));

  const assessments: StoredAssessment[] = buildSeedAssessments().map((a, idx) => ({
    id: idx + 1,
    indicatorId: a.indicatorId,
    quarterCode: a.quarterCode,
    status: a.status,
    score: a.score,
    reformScore: a.reformScore,
    evidenceNote: a.evidenceNote,
    followUpNote: a.followUpNote,
    validationStatus: a.validationStatus,
    validatorNote: a.validatorNote,
    validatedBy: a.validatedBy,
    validatedAt: a.validatedBy ? a.updatedAt : null,
    updatedBy: a.updatedBy,
    updatedByUserId: null,
    updatedAt: a.updatedAt,
  }));

  const milestones: StoredMilestone[] = SEED_MILESTONES.map((m, idx) => ({
    id: idx + 1,
    stageOrder: m.stageOrder,
    title: m.title,
    description: m.description,
    quarterCode: m.quarterCode,
    scheduleDate: m.scheduleDate,
    pic: m.pic,
    status: m.status,
    updatedAt: now,
  }));

  const reminders: StoredReminder[] = SEED_REMINDERS.map((r, idx) => ({
    id: idx + 1,
    quarterCode: r.quarterCode,
    targetArea: r.targetArea,
    remindDate: r.remindDate,
    messageText: r.messageText,
    createdBy: r.createdBy,
    createdAt: r.createdAt,
  }));

  const announcements: StoredAnnouncement[] = SEED_ANNOUNCEMENTS.map((a, idx) => ({
    id: idx + 1,
    scopeCode: a.scopeCode,
    tag: a.tag,
    text: a.text,
    isUrgent: a.isUrgent,
    isActive: true,
    updatedBy: a.updatedBy,
    updatedAt: now,
  }));

  return {
    version: SCHEMA_VERSION,
    nextIds: {
      user: users.length + 1,
      assessment: assessments.length + 1,
      milestone: milestones.length + 1,
      reminder: reminders.length + 1,
      announcement: announcements.length + 1,
    },
    areas: SEED_AREAS.map((a) => ({ ...a })),
    areaPins,
    users,
    quarters: SEED_QUARTERS.map((q) => ({ ...q })),
    assessments,
    milestones,
    reminders,
    wbbmRequirements: SEED_WBBM_REQUIREMENTS.map((w) => ({ ...w, updatedAt: now })),
    announcements,
    settings: {
      weightHasil: DEFAULT_WEIGHT_HASIL,
      hasilMode: 'auto',
      year: 2026,
    },
  };
}

let cachedRaw: string | null = null;
let cachedDb: MozaigDatabase | null = null;

function safeGetStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Restricted storage environment
  }
  return null;
}

function isValidDatabaseShape(candidate: unknown): candidate is MozaigDatabase {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<MozaigDatabase>;
  return (
    obj.version === SCHEMA_VERSION &&
    Array.isArray(obj.areas) &&
    obj.areas.length === 6 &&
    Array.isArray(obj.areaPins) &&
    obj.areaPins.length === 7 &&
    Array.isArray(obj.quarters) &&
    obj.quarters.length === 4 &&
    Array.isArray(obj.assessments) &&
    Array.isArray(obj.milestones) &&
    Array.isArray(obj.reminders) &&
    Array.isArray(obj.wbbmRequirements) &&
    Array.isArray(obj.announcements) &&
    Array.isArray(obj.users) &&
    Boolean(obj.settings) &&
    Boolean(obj.nextIds)
  );
}

function loadDb(): MozaigDatabase {
  const storage = safeGetStorage();
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        if (raw === cachedRaw && cachedDb) {
          return cachedDb;
        }
        const parsed: unknown = JSON.parse(raw);
        if (isValidDatabaseShape(parsed)) {
          cachedRaw = raw;
          cachedDb = parsed;
          return parsed;
        }
      }
    } catch {
      // Corrupted JSON falls back to clean seeded database
    }
  } else if (cachedDb) {
    return cachedDb;
  }

  const fresh = createInitialDatabase();
  saveDb(fresh);
  return fresh;
}

function saveDb(db: MozaigDatabase): void {
  cachedDb = db;
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    const serialized = JSON.stringify(db);
    storage.setItem(STORAGE_KEY, serialized);
    cachedRaw = serialized;
  } catch {
    // Keep changes in memory if browser storage quota is exceeded
  }
}

// Indicator lookup map (canonical 36 WBBM indicators)
const INDICATOR_BY_ID = new Map(SEED_INDICATORS.map((ind) => [ind.id, ind]));
const INDICATOR_COUNT_BY_AREA = new Map<AreaCode, number>();
for (const ind of SEED_INDICATORS) {
  INDICATOR_COUNT_BY_AREA.set(
    ind.areaCode,
    (INDICATOR_COUNT_BY_AREA.get(ind.areaCode) ?? 0) + 1
  );
}

// In-memory sessions (never persisted to localStorage)
interface ActiveSession {
  userId: number;
  role: UserRole;
  areaCode: LoginTargetCode;
  expiresAt: number;
}
const activeSessions = new Map<string, ActiveSession>();

// Lightweight client-side login throttle (15 failed attempts per 10 minutes per area)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 15;

function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getAreaLabel(db: MozaigDatabase, code: LoginTargetCode): {
  roman: string;
  name: string;
  fullLabel: string;
  headerIdentity: string;
} {
  if (code === 'ADMIN') {
    return {
      roman: 'ZI',
      name: 'Ketua Tim ZI / Admin',
      fullLabel: 'Ketua Tim ZI / Admin',
      headerIdentity: 'Anda masuk sebagai Ketua Tim ZI / Admin',
    };
  }
  const area = db.areas.find((a) => a.code === code);
  if (!area) {
    throw new StoreError('Area tidak ditemukan.', 404);
  }
  return {
    roman: area.roman,
    name: area.name,
    fullLabel: `Area ${area.roman} - ${area.name}`,
    headerIdentity: `Anda masuk sebagai Koordinator Area ${area.roman}`,
  };
}

export function requireSessionUser(token: string | null): SessionUser {
  if (!token) {
    throw new StoreError('Sesi login diperlukan. Silakan masuk terlebih dahulu.', 401);
  }
  const session = activeSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    activeSessions.delete(token);
    throw new StoreError('Sesi telah berakhir. Silakan masuk kembali.', 401);
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === session.userId && u.isActive);
  if (!user) {
    activeSessions.delete(token);
    throw new StoreError('Sesi telah berakhir. Silakan masuk kembali.', 401);
  }
  const label = getAreaLabel(db, user.areaCode);
  return {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    areaCode: user.areaCode,
    areaRoman: label.roman,
    areaName: label.name,
    headerIdentity: label.headerIdentity,
    email: user.email,
    nip: user.nip,
    authProvider: user.authProvider,
  };
}

function requireAdminUser(user: SessionUser): void {
  if (user.role !== 'ketua_tim') {
    throw new StoreError('Akses khusus Ketua Tim ZI / Admin.', 403);
  }
}

function getAreasFromDb(db: MozaigDatabase): AreaDefinition[] {
  return [...db.areas]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((r) => ({
      code: r.code,
      roman: r.roman,
      name: r.name,
      shortName: r.shortName,
      description: r.description,
      indicatorCount: INDICATOR_COUNT_BY_AREA.get(r.code) ?? 0,
      weightPengungkit: r.weightPengungkit,
      weightReform: r.weightReform,
      sortOrder: r.sortOrder,
    }));
}

function getActiveQuarterCode(db: MozaigDatabase): QuarterCode {
  const running = [...db.quarters]
    .filter((q) => q.status === 'berjalan')
    .sort((a, b) => b.code.localeCompare(a.code))[0];
  return running ? running.code : 'TW4';
}

function computeQuarterMetrics(
  db: MozaigDatabase,
  quarterCodes: QuarterCode[],
  caller: SessionUser
): {
  areas: AreaSummaryMetric[];
  totals: DashboardPayload['totals'];
  weightPengungkitTotal: number;
  weightReformTotal: number;
  weightHasilTotal: number;
  hasilMode: 'auto' | 'manual';
} {
  const areas = getAreasFromDb(db);
  const weightHasilTotal = Number(db.settings.weightHasil) || DEFAULT_WEIGHT_HASIL;
  const hasilMode: 'auto' | 'manual' = db.settings.hasilMode === 'manual' ? 'manual' : 'auto';
  const quarterSet = new Set<QuarterCode>(quarterCodes);

  const rawRows = db.assessments
    .filter((a) => quarterSet.has(a.quarterCode))
    .map((a) => ({
      ...a,
      areaCode: INDICATOR_BY_ID.get(a.indicatorId)?.areaCode,
    }))
    .filter((a): a is StoredAssessment & { areaCode: AreaCode } => Boolean(a.areaCode));

  const qCount = quarterCodes.length;
  const totalBaseIndicators = areas.reduce((s, a) => s + a.indicatorCount, 0);
  const weightPengungkitTotal = round2(areas.reduce((s, a) => s + a.weightPengungkit, 0));
  const weightReformTotal = round2(areas.reduce((s, a) => s + a.weightReform, 0));

  const distinctRespondentsAll = new Set<string>();
  let totalFilledSlots = 0;
  let totalValidated = 0;
  let totalRevisi = 0;
  let totalMenunggu = 0;
  let sudahLengkapAreas = 0;
  let belumLengkapAreas = 0;
  let belumAdaAreas = 0;
  let sudahLengkapInd = 0;
  let belumLengkapInd = 0;
  let belumAdaInd = 0;

  const areaMetrics: AreaSummaryMetric[] = areas.map((area) => {
    const areaRows = rawRows.filter((r) => r.areaCode === area.code);
    const totalSlotsForArea = area.indicatorCount * qCount;
    const respondents = new Set<string>();

    let yaCount = 0;
    let prosesCount = 0;
    let belumCount = 0;
    let tbCount = 0;
    let validatedCount = 0;
    let revisiCount = 0;
    let menungguCount = 0;
    let sumScore = 0;
    let sumReform = 0;
    let lastUpdatedAt: string | null = null;

    for (const r of areaRows) {
      const normUser = r.updatedBy.trim().toLowerCase();
      respondents.add(normUser);
      distinctRespondentsAll.add(`${r.areaCode}:${normUser}`);

      if (r.status === 'ya') yaCount++;
      else if (r.status === 'proses') prosesCount++;
      else if (r.status === 'belum') belumCount++;
      else if (r.status === 'tidak_berlaku') tbCount++;

      if (r.validationStatus === 'tervalidasi') validatedCount++;
      else if (r.validationStatus === 'revisi') revisiCount++;
      else menungguCount++;

      if (r.status !== 'tidak_berlaku') {
        sumScore += r.score;
        sumReform += r.reformScore;
      }

      if (!lastUpdatedAt || r.updatedAt > lastUpdatedAt) {
        lastUpdatedAt = r.updatedAt;
      }
    }

    const filledCount = areaRows.length;
    totalFilledSlots += filledCount;
    totalValidated += validatedCount;
    totalRevisi += revisiCount;
    totalMenunggu += menungguCount;

    sudahLengkapInd += yaCount + tbCount;
    belumLengkapInd += prosesCount + belumCount;
    belumAdaInd += Math.max(0, totalSlotsForArea - filledCount);

    const applicableCount = Math.max(0, totalSlotsForArea - tbCount);
    const completenessPct =
      totalSlotsForArea > 0 ? round1((filledCount / totalSlotsForArea) * 100) : 0;

    // LKE % Pemenuhan & % Reform computed against all applicable indicator slots so unfilled slots = 0
    const pemenuhanPct = applicableCount > 0 ? round1(sumScore / applicableCount) : 0;
    const reformPct = applicableCount > 0 ? round1(sumReform / applicableCount) : 0;

    const scorePengungkit = round2((pemenuhanPct / 100) * area.weightPengungkit);
    const scoreReform = round2((reformPct / 100) * area.weightReform);
    const scoreTotalArea = round2(scorePengungkit + scoreReform);
    const maxTotalArea = round2(area.weightPengungkit + area.weightReform);

    let completenessStatus: CompletenessStatus;
    let completenessLabel: string;
    if (filledCount === 0) {
      completenessStatus = 'belum_ada';
      completenessLabel = 'Belum Mengisi - Segera Tindak Lanjut';
      belumAdaAreas++;
    } else if (filledCount < totalSlotsForArea) {
      completenessStatus = 'belum_lengkap';
      completenessLabel = 'Belum Lengkap';
      belumLengkapAreas++;
    } else {
      completenessStatus = 'sudah_lengkap';
      completenessLabel = 'Sudah Lengkap';
      sudahLengkapAreas++;
    }

    return {
      code: area.code,
      roman: area.roman,
      name: area.name,
      shortName: area.shortName,
      totalIndicators: totalSlotsForArea,
      filledCount,
      applicableCount,
      respondentCount: respondents.size,
      yaCount,
      prosesCount,
      belumCount,
      tidakBerlakuCount: tbCount,
      validatedCount,
      revisiCount,
      menungguCount,
      completenessPct,
      completenessStatus,
      completenessLabel,
      pemenuhanPct,
      reformPct,
      weightPengungkit: area.weightPengungkit,
      weightReform: area.weightReform,
      scorePengungkit,
      scoreReform,
      scoreTotalArea,
      maxTotalArea,
      canViewDetail: caller.role === 'ketua_tim' || caller.areaCode === area.code,
      lastUpdatedAt,
    };
  });

  const nilaiPengungkit = round2(areaMetrics.reduce((s, a) => s + a.scorePengungkit, 0));
  const nilaiReform = round2(areaMetrics.reduce((s, a) => s + a.scoreReform, 0));

  let nilaiHasil = 0;
  if (hasilMode === 'manual') {
    const qRows = db.quarters.filter((q) => quarterSet.has(q.code));
    if (qRows.length > 0) {
      const avgBersih = qRows.reduce((s, r) => s + r.manualHasilBersih, 0) / qRows.length;
      const avgLayanan = qRows.reduce((s, r) => s + r.manualHasilLayanan, 0) / qRows.length;
      nilaiHasil = round2(((avgBersih * 0.5 + avgLayanan * 0.5) / 100) * weightHasilTotal);
    }
  } else {
    const outcomeAreas = areaMetrics.filter((a) =>
      a.code === 'AREA_4' || a.code === 'AREA_5' || a.code === 'AREA_6'
    );
    const maxOutcome = outcomeAreas.reduce((s, a) => s + a.maxTotalArea, 0);
    const actualOutcome = outcomeAreas.reduce((s, a) => s + a.scoreTotalArea, 0);
    nilaiHasil = maxOutcome > 0 ? round2((actualOutcome / maxOutcome) * weightHasilTotal) : 0;
  }

  const nilaiTotal = round2(nilaiPengungkit + nilaiReform + nilaiHasil);

  const avgPemenuhanPct =
    weightPengungkitTotal > 0 ? round1((nilaiPengungkit / weightPengungkitTotal) * 100) : 0;
  const avgReformPct =
    weightReformTotal > 0 ? round1((nilaiReform / weightReformTotal) * 100) : 0;

  return {
    areas: areaMetrics,
    weightPengungkitTotal,
    weightReformTotal,
    weightHasilTotal,
    hasilMode,
    totals: {
      totalIndicators: totalBaseIndicators,
      totalSlots: totalBaseIndicators * qCount,
      filledIndicators: totalFilledSlots,
      sudahLengkapCount: sudahLengkapInd,
      belumLengkapCount: belumLengkapInd,
      belumAdaCount: belumAdaInd,
      sudahLengkapAreas,
      belumLengkapAreas,
      belumAdaAreas,
      totalRespondents: distinctRespondentsAll.size,
      avgPemenuhanPct,
      avgReformPct,
      nilaiPengungkit,
      nilaiReform,
      nilaiHasil,
      nilaiTotal,
      validatedCount: totalValidated,
      revisiCount: totalRevisi,
      menungguCount: totalMenunggu,
    },
  };
}

function buildQuartersWithProgress(db: MozaigDatabase, caller: SessionUser): QuarterRecord[] {
  return [...db.quarters]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((q) => {
      const metric = computeQuarterMetrics(db, [q.code], caller);
      const filledAreas = metric.areas.filter((a) => a.filledCount > 0).length;
      const unfilledAreas = metric.areas
        .filter((a) => a.filledCount === 0)
        .map((a) => ({ code: a.code, roman: a.roman, name: a.name }));

      return {
        code: q.code,
        label: q.label,
        period: q.period,
        year: q.year,
        targetPct: q.targetPct,
        deadlineDate: q.deadlineDate,
        status: q.status,
        manualHasilBersih: q.manualHasilBersih,
        manualHasilLayanan: q.manualHasilLayanan,
        filledIndicators: metric.totals.filledIndicators,
        totalIndicators: metric.totals.totalIndicators,
        filledAreas,
        unfilledAreas,
        respondentCount: metric.totals.totalRespondents,
      };
    });
}

function buildSettingsPayload(db: MozaigDatabase): SettingsPayload {
  const orderedPins = [...db.areaPins].sort((a, b) => {
    const orderA = a.code === 'ADMIN' ? 99 : Number(a.code.slice(5));
    const orderB = b.code === 'ADMIN' ? 99 : Number(b.code.slice(5));
    return orderA - orderB;
  });

  const pins: PinAccountSummary[] = orderedPins.map((p) => ({
    code: p.code,
    roman: p.roman,
    label: p.label,
    isDefaultPin: p.isDefaultPin,
    isEnvOverridden: false,
    updatedAt: p.updatedAt,
    updatedBy: p.updatedBy,
    recentUsers: db.users.filter((u) => u.areaCode === p.code).length,
  }));

  const users: UserDirectoryEntry[] = [...db.users]
    .sort((a, b) => {
      const cmp = (b.lastLoginAt ?? '').localeCompare(a.lastLoginAt ?? '');
      return cmp !== 0 ? cmp : b.id - a.id;
    })
    .slice(0, 100)
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      role: u.role,
      areaCode: u.areaCode,
      email: u.email,
      nip: u.nip,
      authProvider: u.authProvider,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
    }));

  const quarters = [...db.quarters]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((q) => ({
      code: q.code,
      label: q.label,
      manualHasilBersih: q.manualHasilBersih,
      manualHasilLayanan: q.manualHasilLayanan,
    }));

  return {
    pins,
    areas: getAreasFromDb(db),
    weightHasil: Number(db.settings.weightHasil) || DEFAULT_WEIGHT_HASIL,
    hasilMode: db.settings.hasilMode === 'manual' ? 'manual' : 'auto',
    quarters,
    users,
    formulaNote: FORMULA_NOTE,
  };
}

function mapAnnouncement(
  row: StoredAnnouncement,
  caller: SessionUser | null
): AnnouncementRecord {
  const canEdit = caller
    ? caller.role === 'ketua_tim' || row.scopeCode === caller.areaCode
    : false;
  return {
    id: row.id,
    scopeCode: row.scopeCode,
    scopeLabel: ANNOUNCEMENT_SCOPE_LABELS[row.scopeCode] ?? row.scopeCode,
    tag: row.tag,
    text: row.text,
    isUrgent: row.isUrgent,
    isActive: row.isActive,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
    canEdit,
  };
}

function validateAssessmentInput(input: {
  indicatorId: string;
  quarterCode: QuarterCode;
  status: IndicatorStatus;
  score: number;
  reformScore: number;
  evidenceNote: string;
  followUpNote: string;
}): AreaCode {
  if (!/^A[1-6]-\d{2}$/.test(input.indicatorId)) {
    throw new StoreError('Kode indikator tidak valid.', 400);
  }
  if (!VALID_QUARTER_CODES.includes(input.quarterCode)) {
    throw new StoreError('Triwulan tidak valid.', 400);
  }
  if (!VALID_INDICATOR_STATUSES.includes(input.status)) {
    throw new StoreError('Status indikator tidak valid.', 400);
  }
  if (!Number.isFinite(input.score) || input.score < 0 || input.score > 100) {
    throw new StoreError('Nilai pemenuhan harus antara 0 hingga 100.', 400);
  }
  if (!Number.isFinite(input.reformScore) || input.reformScore < 0 || input.reformScore > 100) {
    throw new StoreError('Nilai reform harus antara 0 hingga 100.', 400);
  }
  if (input.evidenceNote.length > 2000 || input.followUpNote.length > 2000) {
    throw new StoreError('Catatan maksimal 2000 karakter.', 400);
  }
  const indicator = INDICATOR_BY_ID.get(input.indicatorId);
  if (!indicator) {
    throw new StoreError(`Indikator ${input.indicatorId} tidak ditemukan.`, 404);
  }
  return indicator.areaCode;
}

function upsertAssessmentInDb(
  db: MozaigDatabase,
  input: {
    indicatorId: string;
    quarterCode: QuarterCode;
    status: IndicatorStatus;
    score: number;
    reformScore: number;
    evidenceNote: string;
    followUpNote: string;
  },
  caller: SessionUser
): { id: number; updatedAt: string; validationStatus: ValidationStatus } {
  const now = new Date().toISOString();
  const normalizedScore = input.status === 'tidak_berlaku' ? 0 : round1(input.score);
  const normalizedReform = input.status === 'tidak_berlaku' ? 0 : round1(input.reformScore);

  const existing = db.assessments.find(
    (a) => a.indicatorId === input.indicatorId && a.quarterCode === input.quarterCode
  );

  if (existing) {
    const nextValidation: ValidationStatus =
      caller.role === 'koordinator' && existing.validationStatus === 'revisi'
        ? 'menunggu'
        : existing.validationStatus;

    existing.status = input.status;
    existing.score = normalizedScore;
    existing.reformScore = normalizedReform;
    existing.evidenceNote = input.evidenceNote.trim();
    existing.followUpNote = input.followUpNote.trim();
    existing.validationStatus = nextValidation;
    existing.updatedBy = caller.fullName;
    existing.updatedByUserId = caller.id;
    existing.updatedAt = now;

    return { id: existing.id, updatedAt: now, validationStatus: nextValidation };
  }

  const newId = db.nextIds.assessment++;
  db.assessments.push({
    id: newId,
    indicatorId: input.indicatorId,
    quarterCode: input.quarterCode,
    status: input.status,
    score: normalizedScore,
    reformScore: normalizedReform,
    evidenceNote: input.evidenceNote.trim(),
    followUpNote: input.followUpNote.trim(),
    validationStatus: 'menunggu',
    validatorNote: '',
    validatedBy: null,
    validatedAt: null,
    updatedBy: caller.fullName,
    updatedByUserId: caller.id,
    updatedAt: now,
  });

  return { id: newId, updatedAt: now, validationStatus: 'menunggu' };
}

function buildAreaAssessments(
  db: MozaigDatabase,
  areaCode: AreaCode,
  quarterCode: QuarterCode,
  caller: SessionUser
): {
  area: AreaDefinition;
  summary: AreaSummaryMetric;
  quarterCode: QuarterCode;
  overallTotals: DashboardPayload['totals'];
  indicators: IndicatorWithAssessment[];
} {
  const area = getAreasFromDb(db).find((a) => a.code === areaCode);
  if (!area) {
    throw new StoreError('Area tidak ditemukan.', 404);
  }

  const areaIndicators = SEED_INDICATORS.filter((i) => i.areaCode === areaCode).sort(
    (a, b) => a.numberInArea - b.numberInArea
  );

  const indicators: IndicatorWithAssessment[] = areaIndicators.map((ind) => {
    const asmt = db.assessments.find(
      (a) => a.indicatorId === ind.id && a.quarterCode === quarterCode
    );
    const isFilled = Boolean(asmt);
    const score = asmt?.score ?? 0;
    const reformScore = asmt?.reformScore ?? 0;
    return {
      id: ind.id,
      areaCode: ind.areaCode,
      numberInArea: ind.numberInArea,
      title: ind.title,
      criteria: ind.criteria,
      bestPracticeRef: ind.bestPracticeRef,
      assessment: {
        id: asmt?.id ?? null,
        quarterCode,
        status: asmt?.status ?? null,
        score,
        reformScore,
        grade: isFilled && asmt?.status !== 'tidak_berlaku' ? scoreToGrade(score) : null,
        evidenceNote: asmt?.evidenceNote ?? '',
        followUpNote: asmt?.followUpNote ?? '',
        validationStatus: asmt?.validationStatus ?? 'menunggu',
        validatorNote: asmt?.validatorNote ?? '',
        validatedBy: asmt?.validatedBy ?? null,
        validatedAt: asmt?.validatedAt ?? null,
        updatedBy: asmt?.updatedBy ?? null,
        updatedAt: asmt?.updatedAt ?? null,
        isFilled,
      },
    };
  });

  const computed = computeQuarterMetrics(db, [quarterCode], caller);
  const summary = computed.areas.find((a) => a.code === areaCode)!;

  return {
    area,
    summary,
    quarterCode,
    overallTotals: computed.totals,
    indicators,
  };
}

// ============================================================
// Public Local Store API (100% browser localStorage)
// ============================================================

export const localStore = {
  getLoginOptions(): { options: LoginOption[] } {
    const db = loadDb();
    const areas = getAreasFromDb(db);
    const options: LoginOption[] = areas.map((a) => ({
      code: a.code,
      roman: a.roman,
      title: `Area ${a.roman}`,
      fullLabel: `Area ${a.roman} - ${a.name}`,
      subtitle: a.name,
      indicatorCount: a.indicatorCount,
      isAdmin: false,
    }));
    options.push({
      code: 'ADMIN',
      roman: 'ZI',
      title: 'Ketua Tim ZI',
      fullLabel: 'Ketua Tim ZI / Admin',
      subtitle: 'Validasi semua area, dashboard & pengaturan',
      indicatorCount: 36,
      isAdmin: true,
    });
    return { options };
  },

  login(body: {
    areaCode: LoginTargetCode;
    fullName: string;
    pin: string;
  }): { token: string; user: SessionUser } {
    if (!VALID_LOGIN_TARGETS.includes(body.areaCode)) {
      throw new StoreError('Area tujuan tidak ditemukan.', 400);
    }
    const cleanName = body.fullName.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2 || cleanName.length > 120) {
      throw new StoreError('Nama lengkap minimal 2 karakter.', 400);
    }
    const cleanPin = body.pin.trim();
    if (!/^\d{4,8}$/.test(cleanPin)) {
      throw new StoreError('PIN harus berupa 4–8 digit angka.', 400);
    }

    const limit = checkLoginRateLimit(body.areaCode);
    if (!limit.allowed) {
      throw new StoreError(
        `Terlalu banyak percobaan PIN salah. Coba lagi dalam ${limit.retryAfterSec} detik.`,
        429
      );
    }

    const db = loadDb();
    const pinRow = db.areaPins.find((p) => p.code === body.areaCode);
    if (!pinRow) {
      throw new StoreError('Area tujuan tidak ditemukan.', 404);
    }

    const expected = derivePinHash(cleanPin, pinRow.pinSalt);
    if (!constantTimeEqual(expected, pinRow.pinHash)) {
      throw new StoreError(`PIN SALAH untuk ${pinRow.label}`, 401);
    }

    loginAttempts.delete(body.areaCode);

    const role: UserRole = body.areaCode === 'ADMIN' ? 'ketua_tim' : 'koordinator';
    const now = new Date().toISOString();

    let userRow = db.users.find(
      (u) =>
        u.fullName.toLowerCase() === cleanName.toLowerCase() &&
        u.areaCode === body.areaCode &&
        u.role === role
    );

    if (userRow) {
      userRow.fullName = cleanName;
      userRow.lastLoginAt = now;
    } else {
      userRow = {
        id: db.nextIds.user++,
        fullName: cleanName,
        role,
        areaCode: body.areaCode,
        email: null,
        nip: null,
        authProvider: 'pin',
        isActive: true,
        lastLoginAt: now,
        createdAt: now,
      };
      db.users.push(userRow);
    }

    saveDb(db);

    const token = randomHex(32);
    activeSessions.set(token, {
      userId: userRow.id,
      role,
      areaCode: body.areaCode,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    const label = getAreaLabel(db, body.areaCode);
    return {
      token,
      user: {
        id: userRow.id,
        fullName: userRow.fullName,
        role: userRow.role,
        areaCode: userRow.areaCode,
        areaRoman: label.roman,
        areaName: label.name,
        headerIdentity: label.headerIdentity,
        email: userRow.email,
        nip: userRow.nip,
        authProvider: userRow.authProvider,
      },
    };
  },

  logout(token: string | null): { ok: boolean } {
    if (token) {
      activeSessions.delete(token);
    }
    return { ok: true };
  },

  getDashboard(token: string | null, quarterFilter: QuarterFilter): DashboardPayload {
    const caller = requireSessionUser(token);
    if (quarterFilter !== 'ALL' && !VALID_QUARTER_CODES.includes(quarterFilter)) {
      throw new StoreError('Filter triwulan tidak valid.', 400);
    }
    const db = loadDb();
    const activeQuarterCode = getActiveQuarterCode(db);
    const year = Number(db.settings.year) || 2026;
    const targetCodes: QuarterCode[] =
      quarterFilter === 'ALL' ? [...VALID_QUARTER_CODES] : [quarterFilter];

    const computed = computeQuarterMetrics(db, targetCodes, caller);
    const orderedQuarters = [...db.quarters].sort((a, b) => a.code.localeCompare(b.code));

    const targetVsRealisasi = orderedQuarters.map((q) => {
      const qMetric = computeQuarterMetrics(db, [q.code], caller);
      const realisasiPct = qMetric.totals.avgPemenuhanPct;
      return {
        quarterCode: q.code,
        label: q.label,
        period: q.period,
        targetPct: q.targetPct,
        realisasiPct,
        selisihPct: round1(realisasiPct - q.targetPct),
        status: q.status,
        isSelected:
          quarterFilter === 'ALL' ? q.code === activeQuarterCode : q.code === quarterFilter,
      };
    });

    let currentTarget: DashboardPayload['currentTarget'];
    if (quarterFilter === 'ALL') {
      const avgTarget = round1(
        targetVsRealisasi.reduce((s, r) => s + r.targetPct, 0) / targetVsRealisasi.length
      );
      const real = computed.totals.avgPemenuhanPct;
      currentTarget = {
        label: 'Rata-rata Semua TW (2026)',
        targetPct: avgTarget,
        realisasiPct: real,
        selisihPct: round1(real - avgTarget),
      };
    } else {
      const found = targetVsRealisasi.find((t) => t.quarterCode === quarterFilter)!;
      currentTarget = {
        label: `${found.label} (${found.period})`,
        targetPct: found.targetPct,
        realisasiPct: found.realisasiPct,
        selisihPct: found.selisihPct,
      };
    }

    const warningSource =
      quarterFilter === 'ALL'
        ? computeQuarterMetrics(db, [activeQuarterCode], caller).areas
        : computed.areas;

    const unfilledAreasWarning = warningSource
      .filter((a) => a.filledCount === 0)
      .map((a) => ({ code: a.code, roman: a.roman, name: a.name }));

    return {
      quarterFilter,
      activeQuarterCode,
      year,
      hasilMode: computed.hasilMode,
      weightPengungkitTotal: computed.weightPengungkitTotal,
      weightReformTotal: computed.weightReformTotal,
      weightHasilTotal: computed.weightHasilTotal,
      totals: computed.totals,
      currentTarget,
      targetVsRealisasi,
      areas: computed.areas,
      unfilledAreasWarning,
      wbbmRequirements: db.wbbmRequirements.map((w) => ({ ...w })),
      formulaNote: FORMULA_NOTE,
    };
  },

  updateWbbmRequirement(
    token: string | null,
    id: string,
    body: { status: WbbmReqStatus; currentValue: string; note: string }
  ): { requirement: WbbmRequirement } {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    if (!/^req-[a-z0-9-]+$/.test(id)) {
      throw new StoreError('ID prasyarat tidak valid.', 400);
    }
    if (!VALID_WBBM_STATUSES.includes(body.status)) {
      throw new StoreError('Data prasyarat tidak valid.', 400);
    }
    const cleanVal = body.currentValue.trim();
    const cleanNote = (body.note ?? '').trim();
    if (cleanVal.length < 1 || cleanVal.length > 160 || cleanNote.length > 500) {
      throw new StoreError('Data prasyarat tidak valid.', 400);
    }

    const db = loadDb();
    const target = db.wbbmRequirements.find((w) => w.id === id);
    if (!target) {
      throw new StoreError('Prasyarat tidak ditemukan.', 404);
    }
    target.status = body.status;
    target.currentValue = cleanVal;
    target.note = cleanNote;
    target.updatedAt = new Date().toISOString();
    saveDb(db);
    return { requirement: { ...target } };
  },

  getAreaAssessments(token: string | null, areaCode: AreaCode, quarterCode: QuarterCode) {
    const caller = requireSessionUser(token);
    if (!VALID_AREA_CODES.includes(areaCode)) {
      throw new StoreError('Kode area tidak valid.', 400);
    }
    if (caller.role === 'koordinator' && caller.areaCode !== areaCode) {
      throw new StoreError(
        'Akses ditolak. Koordinator hanya dapat melihat dan mengisi areanya sendiri.',
        403
      );
    }
    if (!VALID_QUARTER_CODES.includes(quarterCode)) {
      throw new StoreError('Triwulan tidak valid.', 400);
    }
    const db = loadDb();
    return buildAreaAssessments(db, areaCode, quarterCode, caller);
  },

  saveAssessment(
    token: string | null,
    body: {
      indicatorId: string;
      quarterCode: QuarterCode;
      status: IndicatorStatus;
      score: number;
      reformScore: number;
      evidenceNote: string;
      followUpNote: string;
    }
  ): {
    saved: { id: number; updatedAt: string; validationStatus: ValidationStatus };
    summary: AreaSummaryMetric;
    overallTotals: DashboardPayload['totals'];
  } {
    const caller = requireSessionUser(token);
    const ownerArea = validateAssessmentInput(body);
    if (caller.role === 'koordinator' && caller.areaCode !== ownerArea) {
      throw new StoreError(
        'Akses ditolak. Anda hanya dapat mengisi indikator pada area Anda sendiri.',
        403
      );
    }

    const db = loadDb();
    const saved = upsertAssessmentInDb(db, body, caller);
    saveDb(db);
    const refreshed = buildAreaAssessments(db, ownerArea, body.quarterCode, caller);
    return {
      saved,
      summary: refreshed.summary,
      overallTotals: refreshed.overallTotals,
    };
  },

  saveAssessmentsBatch(
    token: string | null,
    items: Array<{
      indicatorId: string;
      quarterCode: QuarterCode;
      status: IndicatorStatus;
      score: number;
      reformScore: number;
      evidenceNote: string;
      followUpNote: string;
    }>
  ): { ok: boolean; count: number } {
    const caller = requireSessionUser(token);
    if (!Array.isArray(items) || items.length < 1 || items.length > 36) {
      throw new StoreError('Format penyimpanan massal tidak valid.', 400);
    }
    for (const item of items) {
      const ownerArea = validateAssessmentInput(item);
      if (caller.role === 'koordinator' && caller.areaCode !== ownerArea) {
        throw new StoreError(
          'Akses ditolak. Anda hanya dapat menyimpan indikator pada area Anda sendiri.',
          403
        );
      }
    }

    const db = loadDb();
    for (const item of items) {
      upsertAssessmentInDb(db, item, caller);
    }
    saveDb(db);
    return { ok: true, count: items.length };
  },

  validateAssessment(
    token: string | null,
    assessmentId: number,
    body: { validationStatus: ValidationStatus; validatorNote: string }
  ): { ok: boolean } {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    if (!Number.isInteger(assessmentId) || assessmentId <= 0) {
      throw new StoreError('ID penilaian tidak valid.', 400);
    }
    if (
      !VALID_VALIDATION_STATUSES.includes(body.validationStatus) ||
      (body.validatorNote ?? '').length > 1500
    ) {
      throw new StoreError('Data validasi tidak valid.', 400);
    }

    const db = loadDb();
    const target = db.assessments.find((a) => a.id === assessmentId);
    if (!target) {
      throw new StoreError('Penilaian belum tersimpan untuk divalidasi.', 404);
    }
    target.validationStatus = body.validationStatus;
    target.validatorNote = (body.validatorNote ?? '').trim();
    target.validatedBy = caller.fullName;
    target.validatedAt = new Date().toISOString();
    saveDb(db);
    return { ok: true };
  },

  getSchedule(token: string | null): {
    quarters: QuarterRecord[];
    milestones: MilestoneRecord[];
    reminders: ReminderRecord[];
  } {
    const caller = requireSessionUser(token);
    const db = loadDb();
    return {
      quarters: buildQuartersWithProgress(db, caller),
      milestones: [...db.milestones]
        .sort((a, b) => a.stageOrder - b.stageOrder)
        .map((m) => ({ ...m })),
      reminders: [...db.reminders]
        .sort((a, b) => b.id - a.id)
        .slice(0, 50)
        .map((r) => ({ ...r })),
    };
  },

  updateQuarter(
    token: string | null,
    code: QuarterCode,
    body: { status?: QuarterStatus; deadlineDate?: string }
  ): { quarters: QuarterRecord[] } {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    if (!VALID_QUARTER_CODES.includes(code)) {
      throw new StoreError('Kode triwulan tidak valid.', 400);
    }
    if (body.status !== undefined && !VALID_QUARTER_STATUSES.includes(body.status)) {
      throw new StoreError('Data jadwal tidak valid.', 400);
    }
    if (body.deadlineDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(body.deadlineDate)) {
      throw new StoreError('Data jadwal tidak valid.', 400);
    }

    const db = loadDb();
    const target = db.quarters.find((q) => q.code === code);
    if (!target) {
      throw new StoreError('Triwulan tidak ditemukan.', 404);
    }
    if (body.status !== undefined) target.status = body.status;
    if (body.deadlineDate !== undefined) target.deadlineDate = body.deadlineDate;
    saveDb(db);
    return { quarters: buildQuartersWithProgress(db, caller) };
  },

  updateMilestone(
    token: string | null,
    id: number,
    body: {
      scheduleDate?: string;
      pic?: string;
      status?: QuarterStatus;
      quarterCode?: QuarterCode;
    }
  ): { milestone: MilestoneRecord } {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    if (!Number.isInteger(id) || id <= 0) {
      throw new StoreError('ID tahapan tidak valid.', 400);
    }
    if (body.status !== undefined && !VALID_QUARTER_STATUSES.includes(body.status)) {
      throw new StoreError('Data tahapan tidak valid.', 400);
    }
    if (body.quarterCode !== undefined && !VALID_QUARTER_CODES.includes(body.quarterCode)) {
      throw new StoreError('Data tahapan tidak valid.', 400);
    }

    const db = loadDb();
    const target = db.milestones.find((m) => m.id === id);
    if (!target) {
      throw new StoreError('Tahapan tidak ditemukan.', 404);
    }
    if (body.scheduleDate !== undefined) {
      const s = body.scheduleDate.trim();
      if (s.length < 2 || s.length > 60) throw new StoreError('Data tahapan tidak valid.', 400);
      target.scheduleDate = s;
    }
    if (body.pic !== undefined) {
      const p = body.pic.trim();
      if (p.length < 2 || p.length > 120) throw new StoreError('Data tahapan tidak valid.', 400);
      target.pic = p;
    }
    if (body.status !== undefined) target.status = body.status;
    if (body.quarterCode !== undefined) target.quarterCode = body.quarterCode;
    target.updatedAt = new Date().toISOString();
    saveDb(db);
    return { milestone: { ...target } };
  },

  createReminder(
    token: string | null,
    body: {
      quarterCode: QuarterCode;
      targetArea: string;
      remindDate: string;
      messageText: string;
    }
  ): { reminder: ReminderRecord } {
    const caller = requireSessionUser(token);
    if (!VALID_QUARTER_CODES.includes(body.quarterCode)) {
      throw new StoreError('Triwulan tidak valid.', 400);
    }
    const targetArea = body.targetArea.trim();
    if (targetArea.length < 2 || targetArea.length > 140) {
      throw new StoreError('Data pengingat tidak valid.', 400);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.remindDate.trim())) {
      throw new StoreError('Format tanggal tidak valid.', 400);
    }
    const messageText = body.messageText.trim();
    if (messageText.length < 10) {
      throw new StoreError('Teks pengingat terlalu pendek.', 400);
    }
    if (messageText.length > 2500) {
      throw new StoreError('Teks pengingat maksimal 2500 karakter.', 400);
    }

    const db = loadDb();
    const created: StoredReminder = {
      id: db.nextIds.reminder++,
      quarterCode: body.quarterCode,
      targetArea,
      remindDate: body.remindDate.trim(),
      messageText,
      createdBy: caller.fullName,
      createdAt: new Date().toISOString(),
    };
    db.reminders.push(created);
    saveDb(db);
    return { reminder: { ...created } };
  },

  deleteReminder(token: string | null, id: number): { ok: boolean } {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    if (!Number.isInteger(id) || id <= 0) {
      throw new StoreError('ID pengingat tidak valid.', 400);
    }
    const db = loadDb();
    const idx = db.reminders.findIndex((r) => r.id === id);
    if (idx === -1) {
      throw new StoreError('Pengingat tidak ditemukan.', 404);
    }
    db.reminders.splice(idx, 1);
    saveDb(db);
    return { ok: true };
  },

  getPublicAnnouncements(): { announcements: AnnouncementRecord[] } {
    const db = loadDb();
    const rows = db.announcements
      .filter((a) => a.isActive)
      .sort((a, b) => {
        if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
        const gA = a.scopeCode === 'GLOBAL' ? 0 : 1;
        const gB = b.scopeCode === 'GLOBAL' ? 0 : 1;
        if (gA !== gB) return gA - gB;
        return b.id - a.id;
      });
    return {
      announcements: rows.map((r) => ({
        ...mapAnnouncement(r, null),
        updatedBy:
          r.scopeCode === 'GLOBAL'
            ? 'Tim ZI BDK Denpasar'
            : ANNOUNCEMENT_DEFAULT_TAGS[r.scopeCode],
      })),
    };
  },

  getAnnouncements(token: string | null): { announcements: AnnouncementRecord[] } {
    const caller = requireSessionUser(token);
    const db = loadDb();
    const rows = [...db.announcements].sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
      const gA = a.scopeCode === 'GLOBAL' ? 0 : 1;
      const gB = b.scopeCode === 'GLOBAL' ? 0 : 1;
      if (gA !== gB) return gA - gB;
      return b.id - a.id;
    });
    return { announcements: rows.map((r) => mapAnnouncement(r, caller)) };
  },

  createAnnouncement(
    token: string | null,
    body: {
      scopeCode?: AnnouncementScope;
      tag?: string;
      text: string;
      isUrgent?: boolean;
    }
  ): { announcement: AnnouncementRecord } {
    const caller = requireSessionUser(token);
    if (body.scopeCode !== undefined && !VALID_ANNOUNCEMENT_SCOPES.includes(body.scopeCode)) {
      throw new StoreError('Cakupan pengumuman tidak valid.', 400);
    }
    const cleanText = body.text.replace(/\s+/g, ' ').trim();
    if (cleanText.length < 5) {
      throw new StoreError('Isi pengumuman minimal 5 karakter.', 400);
    }
    if (cleanText.length > 280) {
      throw new StoreError('Maksimal 280 karakter.', 400);
    }
    const rawTag = (body.tag ?? '').trim();
    if (rawTag.length > 24) {
      throw new StoreError('Label maksimal 24 karakter.', 400);
    }

    // Strict RBAC: coordinators are locked strictly to their own Area scope
    const effectiveScope: AnnouncementScope =
      caller.role === 'ketua_tim'
        ? body.scopeCode ?? 'GLOBAL'
        : (caller.areaCode as AreaCode);

    const db = loadDb();
    const created: StoredAnnouncement = {
      id: db.nextIds.announcement++,
      scopeCode: effectiveScope,
      tag: rawTag || ANNOUNCEMENT_DEFAULT_TAGS[effectiveScope],
      text: cleanText,
      isUrgent: Boolean(body.isUrgent),
      isActive: true,
      updatedBy: caller.fullName,
      updatedAt: new Date().toISOString(),
    };
    db.announcements.push(created);
    saveDb(db);
    return { announcement: mapAnnouncement(created, caller) };
  },

  updateAnnouncement(
    token: string | null,
    id: number,
    body: {
      scopeCode?: AnnouncementScope;
      tag?: string;
      text?: string;
      isUrgent?: boolean;
      isActive?: boolean;
    }
  ): { announcement: AnnouncementRecord } {
    const caller = requireSessionUser(token);
    if (!Number.isInteger(id) || id <= 0) {
      throw new StoreError('ID pengumuman tidak valid.', 400);
    }
    if (body.scopeCode !== undefined && !VALID_ANNOUNCEMENT_SCOPES.includes(body.scopeCode)) {
      throw new StoreError('Cakupan pengumuman tidak valid.', 400);
    }

    const db = loadDb();
    const existing = db.announcements.find((a) => a.id === id);
    if (!existing) {
      throw new StoreError('Pengumuman tidak ditemukan.', 404);
    }
    if (caller.role !== 'ketua_tim' && existing.scopeCode !== caller.areaCode) {
      throw new StoreError('Anda hanya dapat mengubah pengumuman milik area Anda sendiri.', 403);
    }

    const nextScope: AnnouncementScope =
      caller.role === 'ketua_tim' && body.scopeCode ? body.scopeCode : existing.scopeCode;

    if (body.text !== undefined) {
      const cleanText = body.text.replace(/\s+/g, ' ').trim();
      if (cleanText.length < 5) {
        throw new StoreError('Isi pengumuman minimal 5 karakter.', 400);
      }
      if (cleanText.length > 280) {
        throw new StoreError('Maksimal 280 karakter.', 400);
      }
      existing.text = cleanText;
    }

    if (body.tag !== undefined) {
      const cleanTag = body.tag.trim();
      if (cleanTag.length > 24) {
        throw new StoreError('Label maksimal 24 karakter.', 400);
      }
      existing.tag = cleanTag || ANNOUNCEMENT_DEFAULT_TAGS[nextScope];
    }

    existing.scopeCode = nextScope;
    if (body.isUrgent !== undefined) existing.isUrgent = Boolean(body.isUrgent);
    if (body.isActive !== undefined) existing.isActive = Boolean(body.isActive);
    existing.updatedBy = caller.fullName;
    existing.updatedAt = new Date().toISOString();

    saveDb(db);
    return { announcement: mapAnnouncement(existing, caller) };
  },

  deleteAnnouncement(token: string | null, id: number): { ok: boolean } {
    const caller = requireSessionUser(token);
    if (!Number.isInteger(id) || id <= 0) {
      throw new StoreError('ID pengumuman tidak valid.', 400);
    }
    const db = loadDb();
    const idx = db.announcements.findIndex((a) => a.id === id);
    if (idx === -1) {
      throw new StoreError('Pengumuman tidak ditemukan.', 404);
    }
    if (caller.role !== 'ketua_tim' && db.announcements[idx].scopeCode !== caller.areaCode) {
      throw new StoreError('Anda hanya dapat menghapus pengumuman milik area Anda sendiri.', 403);
    }
    db.announcements.splice(idx, 1);
    saveDb(db);
    return { ok: true };
  },

  getQuarterlyReports(token: string | null): { reports: QuarterlyReportRow[] } {
    const caller = requireSessionUser(token);
    const db = loadDb();
    const quarters = buildQuartersWithProgress(db, caller);
    const reports: QuarterlyReportRow[] = quarters.map((q) => {
      const metric = computeQuarterMetrics(db, [q.code], caller);
      const ranked = [...metric.areas].sort((a, b) => b.pemenuhanPct - a.pemenuhanPct);
      const strongest = ranked.length > 0 && ranked[0].filledCount > 0 ? ranked[0] : null;
      const weakest = ranked.length > 0 ? ranked[ranked.length - 1] : null;
      const isComplete = metric.totals.filledIndicators === metric.totals.totalIndicators;

      return {
        quarterCode: q.code,
        label: q.label,
        period: q.period,
        deadlineDate: q.deadlineDate,
        quarterStatus: q.status,
        totalRespondents: metric.totals.totalRespondents,
        filledIndicators: metric.totals.filledIndicators,
        totalIndicators: metric.totals.totalIndicators,
        completenessPct:
          metric.totals.totalIndicators > 0
            ? round1((metric.totals.filledIndicators / metric.totals.totalIndicators) * 100)
            : 0,
        avgPemenuhanPct: metric.totals.avgPemenuhanPct,
        avgReformPct: metric.totals.avgReformPct,
        nilaiTotal: metric.totals.nilaiTotal,
        strongestArea: strongest
          ? {
              code: strongest.code,
              roman: strongest.roman,
              name: strongest.name,
              scorePct: strongest.pemenuhanPct,
            }
          : null,
        weakestArea: weakest
          ? {
              code: weakest.code,
              roman: weakest.roman,
              name: weakest.name,
              scorePct: weakest.pemenuhanPct,
            }
          : null,
        isComplete,
        statusLabel: isComplete ? 'Lengkap' : 'Belum Lengkap',
      };
    });
    return { reports };
  },

  getQuarterlyReportDetail(token: string | null, quarterCode: QuarterCode): QuarterlyReportDetail {
    const caller = requireSessionUser(token);
    if (!VALID_QUARTER_CODES.includes(quarterCode)) {
      throw new StoreError('Kode triwulan tidak valid.', 400);
    }
    const db = loadDb();
    const quarter = buildQuartersWithProgress(db, caller).find((q) => q.code === quarterCode);
    if (!quarter) {
      throw new StoreError('Triwulan tidak ditemukan.', 404);
    }
    const metric = computeQuarterMetrics(db, [quarterCode], caller);
    const restrictedToArea: AreaCode | null =
      caller.role === 'koordinator' ? (caller.areaCode as AreaCode) : null;

    const areaMap = new Map(db.areas.map((a) => [a.code, a]));
    const filteredIndicators = SEED_INDICATORS.filter(
      (i) => !restrictedToArea || i.areaCode === restrictedToArea
    ).sort((a, b) => {
      const sortA = areaMap.get(a.areaCode)?.sortOrder ?? 99;
      const sortB = areaMap.get(b.areaCode)?.sortOrder ?? 99;
      return sortA !== sortB ? sortA - sortB : a.numberInArea - b.numberInArea;
    });

    const notes = filteredIndicators.map((ind) => {
      const area = areaMap.get(ind.areaCode)!;
      const asmt = db.assessments.find(
        (a) => a.indicatorId === ind.id && a.quarterCode === quarterCode
      );
      return {
        areaCode: area.code,
        areaRoman: area.roman,
        areaName: area.name,
        indicatorId: ind.id,
        numberInArea: ind.numberInArea,
        indicatorTitle: ind.title,
        status: asmt?.status ?? null,
        score: asmt?.score ?? 0,
        reformScore: asmt?.reformScore ?? 0,
        evidenceNote: asmt?.evidenceNote ?? '',
        followUpNote: asmt?.followUpNote ?? '',
        validationStatus: asmt?.validationStatus ?? ('menunggu' as ValidationStatus),
        validatorNote: asmt?.validatorNote ?? '',
        updatedBy: asmt?.updatedBy ?? null,
        updatedAt: asmt?.updatedAt ?? null,
      };
    });

    return {
      quarter,
      totals: metric.totals,
      areas: metric.areas,
      restrictedToArea,
      notes,
    };
  },

  getSettings(token: string | null): SettingsPayload {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    return buildSettingsPayload(loadDb());
  },

  getWeightsInfo(token: string | null): {
    areas: AreaDefinition[];
    weightHasil: number;
    hasilMode: 'auto' | 'manual';
    formulaNote: string;
  } {
    requireSessionUser(token);
    const full = buildSettingsPayload(loadDb());
    return {
      areas: full.areas,
      weightHasil: full.weightHasil,
      hasilMode: full.hasilMode,
      formulaNote: full.formulaNote,
    };
  },

  updatePin(
    token: string | null,
    body: { code: LoginTargetCode; newPin: string }
  ): { ok: boolean; pins: PinAccountSummary[] } {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    if (!VALID_LOGIN_TARGETS.includes(body.code)) {
      throw new StoreError('Akun area tidak ditemukan.', 404);
    }
    const cleanPin = body.newPin.trim();
    if (!/^\d{4,8}$/.test(cleanPin)) {
      throw new StoreError('PIN baru harus 4–8 digit angka.', 400);
    }

    const db = loadDb();
    const target = db.areaPins.find((p) => p.code === body.code);
    if (!target) {
      throw new StoreError('Akun area tidak ditemukan.', 404);
    }
    const { hash, salt } = hashPin(cleanPin);
    target.pinHash = hash;
    target.pinSalt = salt;
    target.isDefaultPin = false;
    target.updatedAt = new Date().toISOString();
    target.updatedBy = caller.fullName;
    saveDb(db);
    return { ok: true, pins: buildSettingsPayload(db).pins };
  },

  updateWeights(
    token: string | null,
    body: {
      areas: Array<{ code: AreaCode; weightPengungkit: number; weightReform: number }>;
      weightHasil: number;
      hasilMode: 'auto' | 'manual';
      quarters?: Array<{
        code: QuarterCode;
        manualHasilBersih: number;
        manualHasilLayanan: number;
      }>;
    }
  ): { ok: boolean; settings: SettingsPayload } {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    if (
      !Array.isArray(body.areas) ||
      body.areas.length !== 6 ||
      !Number.isFinite(body.weightHasil) ||
      body.weightHasil < 0 ||
      body.weightHasil > 30 ||
      (body.hasilMode !== 'auto' && body.hasilMode !== 'manual')
    ) {
      throw new StoreError('Format bobot LKE tidak valid.', 400);
    }
    for (const a of body.areas) {
      if (
        !VALID_AREA_CODES.includes(a.code) ||
        !Number.isFinite(a.weightPengungkit) ||
        a.weightPengungkit < 0 ||
        a.weightPengungkit > 60 ||
        !Number.isFinite(a.weightReform) ||
        a.weightReform < 0 ||
        a.weightReform > 30
      ) {
        throw new StoreError('Format bobot LKE tidak valid.', 400);
      }
    }

    const sumP = body.areas.reduce((s, a) => s + a.weightPengungkit, 0);
    const sumR = body.areas.reduce((s, a) => s + a.weightReform, 0);
    const total = sumP + sumR + body.weightHasil;
    if (Math.abs(total - 100) > 0.05) {
      throw new StoreError(
        `Total bobot Pengungkit (${sumP.toFixed(1)}) + Reform (${sumR.toFixed(1)}) + Hasil (${body.weightHasil.toFixed(1)}) harus tepat 100 (saat ini ${total.toFixed(1)}).`,
        400
      );
    }

    const db = loadDb();
    for (const inputArea of body.areas) {
      const target = db.areas.find((a) => a.code === inputArea.code);
      if (target) {
        target.weightPengungkit = round2(inputArea.weightPengungkit);
        target.weightReform = round2(inputArea.weightReform);
      }
    }
    db.settings.weightHasil = round2(body.weightHasil);
    db.settings.hasilMode = body.hasilMode;

    if (body.quarters) {
      for (const q of body.quarters) {
        if (
          !VALID_QUARTER_CODES.includes(q.code) ||
          !Number.isFinite(q.manualHasilBersih) ||
          q.manualHasilBersih < 0 ||
          q.manualHasilBersih > 100 ||
          !Number.isFinite(q.manualHasilLayanan) ||
          q.manualHasilLayanan < 0 ||
          q.manualHasilLayanan > 100
        ) {
          throw new StoreError('Nilai komponen hasil manual tidak valid.', 400);
        }
        const target = db.quarters.find((row) => row.code === q.code);
        if (target) {
          target.manualHasilBersih = round1(q.manualHasilBersih);
          target.manualHasilLayanan = round1(q.manualHasilLayanan);
        }
      }
    }

    saveDb(db);
    return { ok: true, settings: buildSettingsPayload(db) };
  },

  resetWeights(token: string | null): { ok: boolean; settings: SettingsPayload } {
    const caller = requireSessionUser(token);
    requireAdminUser(caller);
    const db = loadDb();
    for (const seedArea of SEED_AREAS) {
      const target = db.areas.find((a) => a.code === seedArea.code);
      if (target) {
        target.weightPengungkit = seedArea.weightPengungkit;
        target.weightReform = seedArea.weightReform;
      }
    }
    db.settings.weightHasil = DEFAULT_WEIGHT_HASIL;
    db.settings.hasilMode = 'auto';
    saveDb(db);
    return { ok: true, settings: buildSettingsPayload(db) };
  },
};
