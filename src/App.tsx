import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  Hourglass,
  Image as ImageIcon,
  LogOut,
  Mail,
  MessageCircle,
  Music,
  Palette,
  Pause,
  Play,
  Shield,
  Shuffle,
  SkipBack,
  SkipForward,
  Terminal,
  TreePine,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { SITE_CONFIG, THEMES } from '@/config.js';
import type { AppSection, GalleryItem, MusicTrack, PlaylistState, ThemeConfig } from './types';
import {
  createLocalSessionToken,
  updateGatePassword,
  verifyGatePassword,
} from './lib/localAuth';
import { DEFAULT_PLAYLIST_STATE, loadLocalMedia } from './lib/localMediaStore';
import { pullCloudMusicToLocal, subscribeCloudMusicUpdates } from './lib/cloudMusicSync';
import { buildManagedPlaylist, loadBundledMusicTracks } from './lib/musicLoader';
import { GateScreen } from './components/GateScreen';
import { AnimeCompanion4D } from './components/AnimeCompanion4D';
import { FloatingCodeUniverse3D } from './components/FloatingCodeUniverse3D';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { MusicPlayerPage, useMusicPlayer } from './components/MusicPlayerPage';

// Lazy-load 3D scene and heavy sub-pages for smooth mobile startup
const UniverseScene = lazy(() =>
  import('./components/three/UniverseScene').then((m) => ({ default: m.UniverseScene }))
);
const OpeningLetterPage = lazy(() =>
  import('./components/OpeningLetterPage').then((m) => ({ default: m.OpeningLetterPage }))
);
const Book3DPage = lazy(() =>
  import('./components/Book3DPage').then((m) => ({ default: m.Book3DPage }))
);
const Gallery3DPage = lazy(() =>
  import('./components/Gallery3DPage').then((m) => ({ default: m.Gallery3DPage }))
);
const ReasonTreePage = lazy(() =>
  import('./components/ReasonTreePage').then((m) => ({ default: m.ReasonTreePage }))
);
const CapsulePage = lazy(() =>
  import('./components/CapsulePage').then((m) => ({ default: m.CapsulePage }))
);
const CountdownPage = lazy(() =>
  import('./components/CountdownPage').then((m) => ({ default: m.CountdownPage }))
);
const TerminalMiniPage = lazy(() =>
  import('./components/TerminalMiniPage').then((m) => ({ default: m.TerminalMiniPage }))
);
const GamesHubPage = lazy(() =>
  import('./components/GamesHubPage').then((m) => ({ default: m.GamesHubPage }))
);
const BintangChatPage = lazy(() =>
  import('./components/BintangChatPage').then((m) => ({ default: m.BintangChatPage }))
);
const AdminPanelPage = lazy(() =>
  import('./components/AdminPanelPage').then((m) => ({ default: m.AdminPanelPage }))
);

const THEME_KEY = 'semesta_amalia_theme_v1';
const LITE_KEY = 'semesta_amalia_lite_v1';
const REASONS_KEY = 'semesta_amalia_reasons_v1';
const BOOK_LAST_PAGE_KEY = 'semesta_amalia_book_last_page_v1';

const GUIDE_LINES = [
  'Halo, Amalia. Aku Bintang, pemandu AI di sini.',
  'Ketuk menu di bawah untuk membuka surat, buku, atau pohon 30 alasan.',
  'Tema langitnya bisa kamu ganti kapan saja lewat tombol Tema.',
  'Kalau sedang lelah, mampir ke Ruang Musik atau ngobrol denganku ya.',
];

const DESTINATIONS: {
  id: AppSection;
  label: string;
  desc: string;
  Icon: typeof Mail;
}[] = [
  { id: 'surat', label: 'Surat Pembuka', desc: 'Efek ketik pelan', Icon: Mail },
  { id: 'buku', label: 'Buku 3D', desc: 'Tentang Amalia', Icon: BookOpen },
  { id: 'galeri', label: 'Galeri Foto', desc: 'Bingkai 3D', Icon: ImageIcon },
  { id: 'pohon', label: 'Pohon 30 Alasan', desc: 'Lentera pohon', Icon: TreePine },
  { id: 'kapsul', label: 'Kapsul & Mood', desc: 'Suara & catatan', Icon: Hourglass },
  { id: 'hitung-mundur', label: '2027 & Kembang Api', desc: '1 Januari 2027', Icon: CalendarClock },
  { id: 'musik', label: 'Ruang Musik', desc: 'Playlist pilihan', Icon: Music },
  { id: 'terminal', label: 'Terminal Mini', desc: '30 kalimat kode', Icon: Terminal },
  { id: 'game', label: 'Permainan Mini', desc: '5 game berhadiah', Icon: Gamepad2 },
  { id: 'chat', label: 'Chat Bintang', desc: 'Asisten AI', Icon: MessageCircle },
];

export default function App() {
  const themes = THEMES as ThemeConfig[];

  const [authStatus, setAuthStatus] = useState<{
    loading: boolean;
    configured: boolean;
    envManaged: boolean;
  }>({ loading: false, configured: true, envManaged: true });

  // Session token kept strictly in JS memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [stage, setStage] = useState<'password' | 'amplop' | 'app'>('password');
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [section, setSection] = useState<AppSection>('beranda');

  const [themeId, setThemeId] = useState<string>(() => {
    try {
      return localStorage.getItem(THEME_KEY) || themes[0].id;
    } catch {
      return themes[0].id;
    }
  });
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);

  const [liteMode, setLiteMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LITE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [dockOpen, setDockOpen] = useState(true);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [showReadingPopup, setShowReadingPopup] = useState(false);
  const [startingMusicRead, setStartingMusicRead] = useState(false);
  const [musicToast, setMusicToast] = useState<string | null>(null);
  const [guideLineIdx, setGuideLineIdx] = useState(0);
  const [guideReply, setGuideReply] = useState<string | null>(null);
  const [fireworkSignal, setFireworkSignal] = useState(0);

  const [openedReasons, setOpenedReasons] = useState<number[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REASONS_KEY) || '[]');
      return Array.isArray(saved) ? saved.filter((n) => typeof n === 'number') : [];
    } catch {
      return [];
    }
  });
  const [selectedReason, setSelectedReason] = useState<number | null>(null);

  const [extraPhotos, setExtraPhotos] = useState<GalleryItem[]>([]);
  const [extraTracks, setExtraTracks] = useState<MusicTrack[]>([]);
  const [playlistState, setPlaylistState] = useState<PlaylistState>(DEFAULT_PLAYLIST_STATE);

  const refreshMedia = useCallback(async () => {
    try {
      const data = await loadLocalMedia();
      setExtraPhotos(data.photos);
      setExtraTracks(data.tracks);
      setPlaylistState(data.playlistState);
    } catch {
      // Abaikan jika penyimpanan lokal belum siap
    }
  }, []);

  useEffect(() => {
    void refreshMedia();
    void pullCloudMusicToLocal()
      .then((res) => {
        if (res.changed) void refreshMedia();
      })
      .catch(() => {
        // Mode offline tetap berjalan normal tanpa gangguan
      });
    const unsubscribe = subscribeCloudMusicUpdates(() => {
      void refreshMedia();
    });
    return () => unsubscribe();
  }, [refreshMedia]);

  const music = useMusicPlayer(extraTracks, playlistState);

  const theme = useMemo(
    () => themes.find((t) => t.id === themeId) || themes[0],
    [themes, themeId]
  );

  // Sync theme CSS custom properties
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--theme-bg', theme.bg);
    root.style.setProperty('--theme-bg-alt', theme.bgAlt);
    root.style.setProperty('--theme-surface', theme.surface);
    root.style.setProperty('--theme-surface-solid', theme.surfaceSolid);
    root.style.setProperty('--theme-border', theme.border);
    root.style.setProperty('--theme-text', theme.text);
    root.style.setProperty('--theme-text-muted', theme.textMuted);
    root.style.setProperty('--theme-accent', theme.accent);
    root.style.setProperty('--theme-accent-strong', theme.accentStrong);
    root.style.setProperty('--theme-accent-ink', theme.accentInk);
    root.style.setProperty('--theme-secondary', theme.secondary);
    try {
      localStorage.setItem(THEME_KEY, theme.id);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(LITE_KEY, liteMode ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [liteMode]);

  useEffect(() => {
    try {
      localStorage.setItem(REASONS_KEY, JSON.stringify(openedReasons));
    } catch {
      // ignore storage errors
    }
  }, [openedReasons]);

  const getSavedBookPage = (): number => {
    try {
      const saved = Number(localStorage.getItem(BOOK_LAST_PAGE_KEY));
      return Number.isFinite(saved) && saved >= 1 ? saved : 0;
    } catch {
      return 0;
    }
  };

  const handleStartMusicAndRead = async () => {
    if (startingMusicRead) return;
    setMusicToast(null);
    setStartingMusicRead(true);
    try {
      const savedPage = getSavedBookPage();
      if (savedPage < 1) {
        try {
          localStorage.setItem(BOOK_LAST_PAGE_KEY, '1');
        } catch {
          // ignore storage errors
        }
      }

      let activePlayable = music.tracks;
      let startIdx = music.defaultTrackIndex;

      if (activePlayable.length === 0 && typeof navigator !== 'undefined' && navigator.onLine) {
        try {
          await pullCloudMusicToLocal();
          const fresh = await loadLocalMedia();
          setExtraPhotos(fresh.photos);
          setExtraTracks(fresh.tracks);
          setPlaylistState(fresh.playlistState);
          const rebuilt = buildManagedPlaylist(
            loadBundledMusicTracks(),
            fresh.tracks,
            fresh.playlistState
          );
          activePlayable = rebuilt.playableTracks;
          startIdx = rebuilt.defaultPlayIndex;
        } catch {
          // Tetap lanjut membuka buku jika jaringan gagal
        }
      }

      const hasTracks = activePlayable.length > 0;
      const ok = hasTracks
        ? await music.playTrackFromGesture(startIdx, activePlayable)
        : false;
      setShowReadingPopup(false);
      setDockOpen(true);
      setStage('app');
      setSection('buku');
      if (hasTracks && !ok) {
        setMusicToast('Semua lagu gagal diputar, tapi bukunya tetap terbuka.');
        window.setTimeout(() => setMusicToast(null), 6000);
      }
    } finally {
      setStartingMusicRead(false);
    }
  };

  const handleSetup = async (password: string) => {
    await updateGatePassword(password);
    setToken(createLocalSessionToken());
    setAuthStatus({ loading: false, configured: true, envManaged: true });
    void pullCloudMusicToLocal().then((s) => {
      if (s.changed) void refreshMedia();
    });
    setShowReadingPopup(true);
  };

  const handleLogin = async (password: string) => {
    const matched = await verifyGatePassword(password);
    if (!matched) {
      throw new Error('Password belum cocok. Coba periksa lagi, ya.');
    }
    setToken(createLocalSessionToken());
    void pullCloudMusicToLocal().then((s) => {
      if (s.changed) void refreshMedia();
    });
    setShowReadingPopup(true);
  };

  const handleLogout = async () => {
    if (music.isPlaying) music.togglePlay();
    setToken(null);
    setEnvelopeOpen(false);
    setShowReadingPopup(false);
    setMusicToast(null);
    setVolumeOpen(false);
    setSection('beranda');
    setStage('password');
  };

  const handleSelectReason = (idx: number) => {
    setSelectedReason(idx);
    setOpenedReasons((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const sceneSection = stage === 'password' ? 'gate' : stage === 'amplop' ? 'amplop' : section;

  const pageFallback = (
    <div className="relative z-10 min-h-[60dvh] flex items-center justify-center text-sm" style={{ color: 'var(--theme-text-muted)' }}>
      Memuat halaman...
    </div>
  );

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden">
      {/* Persistent 3D World Backdrop */}
      <Suspense
        fallback={
          <div
            className="fixed inset-0 z-0"
            style={{
              background: `radial-gradient(circle at 50% 25%, ${theme.skyBottom}, ${theme.skyTop} 75%)`,
            }}
          />
        }
      >
        <UniverseScene
          theme={theme}
          section={sceneSection}
          envelopeOpen={envelopeOpen}
          liteMode={liteMode}
          fireworkSignal={fireworkSignal}
          openedReasons={openedReasons}
          onEnvelopeTap={() => setEnvelopeOpen(true)}
          onSelectReason={handleSelectReason}
        />
      </Suspense>

      {/* Living 3D Floating Programmer Text Field (disabled inside Terminal page which renders its own hero stage) */}
      {section !== 'terminal' && (
        <FloatingCodeUniverse3D
          mode={stage === 'app' && section === 'beranda' ? 'hero' : 'ambient'}
          liteMode={liteMode}
        />
      )}

      {/* Offline PWA connectivity toast */}
      <OfflineIndicator />

      {/* Loading boot state */}
      {authStatus.loading && (
        <div className="relative z-10 min-h-dvh flex items-center justify-center text-sm" style={{ color: 'var(--theme-text-muted)' }}>
          Menyiapkan Semesta Amalia...
        </div>
      )}

      {/* Stage 1 & 2: Password Gate & 3D Envelope */}
      {!authStatus.loading && stage !== 'app' && !showReadingPopup && (
        <GateScreen
          configured={authStatus.configured}
          envManaged={authStatus.envManaged}
          stage={stage}
          envelopeOpen={envelopeOpen}
          accentColor={theme.accent}
          secondaryColor={theme.secondary}
          onSetup={handleSetup}
          onLogin={handleLogin}
          onOpenEnvelope={() => setEnvelopeOpen(true)}
          onEnterUniverse={() => {
            setStage('app');
            setSection('beranda');
          }}
        />
      )}

      {/* Popup wajib setelah password benar (tidak bisa ditutup dengan ketuk di luar) */}
      {showReadingPopup && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reading-popup-title"
        >
          <div className="surface-solid rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center space-y-5 shadow-2xl border border-white/15 anim-rise">
            <div
              className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center"
              style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
            >
              <Music className="w-8 h-8" style={{ color: 'var(--theme-accent)' }} />
            </div>

            <div className="space-y-2.5">
              <h2
                id="reading-popup-title"
                className="font-display text-2xl sm:text-3xl font-semibold leading-tight"
              >
                Sebelum membaca, nyalakan lagunya dulu ya
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--theme-text-muted)' }}>
                Amalia, ada 12 bab dan surat-surat yang aku tulis buat kamu. Bacanya sambil dengerin lagu ini.
              </p>
            </div>

            <button
              type="button"
              disabled={startingMusicRead}
              onClick={() => void handleStartMusicAndRead()}
              className="w-full min-h-[54px] px-6 rounded-2xl btn-accent text-sm font-semibold flex items-center justify-center gap-2.5 shadow-xl cursor-pointer disabled:opacity-70"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{startingMusicRead ? 'Menyiapkan lagu...' : 'Putar lagu & baca'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Pesan singkat jika lagu gagal diputar saat membuka buku */}
      {musicToast && stage === 'app' && (
        <div
          className="fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-md rounded-2xl px-4 py-3 surface-solid border border-amber-300/35 text-xs text-amber-100 text-center shadow-2xl"
          role="status"
        >
          {musicToast}
        </div>
      )}

      {/* Stage 3: Full Authenticated App */}
      {!authStatus.loading && stage === 'app' && token && (
        <>
          {/* Clean Top Bar (3-zone contract) */}
          <header className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-6 h-14 border-b border-white/10" style={{ backgroundColor: 'rgba(10, 12, 24, 0.55)' }}>
            <button
              type="button"
              onClick={() => setSection('beranda')}
              className="font-display text-xl sm:text-2xl font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            >
              {SITE_CONFIG.judul}
            </button>

            <nav className="hidden lg:flex items-center gap-5 text-xs font-medium" style={{ color: 'var(--theme-text-muted)' }}>
              <button type="button" onClick={() => setSection('surat')} className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Surat
              </button>
              <button type="button" onClick={() => setSection('buku')} className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Buku 3D
              </button>
              <button type="button" onClick={() => setSection('galeri')} className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Galeri
              </button>
              <button type="button" onClick={() => setSection('pohon')} className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                30 Alasan
              </button>
              <button type="button" onClick={() => setSection('terminal')} className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Terminal 3D
              </button>
              <button type="button" onClick={() => setSection('game')} className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Game
              </button>
            </nav>

            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton compact />

              <button
                type="button"
                onClick={() => setThemeMenuOpen((v) => !v)}
                className="min-h-[38px] px-3 rounded-xl surface-panel flex items-center gap-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
                aria-label="Ganti tema"
              >
                <Palette className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                <span className="hidden sm:inline">{theme.nama}</span>
              </button>

              <button
                type="button"
                onClick={() => setLiteMode((m) => !m)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  liteMode ? 'btn-accent' : 'surface-panel'
                }`}
                aria-label="Aktifkan mode ringan"
                title={liteMode ? 'Mode Ringan aktif' : 'Aktifkan Mode Ringan'}
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{liteMode ? 'Ringan' : 'Penuh'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('admin')}
                className={`min-h-[38px] px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  section === 'admin' ? 'btn-accent' : 'surface-panel'
                }`}
                aria-label="Halaman Admin"
                title="Halaman Admin"
              >
                <Shield className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </button>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="min-h-[38px] min-w-[38px] rounded-xl surface-panel flex items-center justify-center cursor-pointer"
                aria-label="Kunci gerbang"
                title="Kunci gerbang"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* Theme Picker Popover */}
          {themeMenuOpen && (
            <div
              className="fixed inset-0 z-40"
              onClick={() => setThemeMenuOpen(false)}
            >
              <div
                className="absolute top-16 right-4 sm:right-6 w-64 surface-solid rounded-2xl p-2 shadow-2xl space-y-1"
                onClick={(e) => e.stopPropagation()}
              >
                {themes.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setThemeId(t.id);
                      setThemeMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      t.id === theme.id ? 'bg-white/15' : 'hover:bg-white/8'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">{t.nama}</p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--theme-text-muted)' }}>
                        {t.deskripsi}
                      </p>
                    </div>
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-white/25"
                      style={{ backgroundColor: t.accent }}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Main Active Page */}
          <main className="relative z-10 min-h-[calc(100dvh-56px)]">
            {section === 'beranda' && (
              <div className="min-h-[calc(100dvh-56px)] flex flex-col justify-between px-4 sm:px-6 pt-7 pb-32 max-w-5xl mx-auto">
                {/* Movie-poster Hero Header leaving central 4D anime kitty fully unobstructed */}
                <div className="text-center max-w-xl mx-auto anim-rise">
                  <div className="celestial-rule w-28 mx-auto mb-3" />
                  <p className="text-xs tracking-wide mb-1.5" style={{ color: 'var(--theme-accent)' }}>
                    {SITE_CONFIG.subjudul}
                  </p>
                  <h1 className="font-display text-4xl sm:text-6xl font-semibold tracking-tight leading-none hero-glow-text" style={{ textWrap: 'balance' }}>
                    {SITE_CONFIG.judul}
                  </h1>

                  {/* Instant 5-theme switcher dots */}
                  <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full surface-panel">
                    {themes.map((t) => {
                      const active = t.id === theme.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setThemeId(t.id)}
                          className={`flex items-center gap-1.5 px-2.5 min-h-[28px] rounded-full text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                            active ? 'bg-white/18 text-white' : 'text-white/65 hover:text-white'
                          }`}
                          aria-label={`Pilih tema ${t.nama}`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: t.accent }}
                          />
                          <span className={active ? 'inline' : 'hidden sm:inline'}>{t.nama}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Centerpiece 4D Anime Companion */}
                <div className="my-3 flex flex-col items-center justify-center">
                  <AnimeCompanion4D
                    accentColor={theme.accent}
                    secondaryColor={theme.secondary}
                    size="hero"
                    showControls
                    onReact={(quote) => setGuideReply(quote)}
                  />
                </div>

                {/* Below the 4D companion: speech chip + 3 illustrated spotlight cards + 7 compact tiles */}
                <div className="mt-auto space-y-5">
                  <button
                    type="button"
                    onClick={() => {
                      setGuideReply(null);
                      setGuideLineIdx((i) => (i + 1) % GUIDE_LINES.length);
                    }}
                    className="mx-auto block max-w-md surface-panel card-lift rounded-2xl px-5 py-3 text-center text-xs sm:text-sm leading-relaxed cursor-pointer"
                  >
                    <span className="font-semibold mr-1.5" style={{ color: 'var(--theme-accent)' }}>
                      Bintang:
                    </span>
                    <span>{guideReply ?? GUIDE_LINES[guideLineIdx]}</span>
                  </button>

                  {/* 3 Illustrated Editorial Spotlight Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[
                      {
                        id: 'buku' as AppSection,
                        title: 'Buku 3D Tentang Amalia',
                        meta: '61 halaman · Daftar isi & bookmark',
                        img: '/src/assets/images/gallery_galaxy_1798532622999.jpg',
                      },
                      {
                        id: 'surat' as AppSection,
                        title: 'Surat Pembuka',
                        meta: 'Pesan awal dengan efek ketik pelan',
                        img: '/src/assets/images/gallery_sakura_1798532624593.jpg',
                      },
                      {
                        id: 'galeri' as AppSection,
                        title: 'Galeri Foto 3D',
                        meta: 'Bingkai 3D & kenangan pilihan',
                        img: '/src/assets/images/gallery_rainy_city_1798532624258.jpg',
                      },
                    ].map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setSection(card.id)}
                        className="group relative h-40 sm:h-44 rounded-2xl overflow-hidden border border-white/18 text-left card-lift cursor-pointer shadow-xl"
                      >
                        <img
                          src={card.img}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/38 to-transparent" />
                        <div className="relative h-full p-4 flex flex-col justify-end">
                          <p className="text-[11px] text-white/75 mb-0.5">{card.meta}</p>
                          <p className="font-display text-2xl font-semibold text-white leading-tight">
                            {card.title}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Secondary 7 Luminous Tiles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                    {DESTINATIONS.filter(
                      (d) => d.id !== 'buku' && d.id !== 'surat' && d.id !== 'galeri'
                    ).map(({ id, label, desc, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSection(id)}
                        className="surface-panel card-lift rounded-2xl p-3.5 text-left cursor-pointer min-h-[82px] flex flex-col justify-between"
                      >
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center mb-2"
                          style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
                        >
                          <Icon className="w-4 h-4" style={{ color: 'var(--theme-accent)' }} />
                        </div>
                        <div>
                          <p className="text-xs font-semibold leading-tight truncate">{label}</p>
                          <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--theme-text-muted)' }}>
                            {desc}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <Suspense fallback={pageFallback}>
              {section === 'surat' && (
                <OpeningLetterPage
                  onBack={() => setSection('beranda')}
                  onOpenBook={() => setSection('buku')}
                />
              )}
              {section === 'buku' && (
                <Book3DPage token={token} onBack={() => setSection('beranda')} />
              )}
              {section === 'galeri' && (
                <Gallery3DPage onBack={() => setSection('beranda')} extraItems={extraPhotos} />
              )}
              {section === 'pohon' && (
                <ReasonTreePage
                  openedIndices={openedReasons}
                  selectedIdx={selectedReason}
                  onSelect={handleSelectReason}
                  onBack={() => setSection('beranda')}
                />
              )}
              {section === 'kapsul' && (
                <CapsulePage onBack={() => setSection('beranda')} />
              )}
              {section === 'hitung-mundur' && (
                <CountdownPage
                  onBack={() => setSection('beranda')}
                  onLaunchFirework={() => setFireworkSignal((n) => n + 1)}
                />
              )}
              {section === 'musik' && (
                <MusicPlayerPage player={music} onBack={() => setSection('beranda')} />
              )}
              {section === 'terminal' && (
                <TerminalMiniPage onBack={() => setSection('beranda')} liteMode={liteMode} />
              )}
              {section === 'game' && (
                <GamesHubPage onBack={() => setSection('beranda')} />
              )}
              {section === 'chat' && (
                <BintangChatPage token={token} onBack={() => setSection('beranda')} />
              )}
              {section === 'admin' && (
                <AdminPanelPage
                  onBack={() => setSection('beranda')}
                  onMediaUpdated={() => void refreshMedia()}
                />
              )}
            </Suspense>
          </main>

          {/* Collapsible Compact Bottom Dock (Zen Mode toggle + persistent mini music player) */}
          <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[94vw] max-w-md flex flex-col items-center pointer-events-none">
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="pointer-events-auto mb-1 min-h-[26px] px-3 rounded-t-xl surface-solid border-b-0 flex items-center gap-1 text-[10px] font-medium cursor-pointer"
              style={{ color: 'var(--theme-text-muted)' }}
              aria-label={dockOpen ? 'Sembunyikan bilah musik' : 'Tampilkan bilah musik'}
            >
              {dockOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
              <span>{dockOpen ? 'Sembunyikan' : 'Musik'}</span>
            </button>

            {dockOpen && (
              <div className="pointer-events-auto w-full flex flex-col gap-1.5">
                {volumeOpen && (
                  <div className="w-full surface-solid rounded-2xl px-4 py-2 flex items-center gap-2.5 shadow-xl">
                    <button
                      type="button"
                      onClick={music.toggleMute}
                      className="min-h-[30px] min-w-[30px] rounded-lg bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                      aria-label={music.muted ? 'Nyalakan suara' : 'Bisukan suara'}
                    >
                      {music.muted || music.volume === 0 ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={music.muted ? 0 : music.volume}
                      onChange={(e) => music.setVolume(Number(e.target.value))}
                      className="flex-1 accent-[var(--theme-accent)] cursor-pointer"
                      aria-label="Volume musik"
                    />
                    <span className="text-[11px] tabular-nums w-8 text-right" style={{ color: 'var(--theme-text-muted)' }}>
                      {Math.round((music.muted ? 0 : music.volume) * 100)}%
                    </span>
                  </div>
                )}

                <div className="w-full surface-solid rounded-2xl px-3 py-2.5 flex flex-col gap-2 shadow-2xl">
                  {/* Baris judul lagu yang sedang diputar */}
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSection('musik')}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
                    >
                      <img
                        src="/pwa-192x192.png"
                        alt=""
                        className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
                        style={{
                          animation: 'vinylSpin 9s linear infinite',
                          animationPlayState: music.isPlaying ? 'running' : 'paused',
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate">
                          {music.currentTrack ? music.currentTrack.judul : 'Belum ada lagu'}
                        </p>
                        <p
                          className={`text-[10px] truncate ${
                            music.tracks.length > 0 && (music.allFailed || music.errorMessage) ? 'text-amber-200' : ''
                          }`}
                          style={
                            music.tracks.length > 0 && (music.allFailed || music.errorMessage)
                              ? undefined
                              : { color: 'var(--theme-text-muted)' }
                          }
                        >
                          {music.tracks.length === 0
                            ? 'Tambah musik lewat Halaman Admin'
                            : music.errorMessage
                            ? music.errorMessage
                            : music.isPlaying
                            ? `Sedang diputar · ${music.currentIndex + 1}/${music.tracks.length}`
                            : `${music.currentIndex + 1}/${music.tracks.length} · Ruang Musik`}
                        </p>
                      </div>
                      {music.isPlaying && (
                        <span className="flex items-end gap-0.5 h-3.5 shrink-0" aria-hidden="true">
                          {[0, 1, 2].map((b) => (
                            <span
                              key={b}
                              className="w-0.5 h-full rounded-full eq-bar"
                              style={{
                                backgroundColor: 'var(--theme-accent)',
                                animationDelay: `${b * 0.16}s`,
                              }}
                            />
                          ))}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSection('chat')}
                      className="min-h-[34px] px-2.5 rounded-xl bg-white/10 hover:bg-white/16 text-xs font-medium flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
                      <span>AI</span>
                    </button>
                  </div>

                  {/* Baris kontrol: acak, sebelumnya, jeda/putar, berikutnya, volume */}
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                    <button
                      type="button"
                      disabled={music.tracks.length === 0}
                      onClick={music.toggleShuffle}
                      className={`min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                        music.shuffle ? 'btn-accent' : 'bg-white/10 hover:bg-white/16'
                      }`}
                      aria-label={music.shuffle ? 'Matikan acak lagu' : 'Acak lagu'}
                      aria-pressed={music.shuffle}
                      title={music.shuffle ? 'Acak aktif' : 'Acak mati'}
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={music.tracks.length === 0}
                        onClick={music.prevTrack}
                        className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/16 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label="Lagu sebelumnya"
                        title="Sebelumnya"
                      >
                        <SkipBack className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={music.tracks.length === 0}
                        onClick={music.togglePlay}
                        className="min-h-[38px] min-w-[44px] rounded-xl btn-accent flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label={music.isPlaying ? 'Jeda musik' : 'Putar musik'}
                        title={music.isPlaying ? 'Jeda' : 'Putar'}
                      >
                        {music.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>

                      <button
                        type="button"
                        disabled={music.tracks.length === 0}
                        onClick={music.nextTrack}
                        className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 hover:bg-white/16 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        aria-label="Lagu berikutnya"
                        title="Berikutnya"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setVolumeOpen((v) => !v)}
                      className={`min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                        volumeOpen ? 'btn-accent' : 'bg-white/10 hover:bg-white/16'
                      }`}
                      aria-label="Atur volume"
                      title="Volume"
                    >
                      {music.muted || music.volume === 0 ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
