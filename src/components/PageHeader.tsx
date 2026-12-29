import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightSlot?: ReactNode;
}

export function PageHeader({ title, subtitle, onBack, rightSlot }: PageHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-3 mb-6 pb-4 border-b border-white/12">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] min-w-[44px] px-3 rounded-xl surface-panel flex items-center gap-2 text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="Kembali ke beranda"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Kembali</span>
        </button>
        <div className="min-w-0">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight leading-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs sm:text-sm truncate" style={{ color: 'var(--theme-text-muted)' }}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {rightSlot && <div className="shrink-0 flex items-center gap-2">{rightSlot}</div>}
    </div>
  );
}
