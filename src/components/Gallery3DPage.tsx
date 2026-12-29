import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Maximize2, X } from 'lucide-react';
import { GALERI_LIST } from '@/config.js';
import type { GalleryItem } from '../types';
import { PageHeader } from './PageHeader';

interface Gallery3DPageProps {
  onBack: () => void;
  extraItems?: GalleryItem[];
}

export function Gallery3DPage({ onBack, extraItems = [] }: Gallery3DPageProps) {
  const items = useMemo(
    () => [...(GALERI_LIST as GalleryItem[]), ...extraItems],
    [extraItems]
  );
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    if (activeIdx >= items.length && items.length > 0) {
      setActiveIdx(0);
    }
  }, [activeIdx, items.length]);

  const prev = () => setActiveIdx((i) => (i - 1 + items.length) % items.length);
  const next = () => setActiveIdx((i) => (i + 1) % items.length);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setActiveIdx((i) => {
          const ni = (i - 1 + items.length) % items.length;
          setLightbox((cur) => (cur ? items[ni] : null));
          return ni;
        });
      } else if (e.key === 'ArrowRight') {
        setActiveIdx((i) => {
          const ni = (i + 1) % items.length;
          setLightbox((cur) => (cur ? items[ni] : null));
          return ni;
        });
      } else if (e.key === 'Escape') {
        setLightbox(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items]);

  const getOffset = (idx: number) => {
    let diff = idx - activeIdx;
    const half = Math.floor(items.length / 2);
    if (diff > half) diff -= items.length;
    if (diff < -half) diff += items.length;
    return diff;
  };

  const active = items[activeIdx] || items[0];

  return (
    <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Galeri Foto 3D"
        subtitle={`${activeIdx + 1} / ${items.length} · Tambah foto lewat Halaman Admin atau config.js`}
        onBack={onBack}
      />

      {/* 3D Perspective Stage */}
      <div
        className="relative h-[320px] sm:h-[400px] flex items-center justify-center overflow-hidden my-2"
        style={{ perspective: '1200px' }}
        onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStartX === null) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          if (dx < -40) next();
          else if (dx > 40) prev();
          setTouchStartX(null);
        }}
      >
        {items.map((item, idx) => {
          const offset = getOffset(idx);
          const abs = Math.abs(offset);
          const isCenter = offset === 0;
          if (abs > 2) return null;

          const translateX = offset * (abs === 1 ? 58 : 96);
          const translateZ = -abs * 150;
          const rotateY = offset * -24;
          const scale = isCenter ? 1 : abs === 1 ? 0.82 : 0.68;
          const opacity = isCenter ? 1 : abs === 1 ? 0.72 : 0.32;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => (isCenter ? setLightbox(item) : setActiveIdx(idx))}
              className="absolute w-[78vw] max-w-[420px] aspect-[4/3] rounded-2xl overflow-hidden border border-white/20 shadow-2xl transition-all duration-500 ease-out cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-white"
              style={{
                transform: `translateX(${translateX}%) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                opacity,
                zIndex: 10 - abs,
              }}
              aria-label={isCenter ? `Perbesar ${item.judul}` : `Pilih ${item.judul}`}
            >
              {failedSrcs[item.id] ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-800 to-slate-900">
                  <ImageIcon className="w-10 h-10 mb-2 opacity-60" />
                  <span className="text-sm font-medium">{item.judul}</span>
                </div>
              ) : (
                <img
                  src={item.src}
                  alt={item.judul}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedSrcs((prevMap) => ({ ...prevMap, [item.id]: true }))}
                  className="w-full h-full object-cover"
                />
              )}

              <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
                <p className="text-[11px] text-white/75 mb-0.5">
                  {item.tema} · {item.tanggal}
                </p>
                <p className="font-display text-xl font-semibold text-white leading-tight truncate">
                  {item.judul}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-center gap-3 mt-4 mb-6">
        <button
          type="button"
          onClick={prev}
          className="min-h-[46px] min-w-[46px] rounded-xl surface-panel flex items-center justify-center hover:opacity-90 cursor-pointer"
          aria-label="Foto sebelumnya"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setLightbox(active)}
          className="min-h-[46px] px-5 rounded-xl btn-accent text-xs font-semibold flex items-center gap-2 cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
          <span>Lihat Detail</span>
        </button>

        <button
          type="button"
          onClick={next}
          className="min-h-[46px] min-w-[46px] rounded-xl surface-panel flex items-center justify-center hover:opacity-90 cursor-pointer"
          aria-label="Foto berikutnya"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Dot Indicators */}
      <div className="flex items-center justify-center gap-2 mb-5">
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveIdx(idx)}
            className={`h-2 rounded-full transition-all cursor-pointer ${
              idx === activeIdx ? 'w-7 bg-[var(--theme-accent)]' : 'w-2 bg-white/30 hover:bg-white/55'
            }`}
            aria-label={`Pilih foto ${idx + 1}: ${item.judul}`}
          />
        ))}
      </div>

      {/* Active Caption */}
      <div className="surface-panel rounded-2xl p-5 sm:p-6 max-w-2xl mx-auto">
        <p className="text-xs mb-1" style={{ color: 'var(--theme-accent)' }}>
          {active.tema} · {active.tanggal}
        </p>
        <h3 className="font-display text-2xl font-semibold mb-2">{active.judul}</h3>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
          {active.cerita}
        </p>
      </div>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="surface-solid rounded-2xl overflow-hidden max-w-2xl w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/3] bg-black">
              {!failedSrcs[lightbox.id] ? (
                <img
                  src={lightbox.src}
                  alt={lightbox.judul}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <ImageIcon className="w-12 h-12 opacity-50" />
                </div>
              )}
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-xl bg-black/65 text-white flex items-center justify-center hover:bg-black/85 cursor-pointer"
                aria-label="Tutup foto"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs mb-1" style={{ color: 'var(--theme-accent)' }}>
                  {lightbox.tema} · {lightbox.tanggal}
                </p>
                <h3 className="font-display text-2xl font-semibold mb-2">{lightbox.judul}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                  {lightbox.cerita}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const ni = (activeIdx - 1 + items.length) % items.length;
                    setActiveIdx(ni);
                    setLightbox(items[ni]);
                  }}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  aria-label="Foto sebelumnya"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ni = (activeIdx + 1) % items.length;
                    setActiveIdx(ni);
                    setLightbox(items[ni]);
                  }}
                  className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  aria-label="Foto berikutnya"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
