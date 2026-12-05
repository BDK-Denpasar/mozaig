import { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import { ApiError, mozaigApi } from '../lib/api';
import { formatDateTimeId } from '../lib/format';
import type { AreaCode, QuarterCode, QuarterLockRecord } from '../types/mozaig';

const QUARTER_LABELS: Record<QuarterCode, string> = {
  TW1: 'TW I',
  TW2: 'TW II',
  TW3: 'TW III',
  TW4: 'TW IV',
};

interface ApprovalInboxCardProps {
  locks: QuarterLockRecord[];
  onRefresh: () => Promise<void>;
  onOpenArea?: (areaCode: AreaCode, quarter: QuarterCode) => void;
  onUnauthorized: () => void;
  compact?: boolean;
}

export function ApprovalInboxCard({
  locks,
  onRefresh,
  onOpenArea,
  onUnauthorized,
  compact = false,
}: ApprovalInboxCardProps) {
  const pending = locks.filter((l) => l.status === 'unlock_requested');
  const unlocked = locks.filter((l) => l.status === 'unlocked');

  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (pending.length === 0 && unlocked.length === 0) {
    return null;
  }

  const keyOf = (l: QuarterLockRecord) => `${l.areaCode}::${l.quarterCode}`;

  const handleDecision = async (
    lock: QuarterLockRecord,
    decision: 'approve' | 'reject'
  ) => {
    const k = keyOf(lock);
    const note = (notes[k] ?? '').trim();
    if (decision === 'reject' && note.length < 4) {
      setFeedback({
        type: 'err',
        text: `Tuliskan catatan singkat alasan penolakan untuk Area ${lock.areaRoman} (${QUARTER_LABELS[lock.quarterCode]}).`,
      });
      return;
    }
    setBusyKey(k);
    setFeedback(null);
    try {
      await mozaigApi.reviewQuarterUnlock(lock.areaCode, lock.quarterCode, decision, note);
      setNotes((prev) => {
        const next = { ...prev };
        delete next[k];
        return next;
      });
      setFeedback({
        type: 'ok',
        text:
          decision === 'approve'
            ? `Kunci ${QUARTER_LABELS[lock.quarterCode]} Area ${lock.areaRoman} dibuka untuk revisi.`
            : `Pengajuan edit ${QUARTER_LABELS[lock.quarterCode]} Area ${lock.areaRoman} ditolak; status tetap terkunci.`,
      });
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memproses persetujuan.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRelock = async (lock: QuarterLockRecord) => {
    const k = keyOf(lock);
    setBusyKey(k);
    setFeedback(null);
    try {
      await mozaigApi.relockAreaQuarter(
        lock.areaCode,
        lock.quarterCode,
        (notes[k] ?? '').trim() || undefined
      );
      setFeedback({
        type: 'ok',
        text: `${QUARTER_LABELS[lock.quarterCode]} Area ${lock.areaRoman} dikunci kembali.`,
      });
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunci kembali.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section
      aria-label="Persetujuan Buka Kunci Triwulan"
      className="mozaig-surface rounded-2xl border border-[#D4AF37]/75 bg-gradient-to-br from-[#FFFDF5] via-white to-[#F3F9F5] overflow-hidden"
    >
      <div
        className={`border-b border-[#EAD99A]/70 bg-gradient-to-r from-[#FDF6DC] to-[#F3F8F5] flex flex-wrap items-center justify-between gap-2 ${
          compact ? 'px-4 py-3' : 'px-5 py-3.5 sm:px-6'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#0A5A2E] text-[#F4E3A1] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-[15px] font-bold text-[#0A3A24] leading-snug">
              Persetujuan Izin Edit Triwulan (Sekretaris / Ketua Tim ZI)
            </h2>
            <p className="text-[11.5px] text-[#5A5A5A]">
              {pending.length > 0
                ? `${pending.length} pengajuan menunggu keputusan`
                : 'Tidak ada pengajuan baru'}
              {unlocked.length > 0 ? ` · ${unlocked.length} area sedang terbuka untuk revisi` : ''}
            </p>
          </div>
        </div>
        {pending.length > 0 && (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8A5A00] bg-[#FEF3C7] border border-[#E5C158] px-2.5 py-1 rounded-md tabular-nums">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            {pending.length} Menunggu Approval
          </span>
        )}
      </div>

      <div className={compact ? 'p-4 space-y-3' : 'p-4 sm:p-5 space-y-3'}>
        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 border ${
              feedback.type === 'ok'
                ? 'bg-[#E6F3EB] border-[#9ECBB1] text-[#0A5A2E]'
                : 'bg-red-50 border-red-200 text-[#B71C1C]'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
        )}

        {pending.map((lock) => {
          const k = keyOf(lock);
          const isBusy = busyKey === k;
          return (
            <div
              key={k}
              className="rounded-xl border border-[#E5C158]/80 bg-white p-3.5 sm:p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#0A5A2E] text-[#F4E3A1]">
                      {QUARTER_LABELS[lock.quarterCode]}
                    </span>
                    <p className="text-sm font-bold text-[#0A3A24]">
                      Area {lock.areaRoman} — {lock.areaName}
                    </p>
                  </div>
                  <p className="text-[11.5px] text-[#5A5A5A] mt-1">
                    Diajukan oleh{' '}
                    <strong className="text-[#1A1A1A]">
                      {lock.unlockRequestedBy || 'Koordinator'}
                    </strong>{' '}
                    · {formatDateTimeId(lock.unlockRequestedAt)}
                  </p>
                </div>
                {onOpenArea && (
                  <button
                    type="button"
                    onClick={() => onOpenArea(lock.areaCode, lock.quarterCode)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0E7A3E] hover:text-[#0A5A2E] cursor-pointer whitespace-nowrap"
                  >
                    Tinjau Form
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="rounded-lg bg-[#FFFBEB] border border-[#F3E1A5] px-3 py-2 text-xs text-[#3F3515]">
                <span className="font-semibold text-[#8A5A00]">Alasan pengajuan: </span>
                {lock.unlockReason}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  maxLength={240}
                  value={notes[k] ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [k]: e.target.value }))}
                  placeholder="Catatan persetujuan / alasan penolakan (wajib jika menolak)..."
                  className="flex-1 h-9 px-3 rounded-lg border border-[#C6D6CC] bg-white text-xs text-[#1A1A1A] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7A3E] focus:ring-2 focus:ring-[#0E7A3E]/15"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDecision(lock, 'approve')}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0E7A3E] hover:bg-[#0A5A2E] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                    {isBusy ? 'Memproses...' : 'Setujui (Buka Kunci)'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDecision(lock, 'reject')}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-white border border-red-300 text-[#B71C1C] hover:bg-red-50 disabled:opacity-50 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Tolak
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {unlocked.length > 0 && (
          <div className="space-y-2 pt-1">
            {unlocked.map((lock) => {
              const k = keyOf(lock);
              const isBusy = busyKey === k;
              return (
                <div
                  key={k}
                  className="rounded-xl border border-[#B5D6C3] bg-[#F2F9F5] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] font-bold text-[#0A5A2E] mr-2">
                      {QUARTER_LABELS[lock.quarterCode]}
                    </span>
                    <span className="font-semibold text-[#0A3A24]">
                      Area {lock.areaRoman} ({lock.areaName})
                    </span>
                    <span className="text-[#4E5E55]">
                      {' '}
                      — Dibuka oleh {lock.reviewedBy || 'Tim ZI'} ({lock.reviewedByRole || 'Approver'})
                      {lock.reviewNote ? ` · "${lock.reviewNote}"` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {onOpenArea && (
                      <button
                        type="button"
                        onClick={() => onOpenArea(lock.areaCode, lock.quarterCode)}
                        className="text-xs font-semibold text-[#0E7A3E] hover:underline cursor-pointer"
                      >
                        Lihat
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRelock(lock)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#0E7A3E]/50 text-[#0A5A2E] hover:bg-[#E6F3EB] disabled:opacity-50 text-[11px] font-semibold cursor-pointer"
                    >
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      {isBusy ? 'Mengunci...' : 'Kunci Kembali'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
