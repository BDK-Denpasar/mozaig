import type {
  AnnouncementRecord,
  AnnouncementScope,
  AreaCode,
  AreaDefinition,
  AreaSummaryMetric,
  DashboardPayload,
  IndicatorStatus,
  IndicatorWithAssessment,
  LoginOption,
  LoginTargetCode,
  MilestoneRecord,
  PinAccountSummary,
  QuarterCode,
  QuarterFilter,
  QuarterLockRecord,
  QuarterlyReportDetail,
  QuarterlyReportRow,
  QuarterRecord,
  QuarterStatus,
  ReminderRecord,
  SessionUser,
  SettingsPayload,
  ValidationStatus,
  WbbmRequirement,
  WbbmReqStatus,
} from '../types/mozaig';
import { localStore, StoreError } from './localStore';

// Hold active session token strictly in JavaScript memory
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function runLocal<T>(operation: () => T): Promise<T> {
  try {
    return operation();
  } catch (err) {
    if (err instanceof StoreError) {
      throw new ApiError(err.message, err.status);
    }
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan penyimpanan lokal.';
    throw new ApiError(message, 500);
  }
}

export const mozaigApi = {
  getLoginOptions: () => runLocal<{ options: LoginOption[] }>(() => localStore.getLoginOptions()),

  login: (body: { areaCode: LoginTargetCode; fullName: string; pin: string }) =>
    runLocal<{ token: string; user: SessionUser }>(() => localStore.login(body)),

  logout: () => runLocal<{ ok: boolean }>(() => localStore.logout(memoryToken)),

  getDashboard: (quarter: QuarterFilter) =>
    runLocal<DashboardPayload>(() => localStore.getDashboard(memoryToken, quarter)),

  updateWbbmRequirement: (
    id: string,
    body: { status: WbbmReqStatus; currentValue: string; note: string }
  ) =>
    runLocal<{ requirement: WbbmRequirement }>(() =>
      localStore.updateWbbmRequirement(memoryToken, id, body)
    ),

  getAreaAssessments: (areaCode: AreaCode, quarter: QuarterCode) =>
    runLocal<{
      area: AreaDefinition;
      summary: AreaSummaryMetric;
      quarterCode: QuarterCode;
      lock: QuarterLockRecord;
      overallTotals: DashboardPayload['totals'];
      indicators: IndicatorWithAssessment[];
    }>(() => localStore.getAreaAssessments(memoryToken, areaCode, quarter)),

  saveAssessment: (body: {
    indicatorId: string;
    quarterCode: QuarterCode;
    status: IndicatorStatus;
    score: number;
    reformScore: number;
    evidenceNote: string;
    followUpNote: string;
  }) =>
    runLocal<{
      saved: { id: number; updatedAt: string; validationStatus: ValidationStatus };
      summary: AreaSummaryMetric;
      overallTotals: DashboardPayload['totals'];
    }>(() => localStore.saveAssessment(memoryToken, body)),

  saveAssessmentsBatch: (
    items: Array<{
      indicatorId: string;
      quarterCode: QuarterCode;
      status: IndicatorStatus;
      score: number;
      reformScore: number;
      evidenceNote: string;
      followUpNote: string;
    }>
  ) =>
    runLocal<{ ok: boolean; count: number }>(() =>
      localStore.saveAssessmentsBatch(memoryToken, items)
    ),

  getQuarterLocks: (quarterCode?: QuarterCode) =>
    runLocal<{ locks: QuarterLockRecord[] }>(() =>
      localStore.getQuarterLocks(memoryToken, quarterCode)
    ),

  submitAreaQuarter: (areaCode: AreaCode, quarterCode: QuarterCode) =>
    runLocal<{ lock: QuarterLockRecord }>(() =>
      localStore.submitAreaQuarter(memoryToken, areaCode, quarterCode)
    ),

  requestQuarterUnlock: (areaCode: AreaCode, quarterCode: QuarterCode, reason: string) =>
    runLocal<{ lock: QuarterLockRecord }>(() =>
      localStore.requestQuarterUnlock(memoryToken, areaCode, quarterCode, reason)
    ),

  reviewQuarterUnlock: (
    areaCode: AreaCode,
    quarterCode: QuarterCode,
    decision: 'approve' | 'reject',
    reviewNote: string
  ) =>
    runLocal<{ lock: QuarterLockRecord }>(() =>
      localStore.reviewQuarterUnlock(memoryToken, areaCode, quarterCode, decision, reviewNote)
    ),

  relockAreaQuarter: (areaCode: AreaCode, quarterCode: QuarterCode, note?: string) =>
    runLocal<{ lock: QuarterLockRecord }>(() =>
      localStore.relockAreaQuarter(memoryToken, areaCode, quarterCode, note)
    ),

  exportBackupJson: () =>
    runLocal<{ filename: string; json: string; exportedAt: string }>(() =>
      localStore.exportBackupJson(memoryToken)
    ),

  importBackupJson: (rawJson: string) =>
    runLocal<{ ok: boolean; assessmentCount: number; announcementCount: number }>(() =>
      localStore.importBackupJson(memoryToken, rawJson)
    ),

  validateAssessment: (
    assessmentId: number,
    body: { validationStatus: ValidationStatus; validatorNote: string }
  ) =>
    runLocal<{ ok: boolean }>(() => localStore.validateAssessment(memoryToken, assessmentId, body)),

  getSchedule: () =>
    runLocal<{
      quarters: QuarterRecord[];
      milestones: MilestoneRecord[];
      reminders: ReminderRecord[];
    }>(() => localStore.getSchedule(memoryToken)),

  updateQuarter: (
    code: QuarterCode,
    body: { status?: QuarterStatus; deadlineDate?: string }
  ) =>
    runLocal<{ quarters: QuarterRecord[] }>(() =>
      localStore.updateQuarter(memoryToken, code, body)
    ),

  updateMilestone: (
    id: number,
    body: {
      scheduleDate?: string;
      pic?: string;
      status?: QuarterStatus;
      quarterCode?: QuarterCode;
    }
  ) =>
    runLocal<{ milestone: MilestoneRecord }>(() =>
      localStore.updateMilestone(memoryToken, id, body)
    ),

  createReminder: (body: {
    quarterCode: QuarterCode;
    targetArea: string;
    remindDate: string;
    messageText: string;
  }) => runLocal<{ reminder: ReminderRecord }>(() => localStore.createReminder(memoryToken, body)),

  deleteReminder: (id: number) =>
    runLocal<{ ok: boolean }>(() => localStore.deleteReminder(memoryToken, id)),

  getPublicAnnouncements: () =>
    runLocal<{ announcements: AnnouncementRecord[] }>(() => localStore.getPublicAnnouncements()),

  getAnnouncements: () =>
    runLocal<{ announcements: AnnouncementRecord[] }>(() => localStore.getAnnouncements(memoryToken)),

  createAnnouncement: (body: {
    scopeCode?: AnnouncementScope;
    tag?: string;
    text: string;
    isUrgent?: boolean;
  }) =>
    runLocal<{ announcement: AnnouncementRecord }>(() =>
      localStore.createAnnouncement(memoryToken, body)
    ),

  updateAnnouncement: (
    id: number,
    body: {
      scopeCode?: AnnouncementScope;
      tag?: string;
      text?: string;
      isUrgent?: boolean;
      isActive?: boolean;
    }
  ) =>
    runLocal<{ announcement: AnnouncementRecord }>(() =>
      localStore.updateAnnouncement(memoryToken, id, body)
    ),

  deleteAnnouncement: (id: number) =>
    runLocal<{ ok: boolean }>(() => localStore.deleteAnnouncement(memoryToken, id)),

  getQuarterlyReports: () =>
    runLocal<{ reports: QuarterlyReportRow[] }>(() => localStore.getQuarterlyReports(memoryToken)),

  getQuarterlyReportDetail: (quarterCode: QuarterCode) =>
    runLocal<QuarterlyReportDetail>(() =>
      localStore.getQuarterlyReportDetail(memoryToken, quarterCode)
    ),

  getSettings: () => runLocal<SettingsPayload>(() => localStore.getSettings(memoryToken)),

  getWeightsInfo: () =>
    runLocal<{
      areas: AreaDefinition[];
      weightHasil: number;
      hasilMode: 'auto' | 'manual';
      formulaNote: string;
    }>(() => localStore.getWeightsInfo(memoryToken)),

  updatePin: (body: { code: LoginTargetCode; newPin: string }) =>
    runLocal<{ ok: boolean; pins: PinAccountSummary[] }>(() =>
      localStore.updatePin(memoryToken, body)
    ),

  updateWeights: (body: {
    areas: Array<{ code: AreaCode; weightPengungkit: number; weightReform: number }>;
    weightHasil: number;
    hasilMode: 'auto' | 'manual';
    quarters?: Array<{
      code: QuarterCode;
      manualHasilBersih: number;
      manualHasilLayanan: number;
    }>;
  }) =>
    runLocal<{ ok: boolean; settings: SettingsPayload }>(() =>
      localStore.updateWeights(memoryToken, body)
    ),

  resetWeights: () =>
    runLocal<{ ok: boolean; settings: SettingsPayload }>(() =>
      localStore.resetWeights(memoryToken)
    ),
};
