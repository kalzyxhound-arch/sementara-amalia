import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Send,
  Shuffle,
  Terminal as TerminalIcon,
} from 'lucide-react';
import { KATA_PROGRAMMER, SITE_CONFIG } from '@/config.js';
import { FloatingCodeUniverse3D } from './FloatingCodeUniverse3D';
import { PageHeader } from './PageHeader';

interface TerminalMiniPageProps {
  onBack: () => void;
  liteMode?: boolean;
}

interface TermEntry {
  id: number;
  kind: 'system' | 'cmd' | 'code' | 'ok' | 'info';
  text: string;
}

const BOOT_SEQUENCE: Omit<TermEntry, 'id'>[] = [
  { kind: 'system', text: 'INITIALIZING AMALIA UNIVERSE...' },
  { kind: 'system', text: 'CONNECTING TO AMALIA...' },
  { kind: 'ok', text: 'ACCESS GRANTED · HEART CONNECTION ESTABLISHED' },
  { kind: 'info', text: 'Ketik perintah (help, about, status, memories, love, universe, amalia, restart)' },
];

const COMMAND_RESPONSES: Record<string, { kind: TermEntry['kind']; lines: string[] }> = {
  help: {
    kind: 'info',
    lines: [
      'Perintah yang tersedia:',
      '  help      → daftar perintah',
      '  about     → tentang Semesta Amalia',
      '  status    → status sistem saat ini',
      '  memories  → status memori & kenangan',
      '  love      → protokol kasih sayang',
      '  universe  → informasi dunia 3D',
      '  amalia    → pesan khusus untuk Amalia',
      '  date      → hitung mundur singkat menuju 2027',
      '  restart   → ulangi animasi boot sistem',
      '  clear     → bersihkan layar terminal',
    ],
  },
  about: {
    kind: 'ok',
    lines: [
      'SEMESTA_AMALIA v3.0 — Living 3D Programmer Universe',
      'Dibuat khusus sebagai hadiah digital untuk Amalia.',
      'Modul aktif: Buku 3D, Galeri 3D, Pohon 30 Alasan, Kapsul & Mood,',
      '2027 Kembang Api, Ruang Musik, 5 Mini Game, dan AI Bintang.',
    ],
  },
  status: {
    kind: 'ok',
    lines: [
      'SYSTEM STATUS       : STABLE (ONLINE)',
      'LOVE_PROTOCOL       : ACTIVE',
      'HEARTBEAT_SYNC      : 100%',
      'DISTANCE_ERROR      : 404: DISTANCE NOT FOUND',
      'CORE_PROCESS        : LOVE.exe RUNNING',
    ],
  },
  memories: {
    kind: 'code',
    lines: [
      'COMPILING BEAUTIFUL MEMORIES...',
      'MEMORY LOADED: [Buku Tentang Amalia — 61 halaman asli]',
      'MEMORY LOADED: [Pohon 30 Alasan — lentera aktif]',
      'MEMORY LOADED: [Galeri Foto 3D — 5 bingkai siap]',
      'Catatan: Kenangan bertanda [ISI SENDIRI] siap dilengkapi di config.js.',
    ],
  },
  love: {
    kind: 'ok',
    lines: [
      'HEART CONNECTION ESTABLISHED',
      'LOVE.exe RUNNING — tanpa bug, tanpa batas waktu.',
      'if (kamu.capek) { aku.dengerin(); }',
      'Terima kasih sudah tetap memberi kabar, meski hanya satu baris.',
    ],
  },
  universe: {
    kind: 'code',
    lines: [
      'BUILDING OUR LITTLE UNIVERSE...',
      'Nebula Shader      : ONLINE',
      'Aurora Ribbon      : ONLINE',
      'Shooting Stars     : ONLINE',
      'Live Anime Rig     : ONLINE (blink / breath / wave / tail)',
      'YOU ARE MY FAVORITE UNIVERSE.',
    ],
  },
  amalia: {
    kind: 'ok',
    lines: [
      'AMALIA_CORE.exe -> EXECUTING...',
      'Halo, Amalia. Kamu tidak harus selalu kuat sendirian.',
      'Semoga di 2027 nanti kita bisa bertemu langsung dengan tenang.',
      'FOREVER_CONNECTED · Jaga kesehatan dan jangan lupa istirahat ya.',
    ],
  },
  date: {
    kind: 'info',
    lines: [
      `Target spesial: ${SITE_CONFIG.labelTarget}`,
      'status: menunggu waktu yang tepat untuk bertemu.',
    ],
  },
};

export function TerminalMiniPage({ onBack, liteMode = false }: TerminalMiniPageProps) {
  const lines = KATA_PROGRAMMER as string[];
  const nextIdRef = useRef(100);
  const logEndRef = useRef<HTMLDivElement>(null);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [entries, setEntries] = useState<TermEntry[]>(() =>
    BOOT_SEQUENCE.map((b, i) => ({ id: i + 1, ...b }))
  );
  const [typedText, setTypedText] = useState('');
  const [targetLine, setTargetLine] = useState(lines[0]);
  const [typingDone, setTypingDone] = useState(false);

  const [commandInput, setCommandInput] = useState('');
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [booting, setBooting] = useState(false);
  const [autoStream, setAutoStream] = useState(true);

  // Typewriter effect for the active glowing code line
  useEffect(() => {
    if (paused) return;
    if (typedText.length >= targetLine.length) {
      setTypingDone(true);
      return;
    }
    setTypingDone(false);
    const delayMs = Math.max(12, Math.round(34 / speed));
    const timer = window.setTimeout(() => {
      setTypedText(targetLine.slice(0, typedText.length + 1));
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [typedText, targetLine, paused, speed]);

  // Subtle ambient auto-cycling stream when idle & unpaused
  useEffect(() => {
    if (paused || !autoStream || !typingDone || booting) return;
    const holdMs = Math.max(2200, Math.round(4600 / speed));
    const timer = window.setTimeout(() => {
      const next = (selectedIdx + 1) % lines.length;
      setSelectedIdx(next);
      setTargetLine(lines[next]);
      setTypedText('');
      setTypingDone(false);
    }, holdMs);
    return () => window.clearTimeout(timer);
  }, [paused, autoStream, typingDone, booting, selectedIdx, lines, speed]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  const appendEntries = (newItems: Omit<TermEntry, 'id'>[]) => {
    setEntries((prev) => {
      const stamped = newItems.map((item) => {
        nextIdRef.current += 1;
        return { id: nextIdRef.current, ...item };
      });
      return [...prev.slice(-26), ...stamped];
    });
  };

  const runLine = (idx: number) => {
    const line = lines[idx];
    setSelectedIdx(idx);
    setTargetLine(line);
    setTypedText('');
    setTypingDone(false);
    appendEntries([{ kind: 'code', text: `$ ${line}` }]);
  };

  const runRandom = () => {
    const idx = Math.floor(Math.random() * lines.length);
    runLine(idx);
  };

  const restartBoot = () => {
    setBooting(true);
    setEntries([]);
    setTypedText('');
    setTargetLine('INITIALIZING AMALIA UNIVERSE...');
    setTypingDone(false);
    BOOT_SEQUENCE.forEach((step, idx) => {
      window.setTimeout(() => {
        nextIdRef.current += 1;
        setEntries((prev) => [...prev, { id: nextIdRef.current, ...step }]);
        if (idx === BOOT_SEQUENCE.length - 1) {
          setBooting(false);
          setSelectedIdx(0);
          setTargetLine(lines[0]);
          setTypedText('');
        }
      }, idx * Math.round(420 / speed));
    });
  };

  const handleCommand = (e: FormEvent) => {
    e.preventDefault();
    const raw = commandInput.trim();
    if (!raw) return;
    const cmd = raw.toLowerCase();
    setCommandInput('');
    appendEntries([{ kind: 'cmd', text: `amalia@universe:~$ ${raw}` }]);

    if (cmd === 'clear') {
      setEntries([]);
      return;
    }
    if (cmd === 'restart') {
      restartBoot();
      return;
    }
    if (cmd === 'music') {
      appendEntries([{ kind: 'info', text: 'Gunakan menu Ruang Musik di beranda atau dock bawah untuk memutar lagu.' }]);
      return;
    }
    if (cmd === 'ls') {
      appendEntries([{ kind: 'code', text: 'buku-3d/  galeri-3d/  pohon-30-alasan/  kapsul-mood/  musik/  game/  ai-bintang/' }]);
      return;
    }

    const found = COMMAND_RESPONSES[cmd];
    if (found) {
      appendEntries(found.lines.map((line) => ({ kind: found.kind, text: line })));
    } else {
      appendEntries([
        {
          kind: 'system',
          text: `Perintah "${raw}" tidak dikenal. Ketik "help" untuk melihat daftar perintah.`,
        },
      ]);
    }
  };

  const copyLine = (line: string, idx: number) => {
    navigator.clipboard?.writeText(line).catch(() => {});
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1600);
  };

  return (
    <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Living 3D Programmer Terminal"
        subtitle="Ruang kode hidup & 30 kalimat programmer orisinal"
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={runRandom}
            className="min-h-[42px] px-3.5 rounded-xl btn-accent text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>Acak</span>
          </button>
        }
      />

      {/* 3D Living Code Hero Stage */}
      <div className="relative h-48 sm:h-56 rounded-3xl overflow-hidden border border-fuchsia-300/20 bg-gradient-to-br from-[#070611] via-[#170c2e] to-[#081326] shadow-2xl mb-5 flex items-center justify-center">
        <FloatingCodeUniverse3D
          mode="terminal"
          paused={paused}
          speed={speed}
          liteMode={liteMode}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(244,167,201,0.18) 0%, rgba(124,196,255,0.08) 38%, rgba(7,6,17,0.72) 88%)',
          }}
        />
        <div className="relative z-10 text-center px-5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono tracking-widest uppercase mb-2 px-3 py-1 rounded-full bg-black/50 border border-emerald-400/35 text-emerald-300">
            <span className={`w-2 h-2 rounded-full bg-emerald-400 ${paused ? '' : 'animate-pulse'}`} />
            <span>{booting ? 'BOOTING SYSTEM' : paused ? 'SYSTEM PAUSED' : 'SYSTEM ONLINE · LOVE.exe'}</span>
          </div>
          <p
            className="font-mono text-sm sm:text-lg font-medium min-h-[3.2rem] flex items-center justify-center"
            style={{
              color: '#ffe4f2',
              textShadow: '0 0 18px rgba(244,167,201,0.65), 0 0 32px rgba(124,196,255,0.35)',
            }}
          >
            <span>{typedText}</span>
            <span className={`inline-block w-2.5 h-5 ml-1 bg-[#f4a7c9] align-middle ${paused ? 'opacity-50' : 'animate-pulse'}`} />
          </p>
        </div>
      </div>

      {/* Interactive Terminal Workstation */}
      <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#090814]/95 shadow-2xl mb-6">
        {/* Console toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/10 bg-white/[0.04]">
          <div className="flex items-center gap-2">
            <TerminalIcon className="w-3.5 h-3.5 text-[#f4a7c9]" />
            <span className="text-xs font-mono text-white/75">felix@semesta-amalia</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] font-medium text-white flex items-center gap-1 cursor-pointer"
              aria-label={paused ? 'Lanjutkan animasi' : 'Jeda animasi'}
            >
              {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span>{paused ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={restartBoot}
              className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] font-medium text-white flex items-center gap-1 cursor-pointer"
              aria-label="Mulai ulang animasi"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restart</span>
            </button>

            <div className="flex items-center rounded-lg bg-black/40 border border-white/12 p-0.5">
              {([0.5, 1, 2] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`min-h-[26px] px-2 rounded-md text-[10px] font-mono cursor-pointer transition-colors ${
                    speed === s ? 'btn-accent font-semibold' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAutoStream((a) => !a)}
              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-mono cursor-pointer border ${
                autoStream
                  ? 'border-sky-300/40 bg-sky-400/15 text-sky-200'
                  : 'border-white/12 bg-white/5 text-white/60'
              }`}
            >
              Auto {autoStream ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() => copyLine(lines[selectedIdx], selectedIdx)}
              className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-[11px] text-white/90 flex items-center gap-1 cursor-pointer"
            >
              {copiedIdx === selectedIdx ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedIdx === selectedIdx ? 'Disalin' : 'Salin'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable console output */}
        <div className="p-4 sm:p-5 font-mono text-xs sm:text-sm space-y-1.5 max-h-64 overflow-y-auto">
          {entries.map((entry) => {
            const colorClass =
              entry.kind === 'ok'
                ? 'text-[#f4a7c9]'
                : entry.kind === 'cmd'
                ? 'text-[#7cc4ff]'
                : entry.kind === 'system'
                ? 'text-[#f7c99b]'
                : entry.kind === 'code'
                ? 'text-[#96f2d7]'
                : 'text-white/70';
            return (
              <p key={entry.id} className={`${colorClass} leading-relaxed break-words whitespace-pre-wrap`}>
                {entry.text}
              </p>
            );
          })}
          <div ref={logEndRef} />
        </div>

        {/* Quick Command Chips */}
        <div className="px-4 pb-2.5 flex flex-wrap gap-1.5 border-t border-white/8 pt-2.5">
          {['help', 'status', 'memories', 'love', 'universe', 'amalia', 'about'].map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => {
                setCommandInput('');
                appendEntries([{ kind: 'cmd', text: `amalia@universe:~$ ${cmd}` }]);
                const found = COMMAND_RESPONSES[cmd];
                if (found) {
                  appendEntries(found.lines.map((line) => ({ kind: found.kind, text: line })));
                }
              }}
              className="min-h-[30px] px-2.5 rounded-lg bg-white/7 hover:bg-white/14 border border-white/12 text-[11px] font-mono text-[#7cc4ff] cursor-pointer"
            >
              {cmd}
            </button>
          ))}
        </div>

        {/* Live Command Input */}
        <form onSubmit={handleCommand} className="p-3 border-t border-white/12 bg-black/45 flex items-center gap-2">
          <span className="font-mono text-xs text-[#f4a7c9] shrink-0 hidden sm:inline">amalia:~$</span>
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="Ketik perintah (mis. help, love, status, amalia)..."
            className="flex-1 min-h-[42px] px-3 rounded-xl bg-white/[0.06] border border-white/15 font-mono text-xs sm:text-sm text-white outline-none focus:border-[#f4a7c9]/70"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={!commandInput.trim()}
            className="min-h-[42px] px-4 rounded-xl btn-accent text-xs font-semibold flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
            aria-label="Jalankan perintah"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kirim</span>
          </button>
        </form>
      </div>

      {/* All 30 Original Programmer Lines (Preserved!) */}
      <div className="surface-panel rounded-2xl p-3 sm:p-4 space-y-1.5">
        <div className="px-2 pb-2 flex items-center justify-between">
          <h3 className="font-display text-xl font-semibold">30 Kalimat Kode Orisinal</h3>
          <span className="text-[11px] font-mono" style={{ color: 'var(--theme-accent)' }}>
            {selectedIdx + 1} / {lines.length}
          </span>
        </div>
        {lines.map((line, idx) => {
          const active = idx === selectedIdx;
          return (
            <div
              key={idx}
              className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                active ? 'bg-white/14 border border-[#f4a7c9]/35' : 'hover:bg-white/7 border border-transparent'
              }`}
            >
              <button
                type="button"
                onClick={() => runLine(idx)}
                className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer"
              >
                <span className="text-[11px] font-mono tabular-nums shrink-0" style={{ color: 'var(--theme-text-muted)' }}>
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <code className="text-xs sm:text-sm font-mono truncate">{line}</code>
              </button>
              <button
                type="button"
                onClick={() => runLine(idx)}
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center hover:bg-white/12 shrink-0 cursor-pointer"
                aria-label={`Jalankan kalimat ${idx + 1}`}
              >
                <Play className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent)' }} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
