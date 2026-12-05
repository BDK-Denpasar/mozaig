import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ApiError, mozaigApi } from '../lib/api';
import { isApproverRole } from '../types/mozaig';
import type { AnnouncementRecord, AnnouncementScope, SessionUser } from '../types/mozaig';

const SCOPE_OPTIONS: Array<{ value: AnnouncementScope; label: string }> = [
  { value: 'GLOBAL', label: 'Umum (Resmi BDK Denpasar)' },
  { value: 'AREA_1', label: 'Area I · Manajemen Perubahan' },
  { value: 'AREA_2', label: 'Area II · Penataan Tatalaksana' },
  { value: 'AREA_3', label: 'Area III · SDM Aparatur' },
  { value: 'AREA_4', label: 'Area IV · Akuntabilitas Kinerja' },
  { value: 'AREA_5', label: 'Area V · Penguatan Pengawasan' },
  { value: 'AREA_6', label: 'Area VI · Pelayanan Publik' },
];

interface AnnouncementManagerModalProps {
  user: SessionUser;
  announcements: AnnouncementRecord[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onUnauthorized: () => void;
}

export function AnnouncementManagerModal({
  user,
  announcements,
  onClose,
  onRefresh,
  onUnauthorized,
}: AnnouncementManagerModalProps) {
  const isAdmin = isApproverRole(user.role);
  const defaultScope: AnnouncementScope = isAdmin
    ? 'GLOBAL'
    : (user.areaCode as AnnouncementScope);
  const defaultTag = isAdmin ? 'Info Resmi' : `Area ${user.areaRoman}`;

  const [editingId, setEditingId] = useState<number | null>(null);
  const [scopeCode, setScopeCode] = useState<AnnouncementScope>(defaultScope);
  const [tag, setTag] = useState(defaultTag);
  const [text, setText] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setScopeCode(defaultScope);
    setTag(defaultTag);
    setText('');
    setIsUrgent(false);
  };

  const handleStartEdit = (item: AnnouncementRecord) => {
    if (!item.canEdit) return;
    setEditingId(item.id);
    setScopeCode(item.scopeCode);
    setTag(item.tag);
    setText(item.text);
    setIsUrgent(item.isUrgent);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 5) {
      setErrorMsg('Isi pengumuman minimal 5 karakter.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (editingId !== null) {
        await mozaigApi.updateAnnouncement(editingId, {
          scopeCode: isAdmin ? scopeCode : undefined,
          tag: tag.trim() || defaultTag,
          text: cleaned,
          isUrgent,
        });
        setSuccessMsg('Pengumuman berhasil diperbarui dan langsung tampil berjalan.');
      } else {
        await mozaigApi.createAnnouncement({
          scopeCode: isAdmin ? scopeCode : undefined,
          tag: tag.trim() || defaultTag,
          text: cleaned,
          isUrgent,
        });
        setSuccessMsg('Pengumuman baru berhasil ditambahkan.');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengumuman.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: AnnouncementRecord) => {
    if (!item.canEdit) return;
    setBusyId(item.id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await mozaigApi.updateAnnouncement(item.id, { isActive: !item.isActive });
      await onRefresh();
      setSuccessMsg(
        !item.isActive ? 'Pengumuman diaktifkan di teks berjalan.' : 'Pengumuman disembunyikan.'
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status pengumuman.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setBusyId(id);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await mozaigApi.deleteAnnouncement(id);
      if (editingId === id) resetForm();
      setConfirmDeleteId(null);
      await onRefresh();
      setSuccessMsg('Pengumuman berhasil dihapus.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus pengumuman.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ann-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-[#CFE0D6] border-t-4 border-t-[#D4AF37] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-emerald-900 via-[#0A5A2E] to-teal-800 text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#D4AF37]/20 border border-[#F4E3A1]/70 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4 text-[#F4E3A1]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="ann-modal-title"
                className="text-base font-extrabold font-display leading-tight truncate"
              >
                Kelola Pengumuman Berjalan
              </h2>
              <p className="text-[11px] text-emerald-100/90 truncate mt-0.5">
                {isAdmin
                  ? 'Akses Ketua Tim ZI / Admin: dapat menambah & mengedit semua pengumuman.'
                  : `Akses Koordinator Area ${user.areaRoman}: dapat menambah & mengedit pengumuman Area ${user.areaRoman}.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela pengumuman"
            className="p-2 rounded-lg text-emerald-100 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#FDF2F2] border border-[#D32F2F]/40 px-4 py-2.5 text-xs text-[#9F1D1D] flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="rounded-xl bg-[#ECF9F0] border border-[#1E9E4A]/40 px-4 py-2.5 text-xs text-[#0A5A2E] flex items-center gap-2 font-medium"
            >
              <CheckCircle2 className="w-4 h-4 text-[#1E9E4A] shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Create / Edit Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl bg-[#F4F9F6] border border-[#D4E2D9] p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold font-display text-[#0A3A24] uppercase tracking-wider">
                {editingId !== null
                  ? 'Edit Pengumuman'
                  : isAdmin
                    ? 'Tambah Pengumuman Baru'
                    : `Tambah Pengumuman Area ${user.areaRoman}`}
              </p>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-[#0E7A3E] hover:underline cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {isAdmin ? (
                <div>
                  <label
                    htmlFor="ann-scope"
                    className="block text-[11.5px] font-semibold text-[#1A1A1A] mb-1"
                  >
                    Cakupan / Pemilik
                  </label>
                  <select
                    id="ann-scope"
                    value={scopeCode}
                    onChange={(e) => setScopeCode(e.target.value as AnnouncementScope)}
                    className="w-full h-10 px-3 rounded-lg border border-[#C6D6CC] bg-white text-xs text-[#1A1A1A] focus:outline-none focus:border-[#0E7A3E]"
                  >
                    {SCOPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#1A1A1A] mb-1">
                    Pemilik Area
                  </label>
                  <div className="h-10 px-3 rounded-lg border border-[#D4E2D9] bg-[#EAF2ED] text-xs font-semibold text-[#0A5A2E] flex items-center truncate">
                    Area {user.areaRoman} · {user.areaName}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="ann-tag"
                  className="block text-[11.5px] font-semibold text-[#1A1A1A] mb-1"
                >
                  Label Singkat (maks. 24 karakter)
                </label>
                <input
                  id="ann-tag"
                  type="text"
                  maxLength={24}
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder={defaultTag}
                  className="w-full h-10 px-3 rounded-lg border border-[#C6D6CC] bg-white text-xs text-[#1A1A1A] focus:outline-none focus:border-[#0E7A3E]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="ann-text"
                  className="block text-[11.5px] font-semibold text-[#1A1A1A]"
                >
                  Teks Pengumuman Berjalan
                </label>
                <span className="text-[11px] font-mono text-[#5A5A5A] tabular-nums">
                  {text.length}/280
                </span>
              </div>
              <textarea
                id="ann-text"
                rows={2}
                required
                minLength={5}
                maxLength={280}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Contoh: Rapat evaluasi kelengkapan LKE Area II dilaksanakan hari Jumat pukul 09.00 WITA."
                className="w-full px-3 py-2 rounded-lg border border-[#C6D6CC] bg-white text-xs sm:text-[13px] text-[#1A1A1A] focus:outline-none focus:border-[#0E7A3E] resize-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#1A1A1A] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isUrgent}
                  onChange={(e) => setIsUrgent(e.target.checked)}
                  className="w-4 h-4 accent-[#0E7A3E] rounded cursor-pointer"
                />
                <span>Tandai sebagai pengumuman penting / prioritas</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0E7A3E] to-[#0A5A2E] hover:from-[#0A5A2E] hover:to-emerald-950 disabled:opacity-60 text-white text-xs font-semibold shadow-xs cursor-pointer whitespace-nowrap"
              >
                {editingId !== null ? (
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {saving
                    ? 'Menyimpan...'
                    : editingId !== null
                      ? 'Simpan Perubahan'
                      : 'Tambahkan'}
                </span>
              </button>
            </div>
          </form>

          {/* List of Existing Announcements */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold font-display text-[#0A3A24] uppercase tracking-wider">
                Daftar Pengumuman ({announcements.length})
              </h3>
              <span className="text-[11px] text-[#5A5A5A]">
                Yang berstatus <strong>Aktif</strong> tampil di Beranda &amp; halaman depan
              </span>
            </div>

            {announcements.length === 0 ? (
              <p className="text-xs text-[#5A5A5A] text-center py-6 rounded-xl border border-dashed border-[#C6D6CC]">
                Belum ada pengumuman tersimpan.
              </p>
            ) : (
              <div className="space-y-2">
                {announcements.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      !item.isActive
                        ? 'bg-[#F5F7F6] border-[#DCE4DF] opacity-75'
                        : item.canEdit
                          ? 'bg-white border-[#CFE0D6]'
                          : 'bg-[#FAFDFB] border-[#E1ECE5]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                              item.isUrgent
                                ? 'bg-[#FDF0F0] text-[#9F1D1D] border-[#E7B5B5]'
                                : 'bg-[#F8F0D6] text-[#7A5B08] border-[#DFC77B]'
                            }`}
                          >
                            {item.tag}
                          </span>
                          <span className="text-[10.5px] font-semibold text-[#0A5A2E]">
                            {item.scopeLabel}
                          </span>
                          {!item.isActive && (
                            <span className="text-[10px] font-semibold text-[#5A5A5A] bg-[#E5ECE7] px-1.5 py-0.5 rounded">
                              Disembunyikan
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-[13px] text-[#1A1A1A] leading-relaxed">
                          {item.text}
                        </p>
                        <p className="text-[10.5px] text-[#5A5A5A]">
                          Diperbarui oleh <span className="font-medium">{item.updatedBy}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                        {item.canEdit ? (
                          confirmDeleteId === item.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => void handleDelete(item.id)}
                                className="px-2.5 py-1 rounded-lg bg-[#D32F2F] hover:bg-red-800 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg bg-[#EDF2EE] text-[#1A1A1A] text-[11px] font-medium cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => void handleToggleActive(item)}
                                title={
                                  item.isActive
                                    ? 'Sembunyikan dari teks berjalan'
                                    : 'Tampilkan di teks berjalan'
                                }
                                className="p-1.5 rounded-lg border border-[#D4E2D9] hover:bg-[#ECF5EF] text-[#0A5A2E] cursor-pointer"
                              >
                                {item.isActive ? (
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5 text-[#5A5A5A]" aria-hidden="true" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(item)}
                                title="Edit pengumuman"
                                className="p-1.5 rounded-lg border border-[#C9A227]/60 bg-[#FCF9EF] hover:bg-[#F6ECCB] text-[#7A5B08] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                title="Hapus pengumuman"
                                className="p-1.5 rounded-lg border border-[#E7B5B5] hover:bg-[#FDF0F0] text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </>
                          )
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EEF4F0] text-[10.5px] text-[#5A5A5A]"
                            title="Hanya dapat diubah oleh pemilik area atau Ketua Tim ZI"
                          >
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>Terkunci</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Close */}
        <div className="px-5 py-3 bg-[#F4F8F5] border-t border-[#D8E1DB] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white border border-[#0E7A3E] text-[#0A5A2E] hover:bg-[#ECF5EF] text-xs font-semibold cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
