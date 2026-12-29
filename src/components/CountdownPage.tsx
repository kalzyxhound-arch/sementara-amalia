import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { SITE_CONFIG } from '@/config.js';
import { PageHeader } from './PageHeader';

interface CountdownPageProps {
  onBack: () => void;
  onLaunchFirework: () => void;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  arrived: boolean;
}

function computeTimeLeft(targetIso: string): TimeLeft {
  const target = new Date(targetIso).getTime();
  const now = Date.now();
  const diff = target - now;
  if (!Number.isFinite(diff) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, arrived: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, arrived: false };
}

export function CountdownPage({ onBack, onLaunchFirework }: CountdownPageProps) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() =>
    computeTimeLeft(SITE_CONFIG.tanggalTarget)
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft(computeTimeLeft(SITE_CONFIG.tanggalTarget));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const units = [
    { label: 'Hari', value: timeLeft.days },
    { label: 'Jam', value: timeLeft.hours },
    { label: 'Menit', value: timeLeft.minutes },
    { label: 'Detik', value: timeLeft.seconds },
  ];

  return (
    <div
      className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-28 min-h-[calc(100dvh-20px)] flex flex-col anim-rise"
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        onLaunchFirework();
      }}
    >
      <PageHeader
        title="Menuju 2027"
        subtitle={SITE_CONFIG.labelTarget}
        onBack={onBack}
      />

      <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
        <p className="text-xs tracking-wide mb-3" style={{ color: 'var(--theme-accent)' }}>
          Ketuk layar mana saja untuk menyalakan kembang api 3D
        </p>

        <h3 className="font-display text-3xl sm:text-5xl font-semibold mb-8" style={{ textWrap: 'balance' }}>
          {timeLeft.arrived ? 'Selamat Tahun Baru 2027' : SITE_CONFIG.labelTarget}
        </h3>

        <div className="grid grid-cols-4 gap-2.5 sm:gap-4 w-full max-w-xl mb-8">
          {units.map((u) => (
            <div
              key={u.label}
              className="surface-panel card-lift rounded-2xl py-5 sm:py-7 px-2"
              style={{
                boxShadow: '0 0 24px -10px var(--theme-accent), 0 14px 30px -12px rgba(4,5,16,0.75)',
              }}
            >
              <div className="font-display text-4xl sm:text-6xl font-semibold tabular-nums leading-none hero-glow-text">
                {String(u.value).padStart(2, '0')}
              </div>
              <div className="text-[11px] sm:text-xs mt-2" style={{ color: 'var(--theme-text-muted)' }}>
                {u.label}
              </div>
            </div>
          ))}
        </div>

        <p className="text-sm sm:text-base max-w-lg leading-relaxed mb-8" style={{ color: 'var(--theme-text-muted)' }}>
          {SITE_CONFIG.pesanTahunBaru}
        </p>

        <button
          type="button"
          onClick={onLaunchFirework}
          className="min-h-[48px] px-7 rounded-xl btn-accent text-sm font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Nyalakan Kembang Api</span>
        </button>
      </div>
    </div>
  );
}
