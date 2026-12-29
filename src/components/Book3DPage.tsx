import { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  List,
  Minus,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { apiUrl } from '../lib/apiBase';
import type { BookResponse } from '../types';
import { PageHeader } from './PageHeader';

interface Book3DPageProps {
  token: string;
  onBack: () => void;
}

const BOOKMARK_KEY = 'semesta_amalia_book_bookmarks_v1';
const LAST_PAGE_KEY = 'semesta_amalia_book_last_page_v1';

export function Book3DPage({ token, onBack }: Book3DPageProps) {
  const [book, setBook] = useState<BookResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // pageIndex 0 = Cover; 1..totalPages = exact verbatim content pages
  const [pageIndex, setPageIndex] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(LAST_PAGE_KEY));
      return Number.isFinite(saved) && saved >= 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [flipDir, setFlipDir] = useState<'next' | 'prev'>('next');
  const [tocOpen, setTocOpen] = useState(false);
  const [nightMode, setNightMode] = useState(true);
  const [fontScale, setFontScale] = useState<number>(1);
  const [bookmarks, setBookmarks] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
    } catch {
      return [];
    }
  });

  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetch(apiUrl('/api/book'), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Buku belum bisa dibuka.');
        return data as BookResponse;
      })
      .then((data) => {
        if (!active) return;
        setBook(data);
        setPageIndex((curr) => Math.min(curr, data.totalPages));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat buku.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    try {
      localStorage.setItem(LAST_PAGE_KEY, String(pageIndex));
    } catch {
      // ignore storage errors
    }
  }, [pageIndex]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore storage errors
    }
  }, [bookmarks]);

  const totalPages = book?.totalPages ?? 0;

  const goTo = useCallback(
    (next: number) => {
      if (!book) return;
      const clamped = Math.max(0, Math.min(book.totalPages, next));
      if (clamped === pageIndex) return;
      setFlipDir(clamped > pageIndex ? 'next' : 'prev');
      setPageIndex(clamped);
    },
    [book, pageIndex]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tocOpen) {
        if (e.key === 'Escape') setTocOpen(false);
        return;
      }
      if (e.key === 'ArrowRight') goTo(pageIndex + 1);
      if (e.key === 'ArrowLeft') goTo(pageIndex - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo, pageIndex, tocOpen]);

  const toggleBookmark = () => {
    if (pageIndex === 0) return;
    setBookmarks((prev) =>
      prev.includes(pageIndex)
        ? prev.filter((p) => p !== pageIndex)
        : [...prev, pageIndex].sort((a, b) => a - b)
    );
  };

  const isBookmarked = pageIndex > 0 && bookmarks.includes(pageIndex);
  const currentPage = book && pageIndex > 0 ? book.pages[pageIndex - 1] : null;
  const progressPct = totalPages > 0 ? Math.round((pageIndex / totalPages) * 100) : 0;

  const paperSurfaceClass = nightMode
    ? 'bg-[#191a2e] text-[#f2effb] border-white/15'
    : 'bg-[#fbf4e7] text-[#282019] border-[#dfd2be]';
  const paperMutedColor = nightMode ? '#aba4c8' : '#736252';

  return (
    <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Buku Tentang Amalia"
        subtitle={
          book
            ? `${book.totalPages} halaman · ${book.totalWords.toLocaleString('id-ID')} kata`
            : 'Memuat naskah asli dari server'
        }
        onBack={onBack}
        rightSlot={
          book && (
            <button
              type="button"
              onClick={() => setTocOpen(true)}
              className="min-h-[44px] px-3.5 rounded-xl surface-panel flex items-center gap-2 text-xs font-medium cursor-pointer"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">Daftar Isi</span>
            </button>
          )
        }
      />

      {loading && (
        <div className="surface-panel rounded-2xl p-10 text-center text-sm" style={{ color: 'var(--theme-text-muted)' }}>
          Membuka buku dari server...
        </div>
      )}

      {!loading && error && (
        <div className="surface-panel rounded-2xl p-8 text-center">
          <p className="text-sm text-rose-300">{error}</p>
        </div>
      )}

      {!loading && book && (
        <>
          {/* Reading Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-1 p-1 rounded-xl surface-panel">
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
                aria-label="Perkecil huruf"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-xs px-2 tabular-nums" style={{ color: 'var(--theme-text-muted)' }}>
                {Math.round(fontScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(1.4, Number((s + 0.1).toFixed(2))))}
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
                aria-label="Perbesar huruf"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNightMode((m) => !m)}
                className="min-h-[40px] px-3 rounded-xl surface-panel flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                aria-label="Ganti mode malam buku"
              >
                {nightMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{nightMode ? 'Mode Terang' : 'Mode Malam'}</span>
              </button>

              {pageIndex > 0 && (
                <button
                  type="button"
                  onClick={toggleBookmark}
                  className={`min-h-[40px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    isBookmarked ? 'btn-accent' : 'surface-panel'
                  }`}
                >
                  <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
                  <span>{isBookmarked ? 'Tersimpan' : 'Tandai'}</span>
                </button>
              )}
            </div>
          </div>

          {/* 3D Book Stage */}
          <div
            className="relative mx-auto"
            onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchStartX === null) return;
              const dx = e.changedTouches[0].clientX - touchStartX;
              if (dx < -45) goTo(pageIndex + 1);
              else if (dx > 45) goTo(pageIndex - 1);
              setTouchStartX(null);
            }}
          >
            {/* Subtle book spine depth layer */}
            <div
              className="hidden sm:block absolute inset-y-2 -left-2 right-2 rounded-2xl border opacity-40 pointer-events-none"
              style={{
                backgroundColor: nightMode ? '#111222' : '#dfd2be',
                borderColor: nightMode ? 'rgba(255,255,255,0.12)' : '#c7b59a',
              }}
            />

            <div
              key={pageIndex}
              className={`relative rounded-2xl border shadow-2xl p-7 sm:p-12 min-h-[430px] sm:min-h-[490px] flex flex-col justify-between ${paperSurfaceClass} ${
                flipDir === 'next' ? 'anim-page-next' : 'anim-page-prev'
              }`}
            >
              {pageIndex === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
                  <div
                    className="w-16 h-[1px] mb-8 opacity-50"
                    style={{ backgroundColor: nightMode ? '#f4a7c9' : '#736252' }}
                  />
                  <h3 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight mb-4">
                    {book.title}
                  </h3>
                  <p className="font-display italic text-xl sm:text-2xl mb-10" style={{ color: paperMutedColor }}>
                    {book.subtitle}
                  </p>
                  <div
                    className="w-16 h-[1px] mb-8 opacity-50"
                    style={{ backgroundColor: nightMode ? '#f4a7c9' : '#736252' }}
                  />
                  <p className="text-xs tabular-nums" style={{ color: paperMutedColor }}>
                    {book.totalPages} halaman · Bagian Satu & Dua · Geser atau ketuk Berikutnya
                  </p>
                </div>
              ) : (
                currentPage && (
                  <>
                    <div className="flex items-center justify-between gap-2 text-xs mb-6" style={{ color: paperMutedColor }}>
                      <span className="truncate">{currentPage.partLabel}</span>
                      <span className="truncate max-w-[60%] text-right">{currentPage.chapterTitle}</span>
                    </div>

                    <div
                      className="flex-1 flex flex-col justify-center space-y-5 font-display leading-[1.78]"
                      style={{ fontSize: `${Math.round(21 * fontScale)}px` }}
                    >
                      {currentPage.paragraphs.map((para, idx) => {
                        const isTitleLine =
                          currentPage.isChapterStart &&
                          idx === 0 &&
                          (para === currentPage.chapterTitle || para.startsWith('Bagian Dua:'));
                        if (isTitleLine) {
                          return (
                            <h4
                              key={idx}
                              className="font-display font-semibold tracking-tight leading-snug mb-1"
                              style={{
                                fontSize: `${Math.round(28 * fontScale)}px`,
                                color: nightMode ? 'var(--theme-accent)' : '#7f3b58',
                              }}
                            >
                              {para}
                            </h4>
                          );
                        }
                        return (
                          <p key={idx} className="whitespace-pre-line">
                            {para}
                          </p>
                        );
                      })}
                    </div>

                    <div
                      className="mt-8 pt-4 border-t flex items-center justify-between text-xs tabular-nums"
                      style={{
                        color: paperMutedColor,
                        borderColor: nightMode ? 'rgba(255,255,255,0.1)' : 'rgba(40,32,25,0.12)',
                      }}
                    >
                      <span>{book.title}</span>
                      <span>
                        Halaman {currentPage.pageNumber} dari {book.totalPages}
                      </span>
                    </div>
                  </>
                )
              )}
            </div>
          </div>

          {/* Bottom Page Turn Controls & Progress */}
          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goTo(pageIndex - 1)}
              disabled={pageIndex === 0}
              className="min-h-[46px] px-4 rounded-xl surface-panel flex items-center gap-1.5 text-sm font-medium disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Sebelumnya</span>
            </button>

            <div className="flex-1 max-w-[200px] hidden sm:block">
              <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${progressPct}%`, backgroundColor: 'var(--theme-accent)' }}
                />
              </div>
              <p className="text-[11px] text-center mt-1 tabular-nums" style={{ color: 'var(--theme-text-muted)' }}>
                {progressPct}% dibaca
              </p>
            </div>

            <button
              type="button"
              onClick={() => goTo(pageIndex + 1)}
              disabled={pageIndex >= book.totalPages}
              className="min-h-[46px] px-4 rounded-xl btn-accent flex items-center gap-1.5 text-sm font-semibold disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Bookmark Row */}
          {bookmarks.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--theme-text-muted)' }}>
              <span>Penanda tersimpan:</span>
              {bookmarks.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => goTo(p)}
                  className="min-h-[34px] px-2.5 rounded-lg surface-panel tabular-nums hover:opacity-90 cursor-pointer"
                >
                  Hal. {p}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Table of Contents Drawer */}
      {tocOpen && book && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={() => setTocOpen(false)}
        >
          <div
            className="surface-solid w-full sm:max-w-lg max-h-[82dvh] rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/12">
              <div>
                <h3 className="font-display text-2xl font-semibold">Daftar Isi</h3>
                <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                  {book.toc.length} bab & surat · {book.totalPages} halaman
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTocOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-white/10 cursor-pointer"
                aria-label="Tutup daftar isi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-3 space-y-1">
              <button
                type="button"
                onClick={() => {
                  goTo(0);
                  setTocOpen(false);
                }}
                className="w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-left text-sm hover:bg-white/10 cursor-pointer"
              >
                <span>Sampul — {book.title}</span>
                <span className="text-xs tabular-nums" style={{ color: 'var(--theme-text-muted)' }}>
                  Sampul
                </span>
              </button>

              {book.toc.map((entry, idx) => (
                <button
                  key={`${entry.title}-${idx}`}
                  type="button"
                  onClick={() => {
                    goTo(entry.pageNumber);
                    setTocOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between gap-3 text-left text-sm hover:bg-white/10 cursor-pointer"
                >
                  <span className="truncate">{entry.title}</span>
                  <span className="text-xs tabular-nums shrink-0" style={{ color: 'var(--theme-text-muted)' }}>
                    Hal. {entry.pageNumber}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
