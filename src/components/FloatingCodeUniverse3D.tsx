import { useMemo } from 'react';

export const LIVING_CODE_PHRASES = [
  'INITIALIZING AMALIA UNIVERSE...',
  'CONNECTING TO AMALIA...',
  'LOVE_PROTOCOL_ACTIVE',
  'SYSTEM ONLINE',
  'MEMORY LOADED',
  'HEART CONNECTION ESTABLISHED',
  'BUILDING OUR LITTLE UNIVERSE...',
  'COMPILING BEAUTIFUL MEMORIES...',
  'ACCESS GRANTED',
  'YOU ARE MY FAVORITE UNIVERSE',
  'AMALIA_CORE.exe',
  'FELIX_SYSTEM.exe',
  'INFINITE_MEMORIES',
  'FOREVER_CONNECTED',
  '404: DISTANCE NOT FOUND',
  'LOVE.exe RUNNING',
  'SYSTEM STATUS: STABLE',
  'ASYNC AWAIT 2027_MEETING()',
  'RENDERING STARLIGHT.shader',
  'HEARTBEAT_SYNC: 100%',
  'NO_BUG_IN_MY_FEELINGS',
  'DEPLOYING WARMTH_TO_AMALIA',
];

const NEON_PALETTE = [
  '#f4a7c9', // neon rose pink
  '#7cc4ff', // electric blue
  '#f7c99b', // rose gold
  '#c9a7ff', // cosmic lavender
  '#96f2d7', // cyber mint
];

interface FloatingCodeUniverse3DProps {
  mode?: 'ambient' | 'hero' | 'terminal';
  paused?: boolean;
  speed?: number;
  liteMode?: boolean;
}

export function FloatingCodeUniverse3D({
  mode = 'ambient',
  paused = false,
  speed = 1,
  liteMode = false,
}: FloatingCodeUniverse3DProps) {
  const items = useMemo(() => {
    const count = liteMode
      ? mode === 'terminal'
        ? 10
        : 6
      : mode === 'terminal'
      ? 18
      : mode === 'hero'
      ? 12
      : 10;

    return Array.from({ length: count }, (_, idx) => {
      const phrase = LIVING_CODE_PHRASES[idx % LIVING_CODE_PHRASES.length];
      // Deterministic pseudo-random spread around viewport edges so center character stays readable
      const side = idx % 2 === 0 ? -1 : 1;
      const lane = (idx * 37) % 100;
      const leftPct =
        mode === 'hero'
          ? side < 0
            ? 2 + (lane % 26)
            : 66 + (lane % 26)
          : 4 + ((idx * 29) % 86);
      const topPct = 8 + ((idx * 19) % 80);
      const depth = -180 + (idx % 5) * 85; // -180px (far) to +160px (close)
      const rotateY = side * (8 + (idx % 4) * 6);
      const rotateX = ((idx % 3) - 1) * 7;
      const duration = 12 + (idx % 6) * 3.2;
      const delay = -(idx * 2.3);
      const color = NEON_PALETTE[idx % NEON_PALETTE.length];
      const fontSize = depth > 60 ? 12.5 : depth > -40 ? 11 : 9.5;
      const baseOpacity =
        mode === 'ambient' ? 0.34 : mode === 'hero' ? 0.62 : 0.78;

      return {
        id: `${phrase}-${idx}`,
        phrase,
        leftPct,
        topPct,
        depth,
        rotateY,
        rotateX,
        duration,
        delay,
        color,
        fontSize,
        baseOpacity,
      };
    });
  }, [mode, liteMode]);

  const speedScale = Math.max(0.35, Math.min(2.5, speed));

  return (
    <div
      className={`${
        mode === 'terminal' ? 'absolute inset-0' : 'fixed inset-0'
      } overflow-hidden pointer-events-none select-none ${
        mode === 'ambient' ? 'z-[1]' : 'z-[2]'
      }`}
      style={{ perspective: '1000px', transformStyle: 'preserve-3d' }}
      aria-hidden="true"
    >
      {items.map((item) => (
        <span
          key={item.id}
          className="code-float-3d absolute font-mono tracking-wider whitespace-nowrap"
          style={{
            left: `${item.leftPct}%`,
            top: `${item.topPct}%`,
            fontSize: `${item.fontSize}px`,
            color: item.color,
            textShadow: `0 0 12px ${item.color}99, 0 0 24px ${item.color}44`,
            ['--z-depth' as string]: `${item.depth}px`,
            ['--rot-x' as string]: `${item.rotateX}deg`,
            ['--rot-y' as string]: `${item.rotateY}deg`,
            ['--max-op' as string]: `${item.baseOpacity}`,
            animationDuration: `${item.duration / speedScale}s`,
            animationDelay: `${item.delay}s`,
            animationPlayState: paused ? 'paused' : 'running',
          }}
        >
          {item.phrase}
        </span>
      ))}
    </div>
  );
}
