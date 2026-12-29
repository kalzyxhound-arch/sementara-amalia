import { useEffect, useMemo, useState } from 'react';
import { BookOpen, FastForward, RotateCcw } from 'lucide-react';
import { SITE_CONFIG } from '@/config.js';
import { PageHeader } from './PageHeader';

interface OpeningLetterPageProps {
  onBack: () => void;
  onOpenBook: () => void;
}

export function OpeningLetterPage({ onBack, onOpenBook }: OpeningLetterPageProps) {
  const { judul, tanggal, paragraf, penutup, tandaTangan } = SITE_CONFIG.suratPembuka;
  const fullText = useMemo(() => paragraf.join('\n\n'), [paragraf]);

  const [charCount, setCharCount] = useState(0);
  const [speed, setSpeed] = useState<'pelan' | 'normal' | 'cepat'>('normal');
  const [done, setDone] = useState(false);

  const msPerChar = speed === 'pelan' ? 42 : speed === 'cepat' ? 10 : 22;

  useEffect(() => {
    if (done) return;
    if (charCount >= fullText.length) {
      setDone(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setCharCount((c) => Math.min(fullText.length, c + 1));
    }, msPerChar);
    return () => window.clearTimeout(timer);
  }, [charCount, done, fullText.length, msPerChar]);

  const visibleText = done ? fullText : fullText.slice(0, charCount);
  const visibleParagraphs = visibleText.split('\n\n');

  const handleSkip = () => {
    setCharCount(fullText.length);
    setDone(true);
  };

  const handleReplay = () => {
    setCharCount(0);
    setDone(false);
  };

  return (
    <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Surat Pembuka"
        subtitle={tanggal}
        onBack={onBack}
      />

      <article className="surface-panel rounded-2xl p-6 sm:p-9 shadow-xl">
        <p className="text-xs mb-2" style={{ color: 'var(--theme-accent)' }}>
          {tanggal}
        </p>
        <h3 className="font-display text-2xl sm:text-3xl font-semibold mb-6 leading-snug" style={{ textWrap: 'balance' }}>
          {judul}
        </h3>

        <div className="space-y-4 text-[15px] sm:text-base leading-[1.8] min-h-[260px]" style={{ color: 'var(--theme-text)' }}>
          {visibleParagraphs.map((p, idx) => (
            <p key={idx}>
              {p}
              {!done && idx === visibleParagraphs.length - 1 && (
                <span
                  className="inline-block w-[2px] h-[1.1em] ml-0.5 align-middle"
                  style={{ backgroundColor: 'var(--theme-accent)' }}
                />
              )}
            </p>
          ))}
        </div>

        {done && (
          <div className="mt-8 pt-6 border-t border-white/12 anim-rise">
            <p className="text-sm italic" style={{ color: 'var(--theme-text-muted)' }}>
              {penutup}
            </p>
            <p className="font-display text-2xl font-semibold mt-1" style={{ color: 'var(--theme-accent)' }}>
              {tandaTangan}
            </p>
          </div>
        )}

        <div className="mt-8 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-black/25">
            {(['pelan', 'normal', 'cepat'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSpeed(mode)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  speed === mode ? 'bg-white/18 text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!done ? (
              <button
                type="button"
                onClick={handleSkip}
                className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Tampilkan Semua</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReplay}
                className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Ulang Ketik</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenBook}
              className="min-h-[40px] px-4 rounded-xl btn-accent text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Buka Buku 3D</span>
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
