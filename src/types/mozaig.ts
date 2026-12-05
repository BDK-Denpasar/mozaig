export type AreaCode =
  | 'AREA_1'
  | 'AREA_2'
  | 'AREA_3'
  | 'AREA_4'
  | 'AREA_5'
  | 'AREA_6';

export type LoginTargetCode = AreaCode | 'SEKRETARIS' | 'ADMIN';

export type UserRole = 'koordinator' | 'sekretaris' | 'ketua_tim';

export function isApproverRole(role: UserRole): boolean {
  return role === 'ketua_tim' || role === 'sekretaris';
}

export type QuarterCode = 'TW1' | 'TW2' | 'TW3' | 'TW4';
export type QuarterFilter = QuarterCode | 'ALL';

export type IndicatorStatus = 'ya' | 'proses' | 'belum' | 'tidak_berlaku';
export type ValidationStatus = 'menunggu' | 'tervalidasi' | 'revisi';
export type QuarterStatus = 'belum_mulai' | 'berjalan' | 'selesai';
export type CompletenessStatus = 'sudah_lengkap' | 'belum_lengkap' | 'belum_ada';
export type WbbmReqStatus = 'terpenuhi' | 'proses' | 'perhatian';
export type QuarterLockStatus =
  | 'draft'
  | 'submitted'
  | 'unlock_requested'
  | 'unlocked';

export interface QuarterLockLogEntry {
  action: 'submit' | 'request_unlock' | 'approve_unlock' | 'reject_unlock' | 'relock';
  byName: string;
  byRoleLabel: string;
  note: string;
  at: string;
}

export interface QuarterLockRecord {
  areaCode: AreaCode;
  areaRoman: string;
  areaName: string;
  quarterCode: QuarterCode;
  status: QuarterLockStatus;
  submitCount: number;
  submittedBy: string | null;
  submittedAt: string | null;
  unlockReason: string;
  unlockRequestedBy: string | null;
  unlockRequestedAt: string | null;
  reviewedBy: string | null;
  reviewedByRole: string | null;
  reviewedAt: string | null;
  reviewNote: string;
  history: QuarterLockLogEntry[];
}

export interface LoginOption {
  code: LoginTargetCode;
  roman: string;
  title: string;
  fullLabel: string;
  subtitle: string;
  indicatorCount: number;
  isAdmin: boolean;
}

export interface SessionUser {
  id: number;
  fullName: string;
  role: UserRole;
  areaCode: LoginTargetCode;
  areaRoman: string;
  areaName: string;
  headerIdentity: string;
  email: string | null;
  nip: string | null;
  authProvider: 'pin' | 'email';
}

export interface AreaDefinition {
  code: AreaCode;
  roman: string;
  name: string;
  shortName: string;
  description: string;
  indicatorCount: number;
  weightPengungkit: number;
  weightReform: number;
  sortOrder: number;
}

export interface IndicatorWithAssessment {
  id: string;
  areaCode: AreaCode;
  numberInArea: number;
  title: string;
  criteria: string;
  bestPracticeRef: string;
  assessment: {
    id: number | null;
    quarterCode: QuarterCode;
    status: IndicatorStatus | null;
    score: number;
    reformScore: number;
    grade: 'A' | 'B' | 'C' | 'D' | null;
    evidenceNote: string;
    followUpNote: string;
    validationStatus: ValidationStatus;
    validatorNote: string;
    validatedBy: string | null;
    validatedAt: string | null;
    updatedBy: string | null;
    updatedAt: string | null;
    isFilled: boolean;
  };
}

export interface AreaSummaryMetric {
  code: AreaCode;
  roman: string;
  name: string;
  shortName: string;
  totalIndicators: number;
  filledCount: number;
  applicableCount: number;
  respondentCount: number;
  yaCount: number;
  prosesCount: number;
  belumCount: number;
  tidakBerlakuCount: number;
  validatedCount: number;
  revisiCount: number;
  menungguCount: number;
  completenessPct: number;
  completenessStatus: CompletenessStatus;
  completenessLabel: string;
  pemenuhanPct: number;
  reformPct: number;
  weightPengungkit: number;
  weightReform: number;
  scorePengungkit: number;
  scoreReform: number;
  scoreTotalArea: number;
  maxTotalArea: number;
  canViewDetail: boolean;
  lastUpdatedAt: string | null;
}

export interface TargetVsRealisasiItem {
  quarterCode: QuarterCode;
  label: string;
  period: string;
  targetPct: number;
  realisasiPct: number;
  selisihPct: number;
  status: QuarterStatus;
  isSelected: boolean;
}

export interface WbbmRequirement {
  id: string;
  code: string;
  title: string;
  threshold: string;
  currentValue: string;
  status: WbbmReqStatus;
  note: string;
  updatedAt: string | null;
}

export interface DashboardPayload {
  quarterFilter: QuarterFilter;
  activeQuarterCode: QuarterCode;
  year: number;
  hasilMode: 'auto' | 'manual';
  weightPengungkitTotal: number;
  weightReformTotal: number;
  weightHasilTotal: number;
  totals: {
    totalIndicators: number;
    totalSlots: number;
    filledIndicators: number;
    sudahLengkapCount: number;
    belumLengkapCount: number;
    belumAdaCount: number;
    sudahLengkapAreas: number;
    belumLengkapAreas: number;
    belumAdaAreas: number;
    totalRespondents: number;
    avgPemenuhanPct: number;
    avgReformPct: number;
    nilaiPengungkit: number;
    nilaiReform: number;
    nilaiHasil: number;
    nilaiTotal: number;
    validatedCount: number;
    revisiCount: number;
    menungguCount: number;
  };
  currentTarget: {
    label: string;
    targetPct: number;
    realisasiPct: number;
    selisihPct: number;
  };
  targetVsRealisasi: TargetVsRealisasiItem[];
  areas: AreaSummaryMetric[];
  unfilledAreasWarning: Array<{
    code: AreaCode;
    roman: string;
    name: string;
  }>;
  wbbmRequirements: WbbmRequirement[];
  formulaNote: string;
}

export interface QuarterRecord {
  code: QuarterCode;
  label: string;
  period: string;
  year: number;
  targetPct: number;
  deadlineDate: string;
  status: QuarterStatus;
  manualHasilBersih: number;
  manualHasilLayanan: number;
  filledIndicators: number;
  totalIndicators: number;
  filledAreas: number;
  unfilledAreas: Array<{ code: AreaCode; roman: string; name: string }>;
  respondentCount: number;
}

export interface MilestoneRecord {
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

export interface ReminderRecord {
  id: number;
  quarterCode: QuarterCode;
  targetArea: string;
  remindDate: string;
  messageText: string;
  createdBy: string;
  createdAt: string;
}

export type AnnouncementScope = 'GLOBAL' | AreaCode;

export interface AnnouncementRecord {
  id: number;
  scopeCode: AnnouncementScope;
  scopeLabel: string;
  tag: string;
  text: string;
  isUrgent: boolean;
  isActive: boolean;
  updatedBy: string;
  updatedAt: string;
  canEdit: boolean;
}

export interface QuarterlyReportRow {
  quarterCode: QuarterCode;
  label: string;
  period: string;
  deadlineDate: string;
  quarterStatus: QuarterStatus;
  totalRespondents: number;
  filledIndicators: number;
  totalIndicators: number;
  completenessPct: number;
  avgPemenuhanPct: number;
  avgReformPct: number;
  nilaiTotal: number;
  strongestArea: { code: AreaCode; roman: string; name: string; scorePct: number } | null;
  weakestArea: { code: AreaCode; roman: string; name: string; scorePct: number } | null;
  isComplete: boolean;
  statusLabel: 'Lengkap' | 'Belum Lengkap';
  lockedAreasCount: number;
  pendingUnlockCount: number;
}

export interface QuarterlyReportDetail {
  quarter: QuarterRecord;
  totals: DashboardPayload['totals'];
  areas: AreaSummaryMetric[];
  notes: Array<{
    areaCode: AreaCode;
    areaRoman: string;
    areaName: string;
    indicatorId: string;
    numberInArea: number;
    indicatorTitle: string;
    status: IndicatorStatus | null;
    score: number;
    reformScore: number;
    evidenceNote: string;
    followUpNote: string;
    validationStatus: ValidationStatus;
    validatorNote: string;
    updatedBy: string | null;
    updatedAt: string | null;
  }>;
  restrictedToArea: AreaCode | null;
  locks: QuarterLockRecord[];
  wbbmRequirements: WbbmRequirement[];
}

export interface PinAccountSummary {
  code: LoginTargetCode;
  roman: string;
  label: string;
  isDefaultPin: boolean;
  isEnvOverridden: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
  recentUsers: number;
}

export interface UserDirectoryEntry {
  id: number;
  fullName: string;
  role: UserRole;
  areaCode: LoginTargetCode;
  email: string | null;
  nip: string | null;
  authProvider: 'pin' | 'email';
  lastLoginAt: string | null;
  createdAt: string;
}

export interface SettingsPayload {
  pins: PinAccountSummary[];
  areas: AreaDefinition[];
  weightHasil: number;
  hasilMode: 'auto' | 'manual';
  quarters: Array<{
    code: QuarterCode;
    label: string;
    manualHasilBersih: number;
    manualHasilLayanan: number;
  }>;
  users: UserDirectoryEntry[];
  formulaNote: string;
}
