import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`min-h-[38px] rounded-xl btn-accent text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5' : 'px-3.5'
        }`}
        aria-label="Pasang aplikasi Semesta Amalia"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : 'inline'}>Install App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`min-h-[38px] rounded-xl surface-panel text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap hover:opacity-90 ${
          compact ? 'px-2.5' : 'px-3.5'
        }`}
        aria-label="Panduan pasang aplikasi di Android atau iOS"
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--theme-accent)' }} />
        <span className={compact ? 'hidden sm:inline' : 'inline'}>APK / PWA</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="surface-solid rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono" style={{ color: 'var(--theme-accent)' }}>
                  Pasang di HP
                </p>
                <h3 className="font-display text-2xl font-semibold">Semesta Amalia App</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <p className="text-sm leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                Di Safari iPhone/iPad: ketuk tombol <strong>Bagikan (Share)</strong> di toolbar, lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
              </p>
            ) : (
              <p className="text-sm leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                Di Chrome Android: ketuk menu titik tiga (⋮) di pojok kanan atas, lalu pilih <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong> agar bisa dibuka seperti aplikasi penuh.
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl btn-accent text-xs font-semibold cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
