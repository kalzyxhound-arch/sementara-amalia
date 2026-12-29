import { Shuffle } from 'lucide-react';
import { ALASAN_30 } from '@/config.js';
import { PageHeader } from './PageHeader';

interface ReasonTreePageProps {
  openedIndices: number[];
  selectedIdx: number | null;
  onSelect: (index: number) => void;
  onBack: () => void;
}

export function ReasonTreePage({
  openedIndices,
  selectedIdx,
  onSelect,
  onBack,
}: ReasonTreePageProps) {
  const openedSet = new Set(openedIndices);

  const pickRandom = () => {
    const unopened = ALASAN_30.map((_, i) => i).filter((i) => !openedSet.has(i));
    const pool = unopened.length > 0 ? unopened : ALASAN_30.map((_, i) => i);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    onSelect(chosen);
  };

  return (
    <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Pohon 30 Alasan"
        subtitle={`${openedIndices.length} / ${ALASAN_30.length} alasan dibuka · Ketuk cahaya di pohon 3D atau nomor di bawah`}
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={pickRandom}
            className="min-h-[44px] px-3.5 rounded-xl btn-accent text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-4 h-4" />
            <span>Acak</span>
          </button>
        }
      />

      {/* Leave open breathing room for the live 3D rotating tree */}
      <div className="min-h-[210px] sm:min-h-[260px] flex flex-col justify-end mb-5 pointer-events-none">
        {selectedIdx !== null && (
          <div
            key={selectedIdx}
            className="surface-panel rounded-2xl p-5 sm:p-6 max-w-xl mx-auto w-full pointer-events-auto anim-rise shadow-xl"
            style={{
              boxShadow: '0 0 30px -8px var(--theme-accent), 0 18px 40px -12px rgba(4,5,16,0.75)',
            }}
          >
            <p className="text-xs mb-1.5 tabular-nums" style={{ color: 'var(--theme-accent)' }}>
              Alasan nomor {selectedIdx + 1} dari 30
            </p>
            <p className="font-display text-xl sm:text-2xl leading-relaxed">
              {ALASAN_30[selectedIdx]}
            </p>
          </div>
        )}
      </div>

      {/* 30 numbered selector buttons */}
      <div className="surface-panel rounded-2xl p-4 sm:p-5">
        <div className="mb-4">
          <div className="flex items-center justify-between text-[11px] mb-1.5 tabular-nums" style={{ color: 'var(--theme-text-muted)' }}>
            <span>Lentera menyala</span>
            <span style={{ color: 'var(--theme-accent)' }}>
              {openedIndices.length} / {ALASAN_30.length}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.round((openedIndices.length / ALASAN_30.length) * 100)}%`,
                background: 'linear-gradient(90deg, var(--theme-secondary), var(--theme-accent))',
              }}
            />
          </div>
        </div>
        <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
          {ALASAN_30.map((_, idx) => {
            const isSelected = selectedIdx === idx;
            const isOpen = openedSet.has(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelect(idx)}
                className={`min-h-[44px] rounded-xl text-sm font-medium tabular-nums transition-all cursor-pointer border ${
                  isSelected
                    ? 'btn-accent border-transparent font-semibold'
                    : isOpen
                    ? 'bg-white/18 border-white/25 text-white shadow-[0_0_12px_-4px_var(--theme-accent)]'
                    : 'bg-black/25 border-white/10 text-white/75 hover:bg-white/10'
                }`}
                aria-label={`Buka alasan ${idx + 1}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-xs" style={{ color: 'var(--theme-text-muted)' }}>
          Alasan bernomor 11–30 sengaja memakai tanda [ISI SENDIRI] di config.js agar kamu bisa mengisinya dengan hal asli dari kalian berdua.
        </p>
      </div>
    </div>
  );
}
