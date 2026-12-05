import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Clock, Megaphone, Pause, Pencil, Play } from 'lucide-react';

export interface TickerItem {
  id: string;
  tag?: string;
  text: string;
  urgent?: boolean;
}

interface AnnouncementTickerProps {
  items: TickerItem[];
  onManage?: () => void;
  manageLabel?: string;
}

// Very calm, leisurely constant physical reading speed (14 px/sec) — never races
// regardless of text length, screen width, or OS animation-duration settings.
const SPEED_PX_PER_SEC = 14;

function formatWitaDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Makassar',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString('id-ID');
  }
}

function formatWitaTime(date: Date): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Makassar',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
      .format(date)
      .replace(/\./g, ':');
  } catch {
    return date.toTimeString().slice(0, 8);
  }
}

function WitaClock({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const dateLabel = formatWitaDate(now);
  const timeLabel = formatWitaTime(now);

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10.5px] text-emerald-50 tabular-nums min-w-0">
        <span className="truncate max-w-[115px]">{dateLabel}</span>
        <span className="text-[#D4AF37]" aria-hidden="true">
          ·
        </span>
        <span className="font-mono font-semibold text-[#F4E3A1] whitespace-nowrap">
          {timeLabel} WITA
        </span>
      </span>
    );
  }

  return (
    <>
      <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#123D29] whitespace-nowrap tabular-nums">
        <CalendarDays className="w-3.5 h-3.5 text-[#85660C] shrink-0" aria-hidden="true" />
        <span>{dateLabel}</span>
      </div>
      <span className="h-3.5 w-px bg-[#C9A227]/35" aria-hidden="true" />
      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-900 text-[#F4E3A1] text-[11px] font-mono font-semibold whitespace-nowrap border border-[#D4AF37]/60 tabular-nums">
        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>{timeLabel}</span>
        <span className="text-[9.5px] font-sans font-semibold text-emerald-100">WITA</span>
      </div>
    </>
  );
}

export function AnnouncementTicker({
  items,
  onManage,
  manageLabel = 'Edit',
}: AnnouncementTickerProps) {
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const hoveredRef = useRef(false);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstCopyRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef(0);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    if (items.length === 0) return;

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      const track = trackRef.current;
      const firstCopy = firstCopyRef.current;

      if (track && firstCopy && !pausedRef.current && !hoveredRef.current) {
        const loopWidth = firstCopy.offsetWidth;
        if (loopWidth > 0) {
          offsetRef.current += SPEED_PX_PER_SEC * dt;
          if (offsetRef.current >= loopWidth) {
            offsetRef.current -= loopWidth;
          }
          track.style.transform = `translate3d(-${offsetRef.current.toFixed(2)}px, 0, 0)`;
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [items]);

  const effectiveItems: TickerItem[] =
    items.length > 0
      ? items
      : [
          {
            id: 'empty-info',
            tag: 'Info',
            text: 'Belum ada pengumuman aktif saat ini. Klik tombol Edit untuk menambahkan pengumuman.',
          },
        ];

  const renderSequence = (copyKey: string, attachRef: boolean) => (
    <div
      key={copyKey}
      ref={attachRef ? firstCopyRef : undefined}
      className="flex items-center shrink-0"
    >
      {effectiveItems.map((item) => (
        <span
          key={`${copyKey}-${item.id}`}
          className="inline-flex items-center gap-2.5 text-xs sm:text-[13px] whitespace-nowrap pr-14"
        >
          {item.tag && (
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase border ${
                item.urgent
                  ? 'bg-[#FDF0F0] text-[#9F1D1D] border-[#E7B5B5]'
                  : 'bg-[#F8F0D6] text-[#7A5B08] border-[#DFC77B]'
              }`}
            >
              {item.tag}
            </span>
          )}
          <span
            className={
              item.urgent
                ? 'font-semibold text-[#7F1D1D]'
                : 'font-medium text-[#123D29]'
            }
          >
            {item.text}
          </span>
          <span className="text-[#C9A227]/85 text-[10px] ml-4" aria-hidden="true">
            ◆
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <section
      aria-label="Pengumuman berjalan dan tanggal waktu WITA"
      className="rounded-xl bg-gradient-to-r from-[#FCF9F0] via-white to-[#F2F8F4] border border-[#D4AF37]/65 shadow-[0_3px_14px_-6px_rgba(6,78,59,0.12)] overflow-hidden"
    >
      <div className="flex flex-col md:flex-row md:items-stretch">
        {/* Left Official Badge */}
        <div className="flex items-center justify-between md:justify-start bg-gradient-to-r from-emerald-900 to-[#0A5A2E] border-b md:border-b-0 md:border-r border-[#D4AF37]/70 px-3.5 py-2 shrink-0 gap-2">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-[#D4AF37]/20 border border-[#F4E3A1]/70 flex items-center justify-center shrink-0">
              <Megaphone className="w-3.5 h-3.5 text-[#F4E3A1]" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-extrabold font-display tracking-[0.11em] text-[#F4E3A1] uppercase whitespace-nowrap">
              Pengumuman
            </span>
          </div>

          {/* Mobile inline date/time + pause + edit */}
          <div className="flex md:hidden items-center gap-1.5 min-w-0">
            <WitaClock compact />
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Lanjutkan pengumuman' : 'Jeda pengumuman'}
              className="w-6 h-6 rounded bg-white/10 border border-[#D4AF37]/50 flex items-center justify-center text-[#F4E3A1] cursor-pointer shrink-0"
            >
              {paused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
            </button>
            {onManage && (
              <button
                type="button"
                onClick={onManage}
                aria-label="Kelola pengumuman"
                className="inline-flex items-center gap-1 px-2 h-6 rounded bg-[#D4AF37]/25 border border-[#F4E3A1]/75 text-[10px] font-bold text-[#F4E3A1] cursor-pointer shrink-0"
              >
                <Pencil className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{manageLabel}</span>
              </button>
            )}
          </div>
        </div>

        {/* Center: Ultra-Calm Constant-Speed Pixel Scroller (14 px/sec) */}
        <div
          className="relative flex-1 min-w-0 flex items-center overflow-hidden py-2.5 px-2 select-none"
          onMouseEnter={() => {
            hoveredRef.current = true;
          }}
          onMouseLeave={() => {
            hoveredRef.current = false;
          }}
          onTouchStart={() => {
            hoveredRef.current = true;
          }}
          onTouchEnd={() => {
            hoveredRef.current = false;
          }}
          onTouchCancel={() => {
            hoveredRef.current = false;
          }}
        >
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-[#FCF9F0] to-transparent z-10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#F2F8F4] to-transparent z-10"
            aria-hidden="true"
          />

          <div
            ref={trackRef}
            className="flex w-max will-change-transform"
            role="marquee"
            aria-live="off"
          >
            {renderSequence('a', true)}
            {renderSequence('b', false)}
          </div>
        </div>

        {/* Right: Pause + Edit (when logged in) + Desktop Live Date & Time (WITA - Bali) */}
        <div className="hidden md:flex items-center gap-2 bg-gradient-to-r from-[#F2F8F4] to-[#E9F3ED] border-l border-[#D4E2D9] px-3 py-2 shrink-0">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Lanjutkan pengumuman berjalan' : 'Jeda pengumuman berjalan'}
            title={paused ? 'Lanjutkan teks berjalan' : 'Jeda teks berjalan'}
            className="w-6 h-6 rounded-md bg-white hover:bg-[#FCF9EF] border border-[#C9A227]/55 flex items-center justify-center text-[#0A5A2E] transition-colors cursor-pointer shrink-0 shadow-2xs"
          >
            {paused ? (
              <Play className="w-3 h-3" aria-hidden="true" />
            ) : (
              <Pause className="w-3 h-3" aria-hidden="true" />
            )}
          </button>
          {onManage && (
            <button
              type="button"
              onClick={onManage}
              title="Tambah atau edit pengumuman berjalan"
              className="inline-flex items-center gap-1 px-2.5 h-6 rounded-md bg-[#FCF8EA] hover:bg-[#F6ECCB] border border-[#C9A227]/70 text-[11px] font-bold text-[#7A5B08] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3 h-3" aria-hidden="true" />
              <span>{manageLabel}</span>
            </button>
          )}
          <span className="h-4 w-px bg-[#C9A227]/35" aria-hidden="true" />
          <WitaClock />
        </div>
      </div>
    </section>
  );
}
