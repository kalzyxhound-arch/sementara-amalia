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
import { MUSIK_LIST } from '@/config.js';
import type { MusicTrack } from '../types';
import { PageHeader } from './PageHeader';

export interface MusicController {
  tracks: MusicTrack[];
  currentIndex: number;
  currentTrack: MusicTrack;
  isPlaying: boolean;
  shuffle: boolean;
  volume: number;
  muted: boolean;
  currentTime: number;
  duration: number;
  fileMissing: boolean;
  togglePlay: () => void;
  selectTrack: (idx: number, autoPlay?: boolean) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  toggleShuffle: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  seekTo: (t: number) => void;
}

export function useMusicPlayer(extraTracks: MusicTrack[] = []): MusicController {
  const tracks = useMemo(
    () => [...(MUSIK_LIST as MusicTrack[]), ...extraTracks],
    [extraTracks]
  );
  const tracksRef = useRef<MusicTrack[]>(tracks);
  tracksRef.current = tracks;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedSrcRef = useRef<string>('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;
  const [volume, setVolumeState] = useState(0.75);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fileMissing, setFileMissing] = useState(false);

  useEffect(() => {
    if (currentIndex >= tracks.length && tracks.length > 0) {
      setCurrentIndex(0);
    }
  }, [currentIndex, tracks.length]);

  const currentTrack = tracks[currentIndex] || tracks[0];

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = volume;
    audioRef.current = audio;

    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onDur = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      setFileMissing(false);
    };
    const onErr = () => {
      setFileMissing(true);
      setIsPlaying(false);
    };
    const onEnd = () => {
      const len = tracksRef.current.length;
      if (len <= 0) return;
      setCurrentIndex((prev) => {
        if (shuffleRef.current && len > 1) {
          let n = Math.floor(Math.random() * len);
          if (n === prev) n = (prev + 1) % len;
          return n;
        }
        return (prev + 1) % len;
      });
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onDur);
    audio.addEventListener('error', onErr);
    audio.addEventListener('ended', onEnd);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onDur);
      audio.removeEventListener('error', onErr);
      audio.removeEventListener('ended', onEnd);
      audioRef.current = null;
      loadedSrcRef.current = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (loadedSrcRef.current === currentTrack.file) return;
    loadedSrcRef.current = currentTrack.file;
    setFileMissing(false);
    setCurrentTime(0);
    setDuration(0);
    audio.src = currentTrack.file;
    audio.load();
    if (isPlaying) {
      audio.play().catch(() => {
        setFileMissing(true);
        setIsPlaying(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.file]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      setFileMissing(false);
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setFileMissing(true);
          setIsPlaying(false);
        });
    }
  };

  const selectTrack = (idx: number, autoPlay = true) => {
    const clamped = ((idx % tracks.length) + tracks.length) % tracks.length;
    setCurrentIndex(clamped);
    if (autoPlay) setIsPlaying(true);
  };

  const nextTrack = () => {
    if (shuffle && tracks.length > 1) {
      let n = Math.floor(Math.random() * tracks.length);
      if (n === currentIndex) n = (currentIndex + 1) % tracks.length;
      setCurrentIndex(n);
    } else {
      setCurrentIndex((i) => (i + 1) % tracks.length);
    }
  };

  const prevTrack = () => {
    setCurrentIndex((i) => (i - 1 + tracks.length) % tracks.length);
  };

  const seekTo = (t: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(t)) return;
    audio.currentTime = t;
    setCurrentTime(t);
  };

  return {
    tracks,
    currentIndex,
    currentTrack,
    isPlaying,
    shuffle,
    volume,
    muted,
    currentTime,
    duration,
    fileMissing,
    togglePlay,
    selectTrack,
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
  return (
    <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Ruang Musik"
        subtitle={`${player.tracks.length} lagu · Tambah lewat Halaman Admin atau public/music/`}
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
            Track {player.currentIndex + 1} / {player.tracks.length}
          </p>
          <h3 className="font-display text-3xl font-semibold leading-tight">
            {player.currentTrack.judul}
          </h3>
          <p className="text-xs mt-1 font-mono" style={{ color: 'var(--theme-text-muted)' }}>
            {player.currentTrack.file}
          </p>
        </div>

        {/* Progress */}
        <div>
          <input
            type="range"
            min={0}
            max={player.duration || 100}
            step={1}
            value={player.currentTime}
            onChange={(e) => player.seekTo(Number(e.target.value))}
            className="w-full accent-[var(--theme-accent)] cursor-pointer"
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
            onClick={player.toggleShuffle}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
              player.shuffle ? 'btn-accent' : 'bg-white/10 hover:bg-white/15'
            }`}
            aria-label="Acak lagu"
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={player.prevTrack}
            className="min-h-[48px] min-w-[48px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
            aria-label="Lagu sebelumnya"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={player.togglePlay}
            className="min-h-[58px] min-w-[58px] rounded-full btn-accent flex items-center justify-center cursor-pointer"
            aria-label={player.isPlaying ? 'Jeda lagu' : 'Putar lagu'}
          >
            {player.isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={player.nextTrack}
            className="min-h-[48px] min-w-[48px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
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

        {player.fileMissing && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-300/25 p-3.5 text-xs leading-relaxed text-amber-100">
            File <span className="font-mono">{player.currentTrack.file}</span> belum ditemukan. Tambahkan file MP3 kamu sendiri ke folder <span className="font-mono">public/music/</span> lalu sesuaikan daftarnya di <span className="font-mono">config.js</span>.
          </div>
        )}
      </div>

      {/* Playlist */}
      <div className="surface-panel rounded-2xl p-3 space-y-1">
        {player.tracks.map((track, idx) => {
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
                <p className="text-[11px] font-mono truncate" style={{ color: 'var(--theme-text-muted)' }}>
                  {track.file}
                </p>
              </div>
              {active && player.isPlaying && (
                <span className="text-[11px] shrink-0" style={{ color: 'var(--theme-accent)' }}>
                  Diputar
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
