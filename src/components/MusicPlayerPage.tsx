import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  buildManagedPlaylist,
  describeTrackLocation,
  loadBundledMusicTracks,
} from '../lib/musicLoader';
import type { MusicTrack, PlaylistState } from '../types';
import { PageHeader } from './PageHeader';

export interface MusicController {
  tracks: MusicTrack[];
  allTracks: MusicTrack[];
  currentIndex: number;
  defaultTrackIndex: number;
  currentTrack: MusicTrack | null;
  isPlaying: boolean;
  shuffle: boolean;
  volume: number;
  muted: boolean;
  currentTime: number;
  duration: number;
  fileMissing: boolean;
  allFailed: boolean;
  errorMessage: string | null;
  togglePlay: () => void;
  selectTrack: (idx: number, autoPlay?: boolean) => void;
  playTrackFromGesture: (idx: number, overrideTracks?: MusicTrack[]) => Promise<boolean>;
  nextTrack: () => void;
  prevTrack: () => void;
  toggleShuffle: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  seekTo: (t: number) => void;
}

const ALL_FAILED_MESSAGE =
  'Semua lagu gagal diputar. Pastikan file audio valid dan ada di public/music/ atau Halaman Admin.';

export function useMusicPlayer(
  extraTracks: MusicTrack[] = [],
  playlistState?: PlaylistState | null
): MusicController {
  const bundledTracks = useMemo(() => loadBundledMusicTracks(), []);
  const managed = useMemo(
    () => buildManagedPlaylist(bundledTracks, extraTracks, playlistState),
    [bundledTracks, extraTracks, playlistState]
  );
  const tracks = managed.playableTracks;
  const allTracks = managed.allTracks;
  const defaultTrackIndex = managed.defaultPlayIndex;

  const tracksRef = useRef<MusicTrack[]>(tracks);
  tracksRef.current = tracks;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedSrcRef = useRef<string>('');
  const blobUrlCacheRef = useRef<Map<string, string>>(new Map());
  const loadIdRef = useRef<number>(0);
  const handledFailureLoadIdRef = useRef<number>(-1);
  const inGestureLoopRef = useRef<boolean>(false);
  const failedIndicesRef = useRef<Set<number>>(new Set());
  const shouldAutoPlayRef = useRef<boolean>(false);
  const userSelectedRef = useRef<boolean>(false);

  const [currentIndex, setCurrentIndex] = useState(defaultTrackIndex);
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;

  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  // Acak mati di awal
  const [shuffle, setShuffle] = useState(false);
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;

  const [volume, setVolumeState] = useState(0.75);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fileMissing, setFileMissing] = useState(false);
  const [allFailed, setAllFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pickNextIndex = (fromIdx: number, exclude?: Set<number>): number | null => {
    const len = tracksRef.current.length;
    if (len <= 0) return null;

    const candidates: number[] = [];
    for (let i = 0; i < len; i++) {
      if (!exclude?.has(i)) candidates.push(i);
    }
    if (candidates.length === 0) return null;

    if (shuffleRef.current && candidates.length > 1) {
      const others = candidates.filter((i) => i !== fromIdx);
      const pool = others.length > 0 ? others : candidates;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    for (let step = 1; step <= len; step++) {
      const idx = (fromIdx + step) % len;
      if (!exclude?.has(idx)) return idx;
    }
    return null;
  };

  const stopWithAllFailed = (audio?: HTMLAudioElement | null) => {
    if (audio) audio.pause();
    shouldAutoPlayRef.current = false;
    setIsPlaying(false);
    setFileMissing(true);
    setAllFailed(true);
    setErrorMessage(ALL_FAILED_MESSAGE);
  };

  const getPlayableSrc = (fileUrl: string): string =>
    blobUrlCacheRef.current.get(fileUrl) || fileUrl;

  const fetchLocalBlobUrl = async (fileUrl: string): Promise<string | null> => {
    if (!fileUrl.startsWith('./music/') && !fileUrl.startsWith('/music/')) return null;
    const existing = blobUrlCacheRef.current.get(fileUrl);
    if (existing) return existing;
    try {
      const res = await fetch(fileUrl);
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;
      const objUrl = URL.createObjectURL(blob);
      blobUrlCacheRef.current.set(fileUrl, objUrl);
      return objUrl;
    } catch {
      return null;
    }
  };

  const loadTrackRef = useRef<(idx: number, autoPlay: boolean, resetTime?: boolean) => void>(() => {});
  const handleFailureRef = useRef<(idx: number, loadId: number, err?: unknown) => void>(() => {});

  loadTrackRef.current = (idx: number, autoPlay: boolean, resetTime = true) => {
    const audio = audioRef.current;
    const list = tracksRef.current;
    if (!audio || list.length === 0) return;

    const clamped = ((idx % list.length) + list.length) % list.length;
    const target = list[clamped];
    const thisLoadId = ++loadIdRef.current;
    const isSameFile = loadedSrcRef.current === target.file;
    const playableSrc = getPlayableSrc(target.file);

    currentIndexRef.current = clamped;
    setCurrentIndex(clamped);
    shouldAutoPlayRef.current = autoPlay;

    if (!isSameFile) {
      loadedSrcRef.current = target.file;
      setCurrentTime(0);
      setDuration(0);
      audio.src = playableSrc;
      audio.load();
    } else if (autoPlay) {
      if (audio.error || audio.readyState === 0) {
        setCurrentTime(0);
        setDuration(0);
        audio.src = playableSrc;
        audio.load();
      } else if (resetTime) {
        setCurrentTime(0);
        audio.currentTime = 0;
      }
    }

    if (autoPlay) {
      audio
        .play()
        .then(() => {
          if (loadIdRef.current !== thisLoadId) return;
          failedIndicesRef.current.clear();
          setIsPlaying(true);
          setFileMissing(false);
          setAllFailed(false);
          setErrorMessage(null);
        })
        .catch((err) => {
          if (loadIdRef.current !== thisLoadId) return;
          handleFailureRef.current(clamped, thisLoadId, err);
        });
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  handleFailureRef.current = (failedIdx: number, loadId: number, err?: unknown) => {
    if (inGestureLoopRef.current) return;
    if (loadId !== loadIdRef.current) return;
    if (handledFailureLoadIdRef.current === loadId) return;

    const errName = (err as { name?: string } | undefined)?.name;
    if (errName === 'AbortError') return;

    handledFailureLoadIdRef.current = loadId;

    if (errName === 'NotAllowedError') {
      shouldAutoPlayRef.current = false;
      setIsPlaying(false);
      setErrorMessage('Ketuk tombol putar untuk menyalakan lagu.');
      return;
    }

    const list = tracksRef.current;
    const audio = audioRef.current;
    const target = list[failedIdx];

    // Fallback untuk WebView Android yang gagal streaming langsung dari https://localhost/music/...
    if (
      audio &&
      target &&
      shouldAutoPlayRef.current &&
      (target.file.startsWith('./music/') || target.file.startsWith('/music/')) &&
      !blobUrlCacheRef.current.has(target.file)
    ) {
      void fetchLocalBlobUrl(target.file).then((blobUrl) => {
        if (loadIdRef.current !== loadId || !audioRef.current) return;
        if (blobUrl) {
          const retryLoadId = ++loadIdRef.current;
          loadedSrcRef.current = target.file;
          audio.src = blobUrl;
          audio.load();
          audio
            .play()
            .then(() => {
              if (loadIdRef.current !== retryLoadId) return;
              failedIndicesRef.current.clear();
              setIsPlaying(true);
              setFileMissing(false);
              setAllFailed(false);
              setErrorMessage(null);
            })
            .catch((retryErr) => {
              if (loadIdRef.current !== retryLoadId) return;
              handleFailureRef.current(failedIdx, retryLoadId, retryErr);
            });
          return;
        }
        failedIndicesRef.current.add(failedIdx);
        if (failedIndicesRef.current.size >= tracksRef.current.length) {
          stopWithAllFailed(audio);
          return;
        }
        setFileMissing(true);
        setAllFailed(false);
        const nextIdx = pickNextIndex(failedIdx, failedIndicesRef.current);
        if (nextIdx === null) {
          stopWithAllFailed(audio);
          return;
        }
        loadTrackRef.current(nextIdx, true);
      });
      return;
    }

    failedIndicesRef.current.add(failedIdx);

    if (failedIndicesRef.current.size >= list.length) {
      stopWithAllFailed(audio);
      return;
    }

    setFileMissing(true);
    setAllFailed(false);

    if (!shouldAutoPlayRef.current) {
      setIsPlaying(false);
      return;
    }

    const nextIdx = pickNextIndex(failedIdx, failedIndicesRef.current);
    if (nextIdx === null) {
      stopWithAllFailed(audio);
      return;
    }

    loadTrackRef.current(nextIdx, true);
  };

  useEffect(() => {
    const audio = audioRef.current;
    failedIndicesRef.current.clear();
    setAllFailed(false);
    setErrorMessage(null);

    if (tracks.length === 0) {
      shouldAutoPlayRef.current = false;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      loadedSrcRef.current = '';
      currentIndexRef.current = 0;
      setCurrentIndex(0);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setFileMissing(false);
      return;
    }

    let safeIdx = currentIndex;
    if (!userSelectedRef.current && !isPlayingRef.current) {
      safeIdx = defaultTrackIndex;
    } else if (safeIdx >= tracks.length || safeIdx < 0) {
      safeIdx = defaultTrackIndex < tracks.length ? defaultTrackIndex : 0;
    }

    if (safeIdx !== currentIndex) {
      setCurrentIndex(safeIdx);
      currentIndexRef.current = safeIdx;
    }

    const activeTrack = tracks[safeIdx];
    if (audio && activeTrack && loadedSrcRef.current !== activeTrack.file) {
      shouldAutoPlayRef.current = false;
      audio.pause();
      setIsPlaying(false);
      loadedSrcRef.current = activeTrack.file;
      audio.src = getPlayableSrc(activeTrack.file);
      audio.load();
      setCurrentTime(0);
      setDuration(0);
      setFileMissing(false);
    }
  }, [currentIndex, defaultTrackIndex, tracks]);

  const currentTrack = tracks.length > 0 ? tracks[currentIndex] || tracks[0] : null;

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = volume;
    audioRef.current = audio;

    const initial = tracksRef.current[defaultTrackIndex] || tracksRef.current[0];
    if (initial) {
      loadedSrcRef.current = initial.file;
      audio.src = getPlayableSrc(initial.file);
    }

    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onDur = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setFileMissing(false);
    };
    const onPlaying = () => {
      failedIndicesRef.current.clear();
      setIsPlaying(true);
      setFileMissing(false);
      setAllFailed(false);
      setErrorMessage(null);
    };
    const onErr = () => {
      handleFailureRef.current(currentIndexRef.current, loadIdRef.current);
    };
    const onEnd = () => {
      const len = tracksRef.current.length;
      if (len <= 0) return;
      failedIndicesRef.current.clear();
      const nextIdx = pickNextIndex(currentIndexRef.current);
      if (nextIdx === null) return;
      loadTrackRef.current(nextIdx, true);
    };

    const pauseOnLeave = () => {
      shouldAutoPlayRef.current = false;
      audio.pause();
      setIsPlaying(false);
    };
    const onVisibility = () => {
      if (document.hidden) pauseOnLeave();
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onDur);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('error', onErr);
    audio.addEventListener('ended', onEnd);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pauseOnLeave);
    window.addEventListener('beforeunload', pauseOnLeave);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onDur);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('error', onErr);
      audio.removeEventListener('ended', onEnd);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pauseOnLeave);
      window.removeEventListener('beforeunload', pauseOnLeave);
      audioRef.current = null;
      loadedSrcRef.current = '';
      for (const objUrl of blobUrlCacheRef.current.values()) {
        URL.revokeObjectURL(objUrl);
      }
      blobUrlCacheRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || tracksRef.current.length === 0) return;
    userSelectedRef.current = true;
    if (isPlayingRef.current) {
      shouldAutoPlayRef.current = false;
      audio.pause();
      setIsPlaying(false);
    } else {
      failedIndicesRef.current.clear();
      setAllFailed(false);
      setFileMissing(false);
      setErrorMessage(null);
      loadTrackRef.current(currentIndexRef.current, true, false);
    }
  };

  const selectTrack = (idx: number, autoPlay = true) => {
    if (tracksRef.current.length === 0) return;
    userSelectedRef.current = true;
    failedIndicesRef.current.clear();
    setAllFailed(false);
    setFileMissing(false);
    setErrorMessage(null);
    loadTrackRef.current(idx, autoPlay);
  };

  // Memutar lagu langsung dari tap pengguna agar lolos kebijakan autoplay mobile/WebView.
  // Jika satu file gagal diputar (atau perlu fallback Blob di Capacitor), coba lanjut otomatis.
  const playTrackFromGesture = async (
    startIdx: number,
    overrideTracks?: MusicTrack[]
  ): Promise<boolean> => {
    const audio = audioRef.current;
    const list =
      overrideTracks && overrideTracks.length > 0 ? overrideTracks : tracksRef.current;
    if (overrideTracks && overrideTracks.length > 0) {
      tracksRef.current = overrideTracks;
    }
    if (!audio || list.length === 0) {
      stopWithAllFailed(audio);
      return false;
    }

    userSelectedRef.current = true;
    const tried = new Set<number>();
    failedIndicesRef.current.clear();
    setAllFailed(false);
    setFileMissing(false);
    setErrorMessage(null);
    inGestureLoopRef.current = true;

    let candidate: number | null = ((startIdx % list.length) + list.length) % list.length;

    try {
      while (candidate !== null && tried.size < list.length) {
        tried.add(candidate);
        const target = list[candidate];
        const thisLoadId = ++loadIdRef.current;
        handledFailureLoadIdRef.current = thisLoadId;
        currentIndexRef.current = candidate;
        setCurrentIndex(candidate);
        shouldAutoPlayRef.current = true;
        setCurrentTime(0);
        setDuration(0);

        const playableSrc = getPlayableSrc(target.file);
        if (loadedSrcRef.current !== target.file) {
          loadedSrcRef.current = target.file;
          audio.src = playableSrc;
          audio.load();
        } else if (audio.error || audio.readyState === 0) {
          audio.src = playableSrc;
          audio.load();
        } else {
          audio.currentTime = 0;
        }

        try {
          await audio.play();
          failedIndicesRef.current.clear();
          setIsPlaying(true);
          setFileMissing(false);
          setAllFailed(false);
          setErrorMessage(null);
          return true;
        } catch (err) {
          const errName = (err as { name?: string } | undefined)?.name;
          if (errName === 'NotAllowedError') {
            shouldAutoPlayRef.current = false;
            setIsPlaying(false);
            setErrorMessage('Ketuk tombol putar untuk menyalakan lagu.');
            return false;
          }

          if (!blobUrlCacheRef.current.has(target.file)) {
            const blobUrl = await fetchLocalBlobUrl(target.file);
            if (blobUrl) {
              try {
                audio.src = blobUrl;
                audio.load();
                await audio.play();
                failedIndicesRef.current.clear();
                setIsPlaying(true);
                setFileMissing(false);
                setAllFailed(false);
                setErrorMessage(null);
                return true;
              } catch {
                // Tetap lanjut ke lagu berikutnya jika fallback Blob juga gagal
              }
            }
          }

          failedIndicesRef.current.add(candidate);
          candidate = pickNextIndex(candidate, tried);
        }
      }

      stopWithAllFailed(audio);
      return false;
    } finally {
      inGestureLoopRef.current = false;
    }
  };

  const nextTrack = () => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    userSelectedRef.current = true;
    failedIndicesRef.current.clear();
    setAllFailed(false);
    setFileMissing(false);
    setErrorMessage(null);
    const nextIdx = pickNextIndex(currentIndexRef.current);
    if (nextIdx === null) return;
    loadTrackRef.current(nextIdx, shouldAutoPlayRef.current || isPlayingRef.current);
  };

  const prevTrack = () => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    userSelectedRef.current = true;
    failedIndicesRef.current.clear();
    setAllFailed(false);
    setFileMissing(false);
    setErrorMessage(null);
    const prevIdx = (currentIndexRef.current - 1 + list.length) % list.length;
    loadTrackRef.current(prevIdx, shouldAutoPlayRef.current || isPlayingRef.current);
  };

  const seekTo = (t: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(t)) return;
    audio.currentTime = t;
    setCurrentTime(t);
  };

  return {
    tracks,
    allTracks,
    currentIndex,
    defaultTrackIndex,
    currentTrack,
    isPlaying,
    shuffle,
    volume,
    muted,
    currentTime,
    duration,
    fileMissing,
    allFailed,
    errorMessage,
    togglePlay,
    selectTrack,
    playTrackFromGesture,
    nextTrack,
    prevTrack,
    toggleShuffle: () => setShuffle((s) => !s),
    setVolume: (v: number) => {
      setMuted(false);
      setVolumeState(Math.max(0, Math.min(1, v)));
    },
    toggleMute: () => setMuted((m) => !m),
    seekTo,
  };
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function MusicPlayerPage({
  player,
  onBack,
}: {
  player: MusicController;
  onBack: () => void;
}) {
  const hasTracks = player.tracks.length > 0 && player.currentTrack !== null;
  const activeTrack = player.currentTrack;

  return (
    <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Ruang Musik"
        subtitle={
          hasTracks
            ? `${player.tracks.length} lagu · Tambah lewat Halaman Admin`
            : 'Belum ada lagu · Tambah lewat Halaman Admin'
        }
        onBack={onBack}
      />

      <div className="surface-panel rounded-2xl p-6 sm:p-7 mb-5 space-y-5">
        {/* Spinning Cosmic Vinyl Cover */}
        <div className="flex flex-col items-center gap-3">
          <div
            className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full border-2 border-white/20 overflow-hidden shadow-2xl"
            style={{
              boxShadow: player.isPlaying
                ? '0 0 36px -6px var(--theme-accent), 0 12px 28px rgba(0,0,0,0.6)'
                : '0 12px 28px rgba(0,0,0,0.5)',
              animation: 'vinylSpin 10s linear infinite',
              animationPlayState: player.isPlaying ? 'running' : 'paused',
            }}
          >
            <img
              src="/pwa-192x192.png"
              alt="Cover Semesta Amalia"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 m-auto w-7 h-7 rounded-full bg-[#0f1024] border-2 border-white/35" />
          </div>

          {/* Live Equalizer Bars */}
          <div className="flex items-end justify-center gap-1 h-5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((bar) => (
              <span
                key={bar}
                className="w-1 rounded-full eq-bar"
                style={{
                  backgroundColor: bar % 2 === 0 ? 'var(--theme-accent)' : 'var(--theme-secondary)',
                  height: player.isPlaying ? '100%' : '25%',
                  animationDelay: `${bar * 0.14}s`,
                  animationPlayState: player.isPlaying ? 'running' : 'paused',
                }}
              />
            ))}
          </div>
        </div>

        <div className="text-center">
          <p className="text-xs mb-1 tabular-nums" style={{ color: 'var(--theme-accent)' }}>
            {hasTracks ? `Track ${player.currentIndex + 1} / ${player.tracks.length}` : 'Belum ada lagu aktif'}
          </p>
          <h3 className="font-display text-3xl font-semibold leading-tight">
            {activeTrack ? activeTrack.judul : 'Playlist masih kosong'}
          </h3>
          <p className="text-xs mt-1 truncate" style={{ color: 'var(--theme-text-muted)' }}>
            {activeTrack
              ? `${activeTrack.artis || 'Musik Semesta Amalia'} · ${describeTrackLocation(activeTrack).badge}`
              : 'Tambahkan atau aktifkan lagu lewat Halaman Admin untuk mulai memutar musik.'}
          </p>
        </div>

        {/* Progress */}
        <div>
          <input
            type="range"
            min={0}
            max={player.duration || 100}
            step={1}
            disabled={!hasTracks}
            value={Math.min(player.currentTime, player.duration || 100)}
            onChange={(e) => player.seekTo(Number(e.target.value))}
            className="w-full accent-[var(--theme-accent)] cursor-pointer disabled:opacity-40"
            aria-label="Posisi lagu"
          />
          <div className="flex justify-between text-[11px] tabular-nums mt-1" style={{ color: 'var(--theme-text-muted)' }}>
            <span>{formatTime(player.currentTime)}</span>
            <span>{formatTime(player.duration)}</span>
          </div>
        </div>

        {/* Transport buttons */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={!hasTracks}
            onClick={player.toggleShuffle}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              player.shuffle ? 'btn-accent' : 'bg-white/10 hover:bg-white/15'
            }`}
            aria-label={player.shuffle ? 'Matikan acak lagu' : 'Acak lagu'}
            aria-pressed={player.shuffle}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={!hasTracks}
            onClick={player.prevTrack}
            className="min-h-[48px] min-w-[48px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Lagu sebelumnya"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={!hasTracks}
            onClick={player.togglePlay}
            className="min-h-[58px] min-w-[58px] rounded-full btn-accent flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label={player.isPlaying ? 'Jeda lagu' : 'Putar lagu'}
          >
            {player.isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </button>

          <button
            type="button"
            disabled={!hasTracks}
            onClick={player.nextTrack}
            className="min-h-[48px] min-w-[48px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Lagu berikutnya"
          >
            <SkipForward className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={player.toggleMute}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            aria-label={player.muted ? 'Nyalakan suara' : 'Bisukan suara'}
          >
            {player.muted || player.volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Volume */}
        <div className="flex items-center gap-3 max-w-xs mx-auto">
          <Volume2 className="w-4 h-4 shrink-0 opacity-70" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={player.muted ? 0 : player.volume}
            onChange={(e) => player.setVolume(Number(e.target.value))}
            className="flex-1 accent-[var(--theme-accent)] cursor-pointer"
            aria-label="Volume"
          />
          <span className="text-xs w-9 text-right tabular-nums" style={{ color: 'var(--theme-text-muted)' }}>
            {Math.round((player.muted ? 0 : player.volume) * 100)}%
          </span>
        </div>

        {hasTracks && (player.errorMessage || player.fileMissing) && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-300/25 p-3.5 text-xs leading-relaxed text-amber-100" role="alert">
            {player.errorMessage ? (
              player.errorMessage
            ) : (
              <>
                File <span className="font-mono">{activeTrack?.file}</span> gagal diputar atau belum ditemukan.
              </>
            )}
          </div>
        )}
      </div>

      {/* Playlist */}
      <div className="surface-panel rounded-2xl p-3 space-y-1">
        {!hasTracks ? (
          <p className="text-xs text-center py-5 px-3" style={{ color: 'var(--theme-text-muted)' }}>
            Belum ada musik. Masuk ke menu <span className="font-semibold text-white/90">Admin</span> untuk menambahkan lagu.
          </p>
        ) : (
          player.tracks.map((track, idx) => {
            const active = idx === player.currentIndex;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => player.selectTrack(idx, true)}
                className={`w-full min-h-[52px] px-4 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                  active ? 'bg-white/15' : 'hover:bg-white/8'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate" style={active ? { color: 'var(--theme-accent)' } : undefined}>
                    {idx + 1}. {track.judul}
                  </p>
                  <p className="text-[11px] truncate" style={{ color: 'var(--theme-text-muted)' }}>
                    {track.artis || (track.file.startsWith('data:') ? 'Audio tersimpan' : track.file)}
                  </p>
                </div>
                {active && player.isPlaying && (
                  <span className="text-[11px] shrink-0" style={{ color: 'var(--theme-accent)' }}>
                    Diputar
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
