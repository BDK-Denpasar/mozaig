import type { Sheet, SheetData } from 'write-excel-file/browser';
import {
  formatDateTimeId,
  formatNumberId,
  formatPct,
  indicatorStatusLabel,
  validationStatusLabel,
} from './format';
import { scoreToGrade } from './localStore';
import {
  isApproverRole,
  type QuarterLockStatus,
  type QuarterlyReportDetail,
  type SessionUser,
  type WbbmReqStatus,
} from '../types/mozaig';

const OFFICE_ADDRESS =
  'Jl. Bukit Tinggi, Beringkit, Mengwitani, Kec. Mengwi, Badung, Bali 80351';

export function lockStatusLabel(status: QuarterLockStatus): string {
  switch (status) {
    case 'submitted':
      return 'Terkunci (Final)';
    case 'unlock_requested':
      return 'Menunggu Approval Edit';
    case 'unlocked':
      return 'Dibuka Kunci (Revisi)';
    default:
      return 'Draf (Terbuka)';
  }
}

function wbbmStatusText(status: WbbmReqStatus): string {
  if (status === 'terpenuhi') return 'Terpenuhi';
  if (status === 'proses') return 'Dalam Proses';
  return 'Perlu Perhatian';
}

function formatWitaStamp(): string {
  try {
    const fmt = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Makassar',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${fmt.format(new Date())} WITA`;
  } catch {
    return new Date().toLocaleString('id-ID');
  }
}

function formatWitaDateOnly(): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Makassar',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return new Date().toLocaleDateString('id-ID');
  }
}

function buildFileSlug(detail: QuarterlyReportDetail, user: SessionUser, ext: 'xlsx' | 'pdf'): string {
  const scopePart = detail.restrictedToArea ? `_Area_${user.areaRoman}` : '_Semua_Area';
  return `MOZAIG_Arsip_${detail.quarter.code}_${detail.quarter.year}${scopePart}_BDK_Denpasar.${ext}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}

export function downloadJsonFile(json: string, filename: string): void {
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, filename);
}

/**
 * Multi-sheet official Excel (.xlsx) archive per quarter for BDK Denpasar Zona Integritas
 */
export async function exportQuarterToExcel(
  detail: QuarterlyReportDetail,
  user: SessionUser
): Promise<string> {
  const mod = await import('write-excel-file/browser');
  const writeXlsxFile = mod.default;

  const printedAt = formatWitaStamp();
  const lockMap = new Map(detail.locks.map((l) => [l.areaCode, l]));
  const isExec = isApproverRole(user.role);

  const headerCell = (value: string) => ({
    value,
    type: String,
    fontWeight: 'bold' as const,
    textColor: '#FFFFFF',
    backgroundColor: '#0A5A2E',
    borderColor: '#C9A227',
    borderStyle: 'thin' as const,
    align: 'center' as const,
    alignVertical: 'center' as const,
    wrap: true,
    height: 26,
  });

  const bodyBorder = {
    borderColor: '#CFE0D6',
    borderStyle: 'thin' as const,
    alignVertical: 'top' as const,
    wrap: true,
  };

  // --- Sheet 1: Ringkasan LKE ---
  const summaryData: SheetData = [
    [
      {
        value: 'KEMENTERIAN AGAMA RI — BALAI DIKLAT KEAGAMAAN DENPASAR',
        type: String,
        fontWeight: 'bold',
        fontSize: 13,
        textColor: '#FFFFFF',
        backgroundColor: '#0A5A2E',
        columnSpan: 9,
        align: 'center',
        alignVertical: 'center',
        height: 28,
      },
      null, null, null, null, null, null, null, null,
    ],
    [
      {
        value: `ARSIP BUKTI SELF-ASSESSMENT ZONA INTEGRITAS (MOZAIG) — ${detail.quarter.label} (${detail.quarter.period})`,
        type: String,
        fontWeight: 'bold',
        fontSize: 11,
        textColor: '#0A3A24',
        backgroundColor: '#F4E3A1',
        columnSpan: 9,
        align: 'center',
        alignVertical: 'center',
        height: 22,
      },
      null, null, null, null, null, null, null, null,
    ],
    [
      {
        value: `Alamat: ${OFFICE_ADDRESS}  |  Diekspor: ${printedAt}  |  Oleh: ${user.fullName} (${user.areaName})`,
        type: String,
        fontSize: 9,
        fontStyle: 'italic',
        textColor: '#374151',
        columnSpan: 9,
        align: 'center',
      },
      null, null, null, null, null, null, null, null,
    ],
    [],
    [
      headerCell('Total Nilai LKE (/100)'),
      headerCell('Pengungkit (/60)'),
      headerCell('Reform (/30)'),
      headerCell('Hasil (/10)'),
      headerCell('Rata-rata % Pemenuhan'),
      headerCell('Rata-rata % Reform'),
      headerCell('Indikator Terisi'),
      headerCell('Tervalidasi'),
      headerCell('Perlu Revisi'),
    ],
    [
      { value: detail.totals.nilaiTotal, type: Number, format: '0.00', fontWeight: 'bold', fontSize: 12, textColor: '#0A5A2E', backgroundColor: '#F1F8F4', align: 'center', ...bodyBorder },
      { value: detail.totals.nilaiPengungkit, type: Number, format: '0.00', fontWeight: 'bold', textColor: '#0A5A2E', align: 'center', ...bodyBorder },
      { value: detail.totals.nilaiReform, type: Number, format: '0.00', fontWeight: 'bold', textColor: '#85660C', align: 'center', ...bodyBorder },
      { value: detail.totals.nilaiHasil, type: Number, format: '0.00', fontWeight: 'bold', textColor: '#0A5A2E', align: 'center', ...bodyBorder },
      { value: `${formatPct(detail.totals.avgPemenuhanPct)}`, type: String, align: 'center', ...bodyBorder },
      { value: `${formatPct(detail.totals.avgReformPct)}`, type: String, align: 'center', ...bodyBorder },
      { value: `${detail.totals.filledIndicators}/${detail.totals.totalIndicators}`, type: String, align: 'center', ...bodyBorder },
      { value: detail.totals.validatedCount, type: Number, align: 'center', ...bodyBorder },
      { value: detail.totals.revisiCount, type: Number, align: 'center', ...bodyBorder },
    ],
    [],
    [
      {
        value: `REKAPITULASI CAPAIAN 6 AREA PERUBAHAN — ${detail.quarter.label} ${detail.quarter.year}`,
        type: String,
        fontWeight: 'bold',
        textColor: '#0A5A2E',
        columnSpan: 9,
      },
      null, null, null, null, null, null, null, null,
    ],
    [
      headerCell('Area'),
      headerCell('Nama Area Perubahan'),
      headerCell('Terisi'),
      headerCell('% Pemenuhan'),
      headerCell('% Reform'),
      headerCell('Skor Pengungkit'),
      headerCell('Skor Reform'),
      headerCell('Total Area'),
      headerCell('Status Kunci TW'),
    ],
    ...detail.areas.map((a) => {
      const lock = lockMap.get(a.code);
      const isZero = a.filledCount === 0;
      const rowBg = isZero ? '#FDF2F2' : '#FFFFFF';
      return [
        { value: `Area ${a.roman}`, type: String, fontWeight: 'bold' as const, backgroundColor: rowBg, align: 'center' as const, ...bodyBorder },
        { value: a.name, type: String, backgroundColor: rowBg, ...bodyBorder },
        { value: `${a.filledCount}/${a.totalIndicators}`, type: String, backgroundColor: rowBg, align: 'center' as const, ...bodyBorder },
        { value: a.pemenuhanPct, type: Number, format: '0.0', backgroundColor: rowBg, align: 'right' as const, ...bodyBorder },
        { value: a.reformPct, type: Number, format: '0.0', backgroundColor: rowBg, align: 'right' as const, ...bodyBorder },
        { value: a.scorePengungkit, type: Number, format: '0.00', backgroundColor: rowBg, align: 'right' as const, ...bodyBorder },
        { value: a.scoreReform, type: Number, format: '0.00', backgroundColor: rowBg, align: 'right' as const, ...bodyBorder },
        { value: a.scoreTotalArea, type: Number, format: '0.00', fontWeight: 'bold' as const, backgroundColor: rowBg, align: 'right' as const, ...bodyBorder },
        { value: lock ? lockStatusLabel(lock.status) : 'Draf', type: String, backgroundColor: rowBg, align: 'center' as const, ...bodyBorder },
      ];
    }),
    [],
    [
      {
        value: 'Rumus Resmi LKE KemenPANRB: Pengungkit (maks. 60) + Reform (maks. 30) + Hasil (maks. 10) = Total 100. Budaya Kerja: BDK Denpasar BISA (Berbudaya · Inovatif · Sinergi · Akuntabel).',
        type: String,
        fontStyle: 'italic',
        fontSize: 9,
        textColor: '#4E5E55',
        columnSpan: 9,
      },
      null, null, null, null, null, null, null, null,
    ],
  ];

  // --- Sheet 2: Detail Indikator & Catatan Bukti ---
  const detailData: SheetData = [
    [
      {
        value: `RINCIAN INDIKATOR & CATATAN BUKTI — ${detail.quarter.label} (${detail.quarter.period})${detail.restrictedToArea ? ` · Khusus Area ${user.areaRoman}` : ' · 36 Indikator WBBM'}`,
        type: String,
        fontWeight: 'bold',
        fontSize: 11,
        textColor: '#FFFFFF',
        backgroundColor: '#0A5A2E',
        columnSpan: 13,
        align: 'left',
        alignVertical: 'center',
        height: 24,
      },
      null, null, null, null, null, null, null, null, null, null, null, null,
    ],
    [
      headerCell('Kode'),
      headerCell('Area'),
      headerCell('No'),
      headerCell('Indikator WBBM'),
      headerCell('Status'),
      headerCell('% Pemenuhan'),
      headerCell('% Reform'),
      headerCell('Mutu'),
      headerCell('Catatan Bukti Dukung (Teks)'),
      headerCell('Rencana Tindak Lanjut'),
      headerCell('Status Validasi'),
      headerCell('Catatan Validator'),
      headerCell('Diisi Oleh / Waktu'),
    ],
    ...detail.notes.map((n) => {
      const filled = n.status !== null;
      const grade = filled && n.status !== 'tidak_berlaku' ? scoreToGrade(n.score) : '-';
      const bg = !filled
        ? '#FDF2F2'
        : n.validationStatus === 'tervalidasi'
          ? '#F1F8F4'
          : n.validationStatus === 'revisi'
            ? '#FFF7ED'
            : '#FFFFFF';
      return [
        { value: n.indicatorId, type: String, fontWeight: 'bold' as const, backgroundColor: bg, align: 'center' as const, ...bodyBorder },
        { value: `Area ${n.areaRoman}`, type: String, backgroundColor: bg, align: 'center' as const, ...bodyBorder },
        { value: n.numberInArea, type: Number, backgroundColor: bg, align: 'center' as const, ...bodyBorder },
        { value: n.indicatorTitle, type: String, backgroundColor: bg, ...bodyBorder },
        { value: indicatorStatusLabel(n.status), type: String, backgroundColor: bg, align: 'center' as const, ...bodyBorder },
        { value: filled ? n.score : 0, type: Number, format: '0.0', backgroundColor: bg, align: 'right' as const, ...bodyBorder },
        { value: filled ? n.reformScore : 0, type: Number, format: '0.0', backgroundColor: bg, align: 'right' as const, ...bodyBorder },
        { value: grade, type: String, fontWeight: 'bold' as const, backgroundColor: bg, align: 'center' as const, ...bodyBorder },
        { value: n.evidenceNote || '-', type: String, backgroundColor: bg, ...bodyBorder },
        { value: n.followUpNote || '-', type: String, backgroundColor: bg, ...bodyBorder },
        { value: filled ? validationStatusLabel(n.validationStatus) : 'Belum Diisi', type: String, backgroundColor: bg, align: 'center' as const, ...bodyBorder },
        { value: n.validatorNote || '-', type: String, backgroundColor: bg, ...bodyBorder },
        {
          value: n.updatedBy
            ? `${n.updatedBy} (${n.updatedAt ? formatDateTimeId(n.updatedAt) : '-'})`
            : '-',
          type: String,
          backgroundColor: bg,
          ...bodyBorder,
        },
      ];
    }),
  ];

  // --- Sheet 3: Log Kunci & Approval TW ---
  const visibleLocks = detail.restrictedToArea
    ? detail.locks.filter((l) => l.areaCode === detail.restrictedToArea)
    : detail.locks;

  const lockData: SheetData = [
    [
      {
        value: `STATUS KUNCI 1x SUBMIT & APPROVAL EDIT — ${detail.quarter.label} (${detail.quarter.period})`,
        type: String,
        fontWeight: 'bold',
        fontSize: 11,
        textColor: '#FFFFFF',
        backgroundColor: '#0A5A2E',
        columnSpan: 8,
        alignVertical: 'center',
        height: 24,
      },
      null, null, null, null, null, null, null,
    ],
    [
      headerCell('Area'),
      headerCell('Status Kunci'),
      headerCell('Total Submit'),
      headerCell('Disubmit Oleh'),
      headerCell('Waktu Submit'),
      headerCell('Alasan Ajukan Edit'),
      headerCell('Approval Oleh'),
      headerCell('Catatan Approval'),
    ],
    ...visibleLocks.map((l) => [
      { value: `Area ${l.areaRoman} - ${l.areaName}`, type: String, fontWeight: 'bold' as const, ...bodyBorder },
      { value: lockStatusLabel(l.status), type: String, align: 'center' as const, ...bodyBorder },
      { value: l.submitCount, type: Number, align: 'center' as const, ...bodyBorder },
      { value: l.submittedBy || '-', type: String, ...bodyBorder },
      { value: l.submittedAt ? formatDateTimeId(l.submittedAt) : '-', type: String, ...bodyBorder },
      { value: l.unlockReason || '-', type: String, ...bodyBorder },
      {
        value: l.reviewedBy
          ? `${l.reviewedBy} (${l.reviewedByRole ?? 'Tim ZI'})`
          : '-',
        type: String,
        ...bodyBorder,
      },
      { value: l.reviewNote || '-', type: String, ...bodyBorder },
    ]),
  ];

  const sheets: Sheet<File | Blob | ArrayBuffer>[] = [
    {
      sheet: 'Ringkasan LKE',
      orientation: 'landscape',
      data: summaryData,
      columns: [
        { width: 12 },
        { width: 34 },
        { width: 11 },
        { width: 14 },
        { width: 12 },
        { width: 15 },
        { width: 13 },
        { width: 13 },
        { width: 24 },
      ],
    },
    {
      sheet: 'Detail Indikator',
      orientation: 'landscape',
      stickyRowsCount: 2,
      data: detailData,
      columns: [
        { width: 9 },
        { width: 10 },
        { width: 5 },
        { width: 38 },
        { width: 14 },
        { width: 13 },
        { width: 11 },
        { width: 7 },
        { width: 42 },
        { width: 34 },
        { width: 16 },
        { width: 30 },
        { width: 26 },
      ],
    },
    {
      sheet: 'Log Kunci & Approval',
      orientation: 'landscape',
      data: lockData,
      columns: [
        { width: 30 },
        { width: 22 },
        { width: 12 },
        { width: 24 },
        { width: 20 },
        { width: 30 },
        { width: 26 },
        { width: 30 },
      ],
    },
  ];

  if (isExec && detail.wbbmRequirements.length > 0) {
    const reqData: SheetData = [
      [
        {
          value: '6 PRASYARAT MUTLAK WBBM KEMENPANRB — BDK DENPASAR',
          type: String,
          fontWeight: 'bold',
          fontSize: 11,
          textColor: '#FFFFFF',
          backgroundColor: '#0A5A2E',
          columnSpan: 5,
          alignVertical: 'center',
          height: 24,
        },
        null, null, null, null,
      ],
      [
        headerCell('Prasyarat'),
        headerCell('Ambang Batas'),
        headerCell('Capaian Saat Ini'),
        headerCell('Status'),
        headerCell('Catatan'),
      ],
      ...detail.wbbmRequirements.map((r) => [
        { value: r.title, type: String, fontWeight: 'bold' as const, ...bodyBorder },
        { value: r.threshold, type: String, ...bodyBorder },
        { value: r.currentValue, type: String, ...bodyBorder },
        { value: wbbmStatusText(r.status), type: String, align: 'center' as const, ...bodyBorder },
        { value: r.note || '-', type: String, ...bodyBorder },
      ]),
    ];

    sheets.push({
      sheet: 'Prasyarat WBBM',
      orientation: 'landscape',
      data: reqData,
      columns: [
        { width: 28 },
        { width: 20 },
        { width: 28 },
        { width: 16 },
        { width: 46 },
      ],
    });
  }

  const fileName = buildFileSlug(detail, user, 'xlsx');
  const blob = await writeXlsxFile(sheets, {
    fontFamily: 'Calibri',
    fontSize: 10,
  }).toBlob();
  triggerBlobDownload(blob, fileName);
  return fileName;
}

/**
 * Official landscape A4 PDF audit archive per quarter for BDK Denpasar Zona Integritas
 */
export async function exportQuarterToPdf(
  detail: QuarterlyReportDetail,
  user: SessionUser
): Promise<string> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const printedAt = formatWitaStamp();
  const lockMap = new Map(detail.locks.map((l) => [l.areaCode, l]));
  const isExec = isApproverRole(user.role);

  // Official Kemenag Emerald + Gold Header Banner
  doc.setFillColor(10, 90, 46); // #0A5A2E
  doc.rect(0, 0, pageW, 24, 'F');
  doc.setFillColor(201, 162, 39); // #C9A227
  doc.rect(0, 24, pageW, 1.4, 'F');

  doc.setTextColor(244, 227, 161);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('KEMENTERIAN AGAMA REPUBLIK INDONESIA · BMBPSDM', marginX, 7.5);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('BALAI DIKLAT KEAGAMAAN DENPASAR — SISTEM MOZAIG', marginX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(230, 243, 235);
  doc.text(OFFICE_ADDRESS, marginX, 19.5);

  doc.setTextColor(244, 227, 161);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`${detail.quarter.label} · ${detail.quarter.year}`, pageW - marginX, 11, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(230, 243, 235);
  doc.text(`Dicetak: ${printedAt}`, pageW - marginX, 16, { align: 'right' });
  doc.text(`Oleh: ${user.fullName}`, pageW - marginX, 20, { align: 'right' });

  // Title strip
  let cursorY = 31;
  doc.setTextColor(10, 58, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `ARSIP BUKTI SELF-ASSESSMENT ZONA INTEGRITAS (WBK / WBBM) — ${detail.quarter.label} (${detail.quarter.period})`,
    marginX,
    cursorY
  );
  cursorY += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(78, 94, 85);
  doc.text(
    detail.restrictedToArea
      ? `Cakupan arsip: Rekap 6 Area + Rincian Bukti Khusus Area ${user.areaRoman} (${user.areaName}).`
      : 'Cakupan arsip: Rekap 6 Area Perubahan, 36 Indikator WBBM lengkap dengan catatan bukti, status kunci TW, dan 6 Prasyarat WBBM.',
    marginX,
    cursorY
  );

  // 4 KPI Score Cards
  cursorY += 4;
  const kpiGap = 4;
  const kpiW = (pageW - marginX * 2 - kpiGap * 4) / 5;
  const kpis = [
    { label: 'TOTAL NILAI LKE', value: `${formatNumberId(detail.totals.nilaiTotal)} / 100`, accent: [10, 90, 46] as [number, number, number] },
    { label: 'PENGUNGKIT (60)', value: `${formatNumberId(detail.totals.nilaiPengungkit)} (${formatPct(detail.totals.avgPemenuhanPct)})`, accent: [14, 122, 62] as [number, number, number] },
    { label: 'REFORM (30)', value: `${formatNumberId(detail.totals.nilaiReform)} (${formatPct(detail.totals.avgReformPct)})`, accent: [168, 130, 24] as [number, number, number] },
    { label: 'HASIL (10)', value: `${formatNumberId(detail.totals.nilaiHasil)} / 10`, accent: [15, 118, 110] as [number, number, number] },
    { label: 'KELENGKAPAN', value: `${detail.totals.filledIndicators}/${detail.totals.totalIndicators} Indikator`, accent: [10, 58, 36] as [number, number, number] },
  ];

  kpis.forEach((k, idx) => {
    const x = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(244, 248, 245);
    doc.setDrawColor(207, 224, 214);
    doc.roundedRect(x, cursorY, kpiW, 14, 1.8, 1.8, 'FD');
    doc.setFillColor(...k.accent);
    doc.rect(x, cursorY, kpiW, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(78, 94, 85);
    doc.text(k.label, x + 3, cursorY + 5.5);
    doc.setFontSize(10.2);
    doc.setTextColor(...k.accent);
    doc.text(k.value, x + 3, cursorY + 11.2);
  });

  cursorY += 19;

  // Table 1: Rekap 6 Area + Status Kunci
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(10, 90, 46);
  doc.text('A. Rekapitulasi Capaian 6 Area Perubahan & Status Kunci Triwulan', marginX, cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    head: [[
      'Area',
      'Nama Area Perubahan',
      'Terisi',
      '% Pemenuhan',
      '% Reform',
      'Pengungkit',
      'Reform',
      'Total Area',
      'Status Kunci TW',
      'Disubmit Oleh',
    ]],
    body: detail.areas.map((a) => {
      const lock = lockMap.get(a.code);
      return [
        `Area ${a.roman}`,
        a.name,
        `${a.filledCount}/${a.totalIndicators}`,
        formatPct(a.pemenuhanPct),
        formatPct(a.reformPct),
        `${formatNumberId(a.scorePengungkit)}/${formatNumberId(a.weightPengungkit, 1)}`,
        `${formatNumberId(a.scoreReform)}/${formatNumberId(a.weightReform, 1)}`,
        `${formatNumberId(a.scoreTotalArea)}/${formatNumberId(a.maxTotalArea, 1)}`,
        lock ? lockStatusLabel(lock.status) : 'Draf',
        lock?.submittedBy ? `${lock.submittedBy}` : '-',
      ];
    }),
    theme: 'grid',
    headStyles: {
      fillColor: [10, 90, 46],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      lineColor: [201, 162, 39],
      lineWidth: 0.2,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [26, 26, 26],
      cellPadding: 2,
      lineColor: [207, 224, 214],
    },
    columnStyles: {
      0: { cellWidth: 16, fontStyle: 'bold', halign: 'center' },
      2: { halign: 'center', cellWidth: 15 },
      3: { halign: 'right', cellWidth: 20 },
      4: { halign: 'right', cellWidth: 17 },
      5: { halign: 'right', cellWidth: 22 },
      6: { halign: 'right', cellWidth: 19 },
      7: { halign: 'right', cellWidth: 21, fontStyle: 'bold' },
      8: { halign: 'center', cellWidth: 32 },
      9: { cellWidth: 36 },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const area = detail.areas[data.row.index];
        if (area && area.filledCount === 0) {
          data.cell.styles.fillColor = [253, 242, 242];
        }
      }
    },
  });

  // Table 2: Rincian Indikator & Catatan Bukti
  const afterAreasY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 110;
  let indStartY = afterAreasY + 8;
  if (indStartY > pageH - 45) {
    doc.addPage();
    indStartY = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(10, 90, 46);
  doc.text(
    `B. Rincian Indikator, Nilai, Catatan Bukti & Validasi (${detail.notes.length} Indikator)`,
    marginX,
    indStartY
  );

  autoTable(doc, {
    startY: indStartY + 2.5,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [[
      'Kode',
      'Indikator WBBM',
      'Status',
      'Pem.',
      'Ref.',
      'Catatan Bukti Dukung (Teks)',
      'Tindak Lanjut',
      'Validasi',
      'Catatan Validator',
    ]],
    body: detail.notes.map((n) => {
      const filled = n.status !== null;
      return [
        n.indicatorId,
        `${n.indicatorTitle}`,
        indicatorStatusLabel(n.status),
        filled ? `${n.score}%` : '-',
        filled ? `${n.reformScore}%` : '-',
        n.evidenceNote || '-',
        n.followUpNote || '-',
        filled ? validationStatusLabel(n.validationStatus) : 'Belum',
        n.validatorNote || '-',
      ];
    }),
    theme: 'grid',
    headStyles: {
      fillColor: [10, 90, 46],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7,
      lineColor: [201, 162, 39],
      lineWidth: 0.2,
    },
    bodyStyles: {
      fontSize: 6.7,
      textColor: [26, 26, 26],
      cellPadding: 1.7,
      overflow: 'linebreak',
      lineColor: [207, 224, 214],
    },
    columnStyles: {
      0: { cellWidth: 13, fontStyle: 'bold', halign: 'center' },
      1: { cellWidth: 50 },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 11, halign: 'right' },
      4: { cellWidth: 11, halign: 'right' },
      5: { cellWidth: 62 },
      6: { cellWidth: 46 },
      7: { cellWidth: 18, halign: 'center' },
      8: { cellWidth: 46 },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const note = detail.notes[data.row.index];
        if (note && note.status === null) {
          data.cell.styles.fillColor = [253, 242, 242];
        } else if (note && note.validationStatus === 'tervalidasi') {
          data.cell.styles.fillColor = [241, 248, 244];
        } else if (note && note.validationStatus === 'revisi') {
          data.cell.styles.fillColor = [255, 247, 237];
        }
      }
    },
  });

  // Table 3 (Executive): 6 Prasyarat WBBM
  let currentY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
  if (isExec && detail.wbbmRequirements.length > 0) {
    if (currentY > pageH - 65) {
      doc.addPage();
      currentY = 16;
    } else {
      currentY += 8;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(10, 90, 46);
    doc.text('C. Ringkasan 6 Prasyarat Mutlak WBBM KemenPANRB', marginX, currentY);

    autoTable(doc, {
      startY: currentY + 2.5,
      margin: { left: marginX, right: marginX, bottom: 14 },
      head: [['Prasyarat', 'Ambang Batas', 'Capaian Saat Ini', 'Status', 'Catatan']],
      body: detail.wbbmRequirements.map((r) => [
        r.title,
        r.threshold,
        r.currentValue,
        wbbmStatusText(r.status),
        r.note || '-',
      ]),
      theme: 'grid',
      headStyles: {
        fillColor: [10, 90, 46],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.4,
      },
      bodyStyles: {
        fontSize: 7.2,
        cellPadding: 1.9,
        lineColor: [207, 224, 214],
      },
      columnStyles: {
        0: { cellWidth: 46, fontStyle: 'bold' },
        1: { cellWidth: 36 },
        2: { cellWidth: 48 },
        3: { cellWidth: 26, halign: 'center' },
      },
    });
    currentY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY + 40;
  }

  // Official Signature Block
  if (currentY > pageH - 42) {
    doc.addPage();
    currentY = 20;
  } else {
    currentY += 10;
  }

  const todayId = formatWitaDateOnly();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(26, 26, 26);

  const leftSigX = marginX + 35;
  const rightSigX = pageW - marginX - 55;

  doc.text('Mengetahui,', leftSigX, currentY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text('Ketua Tim Zona Integritas', leftSigX, currentY + 4.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.text('Balai Diklat Keagamaan Denpasar', leftSigX, currentY + 8.5, { align: 'center' });
  doc.text('( ........................................ )', leftSigX, currentY + 25, { align: 'center' });

  doc.text(`Badung, ${todayId}`, rightSigX, currentY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(
    isExec ? 'Sekretaris Tim Zona Integritas' : `Koordinator Area ${user.areaRoman}`,
    rightSigX,
    currentY + 4.5,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  doc.text(user.fullName, rightSigX, currentY + 21.5, { align: 'center' });
  doc.text('( ........................................ )', rightSigX, currentY + 25, { align: 'center' });

  // Page footers across all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(201, 162, 39);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageH - 9, pageW - marginX, pageH - 9);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(90, 90, 90);
    doc.text(
      'SISTEM MOZAIG · Balai Diklat Keagamaan Denpasar BISA (Berbudaya · Inovatif · Sinergi · Akuntabel)',
      marginX,
      pageH - 5
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`Halaman ${i} / ${pageCount}`, pageW - marginX, pageH - 5, { align: 'right' });
  }

  const fileName = buildFileSlug(detail, user, 'pdf');
  doc.save(fileName);
  return fileName;
}
