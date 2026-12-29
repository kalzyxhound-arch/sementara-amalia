import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gift,
  Heart,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { KUIS_PERTANYAAN, SURAT_RAHASIA } from '@/config.js';
import { PageHeader } from './PageHeader';

type GameId = 'tangkap-hati' | 'cocokkan-kartu' | 'kuis-kita' | 'debug-cinta' | 'labirin';

interface GameProgress {
  scores: Record<string, number>;
  unlocked: string[];
}

const GAME_STORAGE_KEY = 'semesta_amalia_games_v1';

const GAME_META: { id: GameId; judul: string; ringkas: string; targetLabel: string }[] = [
  { id: 'tangkap-hati', judul: 'Tangkap Hati', ringkas: 'Geser penangkap dan kumpulkan hati', targetLabel: 'Target 8 poin' },
  { id: 'cocokkan-kartu', judul: 'Cocokkan Kartu Kenangan', ringkas: 'Temukan semua pasangan simbol', targetLabel: 'Selesaikan level 1' },
  { id: 'kuis-kita', judul: 'Kuis Tentang Kita', ringkas: 'Jawab pertanyaan dari config.js', targetLabel: 'Skor minimal 3' },
  { id: 'debug-cinta', judul: 'Debug Cinta', ringkas: 'Perbaiki potongan kode yang keliru', targetLabel: 'Selesaikan 3 soal' },
  { id: 'labirin', judul: 'Labirin Menuju Amalia', ringkas: 'Arahkan bintang menuju titik akhir', targetLabel: 'Selesaikan level 1' },
];

function playWinChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.09;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  } catch {
    // ignore audio restrictions
  }
}

export function GamesHubPage({ onBack }: { onBack: () => void }) {
  const [progress, setProgress] = useState<GameProgress>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(GAME_STORAGE_KEY) || '{}');
      return {
        scores: saved?.scores && typeof saved.scores === 'object' ? saved.scores : {},
        unlocked: Array.isArray(saved?.unlocked) ? saved.unlocked : [],
      };
    } catch {
      return { scores: {}, unlocked: [] };
    }
  });
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [rewardOpen, setRewardOpen] = useState<GameId | null>(null);
  const [justWon, setJustWon] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }, [progress]);

  const recordWin = (gameId: GameId, score: number) => {
    playWinChime();
    const meta = GAME_META.find((g) => g.id === gameId);
    if (meta) {
      setJustWon(`${meta.judul} berhasil! Surat rahasia sudah terbuka.`);
      window.setTimeout(() => setJustWon(null), 3200);
    }
    setProgress((prev) => ({
      scores: {
        ...prev.scores,
        [gameId]: Math.max(prev.scores[gameId] || 0, score),
      },
      unlocked: prev.unlocked.includes(gameId) ? prev.unlocked : [...prev.unlocked, gameId],
    }));
  };

  if (activeGame) {
    return (
      <div className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
        <PageHeader
          title={GAME_META.find((g) => g.id === activeGame)?.judul || 'Game'}
          subtitle="Skor & hadiah surat rahasia tersimpan otomatis"
          onBack={() => setActiveGame(null)}
        />

        {activeGame === 'tangkap-hati' && (
          <CatchHeartsGame onWin={(s) => recordWin('tangkap-hati', s)} />
        )}
        {activeGame === 'cocokkan-kartu' && (
          <MemoryMatchGame onWin={(s) => recordWin('cocokkan-kartu', s)} />
        )}
        {activeGame === 'kuis-kita' && (
          <QuizGame onWin={(s) => recordWin('kuis-kita', s)} />
        )}
        {activeGame === 'debug-cinta' && (
          <DebugLoveGame onWin={(s) => recordWin('debug-cinta', s)} />
        )}
        {activeGame === 'labirin' && (
          <MazeGame onWin={(s) => recordWin('labirin', s)} />
        )}
      </div>
    );
  }

  return (
    <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-28 anim-rise">
      <PageHeader
        title="Permainan Mini"
        subtitle={`${progress.unlocked.length} / ${GAME_META.length} surat rahasia terbuka`}
        onBack={onBack}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {GAME_META.map((game) => {
          const isUnlocked = progress.unlocked.includes(game.id);
          const best = progress.scores[game.id] || 0;
          return (
            <div key={game.id} className="surface-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-xs mb-1 tabular-nums" style={{ color: 'var(--theme-accent)' }}>
                  Skor terbaik {best} · {game.targetLabel}
                </p>
                <h3 className="font-display text-2xl font-semibold mb-1">{game.judul}</h3>
                <p className="text-sm" style={{ color: 'var(--theme-text-muted)' }}>
                  {game.ringkas}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveGame(game.id)}
                  className="flex-1 min-h-[44px] rounded-xl btn-accent text-xs font-semibold cursor-pointer"
                >
                  Main
                </button>
                <button
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => setRewardOpen(game.id)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                >
                  {isUnlocked ? <Gift className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>{isUnlocked ? 'Hadiah' : 'Terkunci'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {rewardOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setRewardOpen(null)}
        >
          <div
            className="surface-solid rounded-2xl p-6 sm:p-8 max-w-md w-full space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs" style={{ color: 'var(--theme-accent)' }}>
              Hadiah Surat Rahasia
            </p>
            <h3 className="font-display text-2xl font-semibold">
              {SURAT_RAHASIA[rewardOpen].judul}
            </h3>
            <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--theme-text-muted)' }}>
              {SURAT_RAHASIA[rewardOpen].isi}
            </p>
            <button
              type="button"
              onClick={() => setRewardOpen(null)}
              className="w-full min-h-[46px] rounded-xl btn-accent text-sm font-semibold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= GAME 1: TANGKAP HATI ================= */
function CatchHeartsGame({ onWin }: { onWin: (score: number) => void }) {
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [playerX, setPlayerX] = useState(50);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [playing, setPlaying] = useState(false);
  const [won, setWon] = useState(false);
  const idRef = useRef(0);
  const playerXRef = useRef(50);
  playerXRef.current = playerX;

  useEffect(() => {
    if (!playing) return;
    const spawn = window.setInterval(() => {
      idRef.current += 1;
      setHearts((prev) => [...prev, { id: idRef.current, x: 8 + Math.random() * 84, y: -6 }]);
    }, Math.max(450, 950 - level * 120));

    const tick = window.setInterval(() => {
      setHearts((prev) => {
        const next: { id: number; x: number; y: number }[] = [];
        let caught = 0;
        for (const h of prev) {
          const ny = h.y + 3.2 + level * 0.7;
          if (ny >= 80 && ny <= 94 && Math.abs(h.x - playerXRef.current) < 12) {
            caught += 1;
          } else if (ny < 104) {
            next.push({ ...h, y: ny });
          }
        }
        if (caught > 0) {
          setScore((s) => {
            const total = s + caught;
            const nextLvl = 1 + Math.floor(total / 6);
            setLevel(Math.min(5, nextLvl));
            if (total >= 8) {
              setWon(true);
              onWin(total);
            }
            return total;
          });
        }
        return next;
      });
    }, 45);

    return () => {
      window.clearInterval(spawn);
      window.clearInterval(tick);
    };
  }, [playing, level, onWin]);

  return (
    <div className="surface-panel rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span>Skor: {score}</span>
        <span>Level: {level}</span>
        <span style={{ color: 'var(--theme-accent)' }}>{won ? 'Hadiah terbuka!' : 'Target: 8'}</span>
      </div>

      <div
        className="relative h-72 rounded-xl bg-black/35 border border-white/12 overflow-hidden touch-none select-none"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = ((e.clientX - rect.left) / rect.width) * 100;
          setPlayerX(Math.max(8, Math.min(92, pct)));
        }}
      >
        {!playing && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10 bg-black/45">
            <p className="text-sm px-6 text-center" style={{ color: 'var(--theme-text-muted)' }}>
              Geser jari atau pointer di area ini untuk menangkap hati.
            </p>
            <button
              type="button"
              onClick={() => {
                setScore(0);
                setLevel(1);
                setHearts([]);
                setPlaying(true);
              }}
              className="min-h-[46px] px-7 rounded-xl btn-accent text-sm font-semibold cursor-pointer"
            >
              Mulai Main
            </button>
          </div>
        )}

        {hearts.map((h) => (
          <div
            key={h.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ left: `${h.x}%`, top: `${h.y}%`, color: 'var(--theme-accent)' }}
          >
            <Heart className="w-6 h-6" fill="currentColor" />
          </div>
        ))}

        <div
          className="absolute bottom-3 -translate-x-1/2 w-16 h-4 rounded-full pointer-events-none"
          style={{ left: `${playerX}%`, backgroundColor: 'var(--theme-accent)' }}
        />
      </div>

      {playing && (
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setPlayerX((x) => Math.max(8, x - 12))}
            className="min-h-[44px] min-w-[60px] rounded-xl bg-white/10 flex items-center justify-center cursor-pointer"
            aria-label="Geser kiri"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying(false)}
            className="min-h-[44px] px-5 rounded-xl bg-white/10 text-xs font-medium cursor-pointer"
          >
            Berhenti
          </button>
          <button
            type="button"
            onClick={() => setPlayerX((x) => Math.min(92, x + 12))}
            className="min-h-[44px] min-w-[60px] rounded-xl bg-white/10 flex items-center justify-center cursor-pointer"
            aria-label="Geser kanan"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ================= GAME 2: COCOKKAN KARTU ================= */
const CARD_WORDS = ['Bintang', 'Sakura', 'Kabar', 'Tawa', 'Malam', 'Janji'];

function makeDeck(level: number) {
  const pairCount = level === 1 ? 4 : 6;
  const chosen = CARD_WORDS.slice(0, pairCount);
  const deck = [...chosen, ...chosen]
    .map((word, i) => ({ id: i, word, matched: false }))
    .sort(() => Math.random() - 0.5);
  return deck;
}

function MemoryMatchGame({ onWin }: { onWin: (score: number) => void }) {
  const [level, setLevel] = useState(1);
  const [cards, setCards] = useState(() => makeDeck(1));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const flipCard = (idx: number) => {
    if (locked || flipped.includes(idx) || cards[idx].matched) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextFlipped;
      if (cards[a].word === cards[b].word) {
        const updated = cards.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setCards(updated);
        setFlipped([]);
        if (updated.every((c) => c.matched)) {
          const score = Math.max(10, 100 - moves * 4 + level * 20);
          onWin(score);
        }
      } else {
        setLocked(true);
        window.setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 650);
      }
    }
  };

  const reset = (lvl: number) => {
    setLevel(lvl);
    setCards(makeDeck(lvl));
    setFlipped([]);
    setMoves(0);
    setLocked(false);
  };

  const done = cards.every((c) => c.matched);

  return (
    <div className="surface-panel rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span>Level: {level}</span>
        <span>Langkah: {moves}</span>
        <div className="flex gap-1.5">
          {[1, 2].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => reset(lvl)}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs cursor-pointer ${
                level === lvl ? 'btn-accent font-semibold' : 'bg-white/10'
              }`}
            >
              L{lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {cards.map((c, idx) => {
          const shown = c.matched || flipped.includes(idx);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => flipCard(idx)}
              className={`min-h-[76px] rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer border ${
                shown
                  ? c.matched
                    ? 'btn-accent border-transparent font-semibold'
                    : 'bg-white/20 border-white/30 text-white'
                  : 'bg-black/30 border-white/12 text-white/40 hover:bg-white/10'
              }`}
            >
              {shown ? c.word : '?'}
            </button>
          );
        })}
      </div>

      {done && (
        <div className="text-center pt-2 space-y-3">
          <p className="text-sm" style={{ color: 'var(--theme-accent)' }}>
            Selesai dalam {moves} langkah! Hadiah surat rahasia sudah terbuka.
          </p>
          <button
            type="button"
            onClick={() => reset(level === 1 ? 2 : 1)}
            className="min-h-[44px] px-5 rounded-xl btn-accent text-xs font-semibold cursor-pointer"
          >
            Main Lagi
          </button>
        </div>
      )}
    </div>
  );
}

/* ================= GAME 3: KUIS TENTANG KITA ================= */
function QuizGame({ onWin }: { onWin: (score: number) => void }) {
  const qs = KUIS_PERTANYAAN;
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);

  const q = qs[idx];

  const pick = (i: number) => {
    if (chosen !== null) return;
    setChosen(i);
    const correct = i === q.jawabanIndex;
    const nextScore = correct ? score + 1 : score;
    if (correct) setScore(nextScore);

    window.setTimeout(() => {
      if (idx + 1 >= qs.length) {
        setFinished(true);
        if (nextScore >= 3) onWin(nextScore);
      } else {
        setIdx(idx + 1);
        setChosen(null);
      }
    }, 900);
  };

  if (finished) {
    return (
      <div className="surface-panel rounded-2xl p-6 text-center space-y-4">
        <p className="text-xs tabular-nums" style={{ color: 'var(--theme-accent)' }}>
          Skor Akhir: {score} / {qs.length}
        </p>
        <p className="font-display text-2xl font-semibold">
          {score >= 3 ? 'Selamat! Surat rahasia sudah terbuka.' : 'Coba lagi agar skor minimal 3 ya.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setIdx(0);
            setScore(0);
            setChosen(null);
            setFinished(false);
          }}
          className="min-h-[46px] px-6 rounded-xl btn-accent text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Ulang Kuis</span>
        </button>
      </div>
    );
  }

  return (
    <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex justify-between text-xs tabular-nums" style={{ color: 'var(--theme-text-muted)' }}>
        <span>Soal {idx + 1} / {qs.length}</span>
        <span>Skor: {score}</span>
      </div>
      <h3 className="font-display text-2xl font-semibold leading-snug">{q.pertanyaan}</h3>
      <div className="space-y-2.5">
        {q.pilihan.map((opt, i) => {
          const isPicked = chosen === i;
          const isCorrect = i === q.jawabanIndex;
          const styleCls =
            chosen !== null
              ? isCorrect
                ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-100'
                : isPicked
                ? 'bg-rose-500/25 border-rose-400/50 text-rose-100'
                : 'bg-black/20 border-white/10 opacity-60'
              : 'bg-black/25 border-white/12 hover:bg-white/10';
          return (
            <button
              key={i}
              type="button"
              onClick={() => pick(i)}
              className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-left text-sm cursor-pointer transition-colors ${styleCls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
        {q.catatan}
      </p>
    </div>
  );
}

/* ================= GAME 4: DEBUG CINTA ================= */
const DEBUG_LEVELS = [
  {
    code: 'if (kamu.capek) { aku.pergi(); }',
    prompt: 'Fungsi mana yang seharusnya dipanggil?',
    options: ['aku.dengerin()', 'aku.abaikan()', 'aku.lupa()'],
    answer: 0,
  },
  {
    code: 'while (salah.terjadi) { aku.menyalahkan(); }',
    prompt: 'Perbaiki reaksi agar lebih tenang:',
    options: ['aku.diamTerus()', 'berhentiDanPerbaiki()', 'aku.menutupPintu()'],
    answer: 1,
  },
  {
    code: 'const pesan = kabar.panjang ? "baca" : "skip";',
    prompt: 'Bagaimana seharusnya kabar satu baris disikapi?',
    options: ['"hapus"', '"hargai dan baca"', '"nanti saja"'],
    answer: 1,
  },
];

function DebugLoveGame({ onWin }: { onWin: (score: number) => void }) {
  const [lvl, setLvl] = useState(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState('');

  const item = DEBUG_LEVELS[lvl];

  const solve = (i: number) => {
    if (i === item.answer) {
      const nextScore = score + 10;
      setScore(nextScore);
      setMsg('Bug teratasi!');
      window.setTimeout(() => {
        setMsg('');
        if (lvl + 1 >= DEBUG_LEVELS.length) {
          setDone(true);
          onWin(nextScore);
        } else {
          setLvl(lvl + 1);
        }
      }, 650);
    } else {
      setMsg('Belum tepat, coba periksa lagi logikanya.');
    }
  };

  if (done) {
    return (
      <div className="surface-panel rounded-2xl p-6 text-center space-y-4">
        <p className="text-xs tabular-nums" style={{ color: 'var(--theme-accent)' }}>Skor: {score}</p>
        <h3 className="font-display text-2xl font-semibold">Semua bug berhasil diperbaiki!</h3>
        <button
          type="button"
          onClick={() => {
            setLvl(0);
            setScore(0);
            setDone(false);
          }}
          className="min-h-[46px] px-6 rounded-xl btn-accent text-sm font-semibold cursor-pointer"
        >
          Ulangi
        </button>
      </div>
    );
  }

  return (
    <div className="surface-panel rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex justify-between text-xs tabular-nums" style={{ color: 'var(--theme-text-muted)' }}>
        <span>Level {lvl + 1} / {DEBUG_LEVELS.length}</span>
        <span>Skor: {score}</span>
      </div>
      <pre className="p-4 rounded-xl bg-[#0b1019] border border-white/12 font-mono text-xs sm:text-sm overflow-x-auto text-white">
        {item.code}
      </pre>
      <p className="text-sm">{item.prompt}</p>
      <div className="space-y-2">
        {item.options.map((opt, i) => (
          <button
            key={opt}
            type="button"
            onClick={() => solve(i)}
            className="w-full min-h-[46px] px-4 rounded-xl bg-black/25 border border-white/12 hover:bg-white/10 font-mono text-xs sm:text-sm text-left cursor-pointer"
          >
            {opt}
          </button>
        ))}
      </div>
      {msg && <p className="text-xs" style={{ color: 'var(--theme-accent)' }}>{msg}</p>}
    </div>
  );
}

/* ================= GAME 5: LABIRIN MENUJU AMALIA ================= */
const MAZE_MAPS = [
  [
    '00000',
    '11110',
    '00000',
    '01111',
    '00002',
  ],
  [
    '00100',
    '10101',
    '00001',
    '01100',
    '00112',
  ],
];

function MazeGame({ onWin }: { onWin: (score: number) => void }) {
  const [level, setLevel] = useState(0);
  const [pos, setPos] = useState({ r: 0, c: 0 });
  const [steps, setSteps] = useState(0);
  const [won, setWon] = useState(false);
  const map = MAZE_MAPS[level];

  const move = (dr: number, dc: number) => {
    if (won) return;
    const nr = pos.r + dr;
    const nc = pos.c + dc;
    if (nr < 0 || nr >= map.length || nc < 0 || nc >= map[0].length) return;
    if (map[nr][nc] === '1') return;
    setPos({ r: nr, c: nc });
    setSteps((s) => s + 1);
    if (map[nr][nc] === '2') {
      setWon(true);
      onWin(Math.max(20, 100 - steps * 3 + level * 25));
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') move(-1, 0);
      if (e.key === 'ArrowDown') move(1, 0);
      if (e.key === 'ArrowLeft') move(0, -1);
      if (e.key === 'ArrowRight') move(0, 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const reset = (nextLvl: number) => {
    setLevel(nextLvl);
    setPos({ r: 0, c: 0 });
    setSteps(0);
    setWon(false);
  };

  return (
    <div className="surface-panel rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span>Level {level + 1} / {MAZE_MAPS.length}</span>
        <span>Langkah: {steps}</span>
      </div>

      <div className="grid grid-cols-5 gap-1.5 max-w-[280px] mx-auto">
        {map.map((row, r) =>
          row.split('').map((cell, c) => {
            const isPlayer = pos.r === r && pos.c === c;
            const isGoal = cell === '2';
            const isWall = cell === '1';
            return (
              <div
                key={`${r}-${c}`}
                className={`aspect-square rounded-lg flex items-center justify-center text-xs font-semibold border ${
                  isWall
                    ? 'bg-black/55 border-white/5'
                    : isPlayer
                    ? 'btn-accent border-transparent'
                    : isGoal
                    ? 'bg-amber-300/25 border-amber-200/50 text-amber-100'
                    : 'bg-white/10 border-white/12'
                }`}
              >
                {isPlayer ? '★' : isGoal ? 'A' : ''}
              </div>
            );
          })
        )}
      </div>

      {won ? (
        <div className="text-center space-y-3">
          <p className="text-sm" style={{ color: 'var(--theme-accent)' }}>
            Sampai di tujuan! Surat rahasia sudah terbuka.
          </p>
          <button
            type="button"
            onClick={() => reset((level + 1) % MAZE_MAPS.length)}
            className="min-h-[44px] px-5 rounded-xl btn-accent text-xs font-semibold cursor-pointer"
          >
            Level Berikutnya
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => move(-1, 0)}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 flex items-center justify-center cursor-pointer"
            aria-label="Atas"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => move(0, -1)}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 flex items-center justify-center cursor-pointer"
              aria-label="Kiri"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => move(1, 0)}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 flex items-center justify-center cursor-pointer"
              aria-label="Bawah"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => move(0, 1)}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/12 flex items-center justify-center cursor-pointer"
              aria-label="Kanan"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
