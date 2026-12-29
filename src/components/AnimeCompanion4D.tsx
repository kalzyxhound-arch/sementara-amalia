import { useEffect, useRef, useState } from 'react';
import { Heart, Sparkles } from 'lucide-react';

export type CompanionMode = 'idle' | 'wave' | 'talk' | 'wink' | 'happy';
export type CompanionSpeed = 'slow' | 'normal' | 'fast';

// All 8 frames are verified pixel-aligned at exactly 896x1200 px
const SRC_W = 896;
const SRC_H = 1200;

const FRAMES = {
  idle: '/src/assets/images/companion_anime_idle_1798545916164.jpg',
  waveOut: '/src/assets/images/companion_motion_wave_out_1798547513146.jpg',
  waveIn: '/src/assets/images/companion_motion_wave_in_1798547512478.jpg',
  blinkHalf: '/src/assets/images/companion_motion_blink_half_1798547513682.jpg',
  blinkClosed: '/src/assets/images/companion_live_blink_1798546103103.jpg',
  talk: '/src/assets/images/companion_live_talk_1798546100817.jpg',
  wink: '/src/assets/images/companion_live_wink_1798546127733.jpg',
  happy: '/src/assets/images/companion_live_happy_1798546102537.jpg',
} as const;

type FrameKey = keyof typeof FRAMES;

// Exact measured pixel regions on the 896x1200 frames (with gentle padding for feathering)
const EYES_PATCH = { x: 312, y: 262, w: 238, h: 96 };
const MOUTH_PATCH = { x: 394, y: 348, w: 78, h: 52 };
const FACE_PATCH = { x: 298, y: 246, w: 274, h: 170 };

const MODES: { id: CompanionMode; label: string; quote: string }[] = [
  {
    id: 'idle',
    label: 'Idle',
    quote: 'Aku di sini terus kok, sambil bernapas, berkedip, dan menemanimu.',
  },
  {
    id: 'wave',
    label: 'Lambai',
    quote: 'Halo, Amalia! Dadah~ senang banget bisa menyapamu hari ini!',
  },
  {
    id: 'wink',
    label: 'Kedip',
    quote: 'Semoga hari ini ada banyak hal kecil yang bikin kamu senyum.',
  },
  {
    id: 'talk',
    label: 'Ngobrol',
    quote: 'Kalau ada cerita atau lagi capek, mampir ke Chat Bintang ya.',
  },
  {
    id: 'happy',
    label: 'Senang',
    quote: 'Yeay! Jangan lupa istirahat dan jaga kesehatan ya, Amalia.',
  },
];

const SPEEDS: { id: CompanionSpeed; label: string; factor: number }[] = [
  { id: 'slow', label: 'Pelan', factor: 0.6 },
  { id: 'normal', label: 'Normal', factor: 1.0 },
  { id: 'fast', label: 'Cepat', factor: 1.55 },
];

// 4-step real anime cel ping-pong loop: outward wave -> center -> inward wave -> center
const CEL_SEQUENCE: FrameKey[] = ['waveOut', 'idle', 'waveIn', 'idle'];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function drawFeatheredPatch(
  destCtx: CanvasRenderingContext2D,
  patchCanvas: HTMLCanvasElement,
  patchCtx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  box: { x: number; y: number; w: number; h: number },
  alpha: number
) {
  if (alpha <= 0.01) return;
  const { x, y, w, h } = box;
  if (patchCanvas.width !== w || patchCanvas.height !== h) {
    patchCanvas.width = w;
    patchCanvas.height = h;
  }

  patchCtx.clearRect(0, 0, w, h);
  patchCtx.globalCompositeOperation = 'source-over';
  patchCtx.drawImage(img, x, y, w, h, 0, 0, w, h);

  // Soft elliptical feather so facial overlays blend invisibly onto every cel frame
  patchCtx.globalCompositeOperation = 'destination-in';
  const cx = w * 0.5;
  const cy = h * 0.5;
  const grad = patchCtx.createRadialGradient(cx, cy, Math.min(w, h) * 0.16, cx, cy, Math.max(w, h) * 0.5);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.68, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  patchCtx.fillStyle = grad;
  patchCtx.save();
  patchCtx.translate(cx, cy);
  patchCtx.scale(1, h / w);
  patchCtx.beginPath();
  patchCtx.arc(0, 0, w * 0.52, 0, Math.PI * 2);
  patchCtx.fill();
  patchCtx.restore();

  destCtx.save();
  destCtx.globalAlpha = Math.max(0, Math.min(1, alpha));
  destCtx.drawImage(patchCanvas, 0, 0, w, h, x, y, w, h);
  destCtx.restore();
}

interface AnimeCompanion4DProps {
  accentColor: string;
  secondaryColor: string;
  size?: 'hero' | 'gate' | 'compact';
  showControls?: boolean;
  onReact?: (quote: string) => void;
}

export function AnimeCompanion4D({
  accentColor,
  secondaryColor,
  size = 'hero',
  showControls = true,
  onReact,
}: AnimeCompanion4DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<CompanionMode>('idle');
  const [speed, setSpeed] = useState<CompanionSpeed>('normal');
  const [ready, setReady] = useState(false);
  const [heartBurstId, setHeartBurstId] = useState(0);
  const [reactionText, setReactionText] = useState<string | null>(null);

  const clockZeroRef = useRef<number>(0);

  // Mutable animation controller state (60fps, zero React re-renders per frame)
  const animRef = useRef({
    mode: 'idle' as CompanionMode,
    speedFactor: 1.0,
    pointerX: 0,
    pointerY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0,
    // Independent blink timer (3-stage: open -> half -> closed -> half -> open)
    nextBlinkAt: 1.8,
    blinkStart: -10,
    blinkDur: 0.28,
    doubleBlinkPending: false,
    // Independent cel animation clock (hand/fingers/tail/hair/ears/foot)
    celPhase: 0,
    // Interaction overrides
    waveBoostUntil: 2.2,
    talkUntil: 1.9,
    winkUntil: -1,
    happyUntil: -1,
    patStart: -10,
    hopStart: -10,
    nextIdleEmoteAt: 10.5,
    reducedMotion: false,
  });

  useEffect(() => {
    animRef.current.mode = mode;
  }, [mode]);

  useEffect(() => {
    const found = SPEEDS.find((s) => s.id === speed);
    animRef.current.speedFactor = found ? found.factor : 1.0;
  }, [speed]);

  // Pointer/touch gaze tracking
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    animRef.current.reducedMotion = Boolean(mq?.matches);

    const onMove = (e: PointerEvent) => {
      animRef.current.pointerX = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      animRef.current.pointerY = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // Main 60fps HTML5 Canvas 2D Sprite + Layered Facial Rig + Seamless Strip Breathing Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Offscreen compositing buffer in exact 896x1200 source coordinates
    const compCanvas = document.createElement('canvas');
    compCanvas.width = SRC_W;
    compCanvas.height = SRC_H;
    const compCtx = compCanvas.getContext('2d');
    if (!compCtx) return;

    // Reusable patch canvas for feathered eye / mouth / expression layers
    const patchCanvas = document.createElement('canvas');
    const patchCtx = patchCanvas.getContext('2d');
    if (!patchCtx) return;

    // Load all 8 verified pixel-aligned anime frames
    const imgs: Partial<Record<FrameKey, HTMLImageElement>> = {};
    const loaded: Partial<Record<FrameKey, boolean>> = {};
    let cancelled = false;

    (Object.keys(FRAMES) as FrameKey[]).forEach((key) => {
      const img = new Image();
      img.src = FRAMES[key];
      img.onload = () => {
        if (cancelled) return;
        imgs[key] = img;
        loaded[key] = true;
        if (key === 'idle') {
          setReady(true);
        }
      };
    });

    // Resize canvas cleanly to match DPR
    const syncSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
    };

    const startMs = performance.now();
    clockZeroRef.current = startMs;
    let lastMs = startMs;
    let rafId = 0;

    // Reusable strip count for silky seamless breathing + head sway + subtle torso bob
    const STRIPS = 30;
    const STRIP_H = SRC_H / STRIPS;

    const frame = (nowMs: number) => {
      if (cancelled) return;
      syncSize();

      const t = (nowMs - startMs) * 0.001;
      const dt = Math.min((nowMs - lastMs) * 0.001, 0.05);
      lastMs = nowMs;

      const s = animRef.current;
      const spd = s.speedFactor;
      const motionAmp = s.reducedMotion ? 0.35 : 1.0;

      // Smooth pointer tracking
      s.smoothPointerX += (s.pointerX - s.smoothPointerX) * Math.min(1, dt * 6);
      s.smoothPointerY += (s.pointerY - s.smoothPointerY) * Math.min(1, dt * 6);

      // 1. Advance REAL multi-frame cel clock (hand wave, fingers, tail swing, hair breeze, ears, lifted foot!)
      const isWaving = s.mode === 'wave' || t < s.waveBoostUntil;
      const isHappy = s.mode === 'happy' || t < s.happyUntil;
      const isTalking = s.mode === 'talk' || t < s.talkUntil;
      const isWinking = !isHappy && (s.mode === 'wink' || t < s.winkUntil);

      // Faster cel cadence when waving or happy; gentle relaxed living cadence during idle!
      const celsPerSec = (isWaving ? 4.4 : isHappy ? 3.8 : 1.9) * spd;
      s.celPhase += dt * celsPerSec;
      const celKey = CEL_SEQUENCE[Math.floor(s.celPhase) % CEL_SEQUENCE.length];
      const baseImg = (loaded[celKey] && imgs[celKey]) || imgs.idle;

      // 2. Spontaneous natural blink (open -> half -> closed -> half -> open) + occasional double blink
      if (t >= s.nextBlinkAt) {
        s.blinkStart = t;
        s.blinkDur = (0.26 + Math.random() * 0.06) / Math.max(0.75, spd * 0.9);
        if (s.doubleBlinkPending) {
          s.doubleBlinkPending = false;
          s.nextBlinkAt = t + (2.8 + Math.random() * 2.6) / Math.max(0.65, spd * 0.85);
        } else if (Math.random() < 0.28) {
          s.doubleBlinkPending = true;
          s.nextBlinkAt = t + 0.36;
        } else {
          s.nextBlinkAt = t + (2.1 + Math.random() * 2.8) / Math.max(0.65, spd * 0.85);
        }
      }

      // Compute which eye-blink sprite frame is active right now
      let blinkStage: 'open' | 'half' | 'closed' = 'open';
      const blinkAge = t - s.blinkStart;
      if (blinkAge >= 0 && blinkAge < s.blinkDur) {
        const u = blinkAge / s.blinkDur;
        if (u < 0.22 || u > 0.78) blinkStage = 'half';
        else blinkStage = 'closed';
      }

      // 3. Occasional spontaneous wink or happy smile during Idle mode
      if (s.mode === 'idle' && t >= s.nextIdleEmoteAt && t > s.winkUntil && t > s.happyUntil) {
        if (Math.random() < 0.55) {
          s.winkUntil = t + 1.4;
        } else {
          s.happyUntil = t + 1.8;
          s.waveBoostUntil = t + 1.8;
        }
        s.nextIdleEmoteAt = t + 10 + Math.random() * 7;
      }

      // 4. Independent lip-sync mouth flap when talking or greeting
      let mouthOpen = false;
      if (isTalking && !isHappy && !isWinking) {
        mouthOpen = Math.sin(t * 15 * spd) * Math.cos(t * 5.2) > -0.05;
      } else if (!isHappy && !isWinking && t % 7.2 > 6.5) {
        mouthOpen = true; // tiny cheerful breath-smile moment
      }

      if (baseImg) {
        // --- STEP A: Compose clean cel frame + independent face layers on offscreen buffer ---
        compCtx.clearRect(0, 0, SRC_W, SRC_H);
        compCtx.drawImage(baseImg, 0, 0, SRC_W, SRC_H);

        // Independent mouth lip-sync layer
        if (mouthOpen && loaded.talk && imgs.talk) {
          drawFeatheredPatch(compCtx, patchCanvas, patchCtx, imgs.talk, MOUTH_PATCH, 1.0);
        }

        // Independent 3-stage eye-blink layer (works on ALL 3 body frames!)
        if (blinkStage === 'half' && loaded.blinkHalf && imgs.blinkHalf && !isHappy && !isWinking) {
          drawFeatheredPatch(compCtx, patchCanvas, patchCtx, imgs.blinkHalf, EYES_PATCH, 1.0);
        } else if (blinkStage === 'closed' && loaded.blinkClosed && imgs.blinkClosed && !isHappy && !isWinking) {
          drawFeatheredPatch(compCtx, patchCanvas, patchCtx, imgs.blinkClosed, EYES_PATCH, 1.0);
        }

        // Independent full expression overlays
        if (isHappy && loaded.happy && imgs.happy) {
          drawFeatheredPatch(compCtx, patchCanvas, patchCtx, imgs.happy, FACE_PATCH, 1.0);
        } else if (isWinking && loaded.wink && imgs.wink) {
          drawFeatheredPatch(compCtx, patchCanvas, patchCtx, imgs.wink, FACE_PATCH, 1.0);
        }

        // Soft warm rosy blush glow when happy or right after headpat!
        const patAge = t - s.patStart;
        const blushStrength = Math.max(
          isHappy ? 0.24 : 0,
          patAge >= 0 && patAge < 2.2 ? 0.28 * (1 - patAge / 2.2) : 0
        );
        if (blushStrength > 0.01) {
          compCtx.save();
          compCtx.fillStyle = `rgba(255, 118, 152, ${blushStrength})`;
          compCtx.beginPath();
          compCtx.ellipse(354, 355, 34, 18, 0, 0, Math.PI * 2);
          compCtx.ellipse(518, 338, 34, 18, 0, 0, Math.PI * 2);
          compCtx.fill();
          compCtx.restore();
        }

        // Subtle animated eye twinkle gleam when eyes are open
        if (blinkStage === 'open' && !isHappy) {
          const twinkle = (0.5 + 0.5 * Math.sin(t * 4.2)) * 0.45;
          compCtx.save();
          compCtx.fillStyle = `rgba(210, 252, 255, ${twinkle})`;
          compCtx.beginPath();
          compCtx.arc(371, 322, 6, 0, Math.PI * 2);
          if (!isWinking) compCtx.arc(498, 302, 6, 0, Math.PI * 2);
          compCtx.fill();
          compCtx.restore();
        }

        // --- STEP B: Seamless feathered radial mask so canvas blends into the live 3D sky ---
        compCtx.save();
        compCtx.globalCompositeOperation = 'destination-in';
        const rGrad = compCtx.createRadialGradient(
          SRC_W * 0.5,
          SRC_H * 0.49,
          SRC_W * 0.25,
          SRC_W * 0.5,
          SRC_H * 0.49,
          SRC_W * 0.54
        );
        rGrad.addColorStop(0, 'rgba(0,0,0,1)');
        rGrad.addColorStop(0.72, 'rgba(0,0,0,1)');
        rGrad.addColorStop(0.92, 'rgba(0,0,0,0.45)');
        rGrad.addColorStop(1, 'rgba(0,0,0,0)');
        compCtx.fillStyle = rGrad;
        compCtx.fillRect(0, 0, SRC_W, SRC_H);
        compCtx.restore();

        // --- STEP C: Render with silky seamless breathing, head sway, & squash/stretch ---
        const cw = canvas.width;
        const ch = canvas.height;
        ctx.clearRect(0, 0, cw, ch);

        // Fit 896x1200 cleanly inside display canvas with breathing headroom
        const fitScale = Math.min(cw / SRC_W, ch / SRC_H) * 0.94;
        const drawW = SRC_W * fitScale;
        const drawH = SRC_H * fitScale;
        const originX = (cw - drawW) * 0.5;
        const originY = (ch - drawH) * 0.5;

        const breath = (0.5 - 0.5 * Math.cos(t * 1.85 * spd)) * motionAmp;
        const headSwayNorm =
          (Math.sin(t * 1.35 * spd) * 0.012 + s.smoothPointerX * 0.016) * motionAmp;
        const floatY = Math.sin(t * 1.65 * spd) * ch * 0.012 * motionAmp;

        // Headpat squish & body hop bounce
        let squashX = 1;
        let squashY = 1;
        let hopY = 0;

        if (patAge >= 0 && patAge < 0.52) {
          const k = Math.sin((patAge / 0.52) * Math.PI) * Math.exp(-patAge * 2.5);
          squashX += k * 0.055 * motionAmp;
          squashY -= k * 0.055 * motionAmp;
        }
        const hopAge = t - s.hopStart;
        if (hopAge >= 0 && hopAge < 0.58) {
          const u = hopAge / 0.58;
          if (u < 0.22) {
            const p = u / 0.22;
            squashX += 0.06 * Math.sin(p * Math.PI) * motionAmp;
            squashY -= 0.065 * Math.sin(p * Math.PI) * motionAmp;
          } else {
            const p = (u - 0.22) / 0.78;
            hopY = -Math.sin(p * Math.PI) * ch * 0.055 * motionAmp;
            squashX -= 0.03 * Math.sin(p * Math.PI) * motionAmp;
            squashY += 0.04 * Math.sin(p * Math.PI) * motionAmp;
          }
        }

        const anchorY = originY + drawH * 0.88;
        ctx.save();
        ctx.translate(cw * 0.5, anchorY + floatY + hopY);
        ctx.scale(squashX, squashY);
        ctx.translate(-cw * 0.5, -anchorY);

        // Draw 30 overlapping horizontal strips for ZERO-SEAM organic breathing + head sway!
        for (let i = 0; i < STRIPS; i++) {
          const sy = i * STRIP_H;
          const yc = (sy + STRIP_H * 0.5) / SRC_H; // 0 = top, 1 = bottom

          // Chest/shoulder breathing bell curve (peaks around torso y = 0.44)
          const chestDist = (yc - 0.44) / 0.16;
          const chestBell = Math.exp(-(chestDist * chestDist));
          const upperLift = smoothstep(0.76, 0.28, yc);

          // Head & ear sway bell curve (smoothly pivots above neck y = 0.36)
          const headWeight = smoothstep(0.40, 0.22, yc);

          // Gentle lower skirt/hair breeze shift
          const hairWave =
            smoothstep(0.32, 0.72, yc) *
            smoothstep(0.95, 0.78, yc) *
            Math.sin(t * 2.1 * spd + yc * 6.0) *
            drawW *
            0.008 *
            motionAmp;

          const stripScaleX = 1 + chestBell * breath * 0.034;
          const stripLiftY = -upperLift * breath * drawH * 0.011;
          const stripShiftX = headWeight * headSwayNorm * drawW + hairWave;

          const sw = SRC_W;
          const sh = STRIP_H + 2; // 2px overlap guarantees ZERO subpixel seam
          const dw = drawW * stripScaleX;
          const dh = (sh / SRC_H) * drawH;
          const dx = originX + (drawW - dw) * 0.5 + stripShiftX;
          const dy = originY + (sy / SRC_H) * drawH + stripLiftY;

          ctx.drawImage(compCanvas, 0, sy, sw, Math.min(sh, SRC_H - sy), dx, dy, dw, dh);
        }

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const triggerReaction = (area: 'head' | 'body') => {
    const t = clockZeroRef.current ? (performance.now() - clockZeroRef.current) * 0.001 : 0;
    const s = animRef.current;
    setHeartBurstId((n) => n + 1);

    if (area === 'head') {
      s.patStart = t;
      s.happyUntil = t + 2.3;
      s.waveBoostUntil = t + 2.5;
      const msg = 'Ehehe~ dielus kepalanya jadi senang banget!';
      setReactionText(msg);
      onReact?.(msg);
    } else {
      s.hopStart = t;
      s.waveBoostUntil = t + 2.9;
      s.talkUntil = t + 2.6;
      s.winkUntil = t + 1.4;
      const msg = 'Hai Amalia! Dadah~ semangat terus ya hari ini!';
      setReactionText(msg);
      onReact?.(msg);
    }
  };

  const handleTap = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = (e.clientY - rect.top) / rect.height;
    triggerReaction(relY < 0.36 ? 'head' : 'body');
  };

  const handleSelectMode = (next: CompanionMode) => {
    setMode(next);
    const t = clockZeroRef.current ? (performance.now() - clockZeroRef.current) * 0.001 : 0;
    const s = animRef.current;

    if (next === 'wave') {
      s.waveBoostUntil = t + 4.5;
      s.hopStart = t;
      s.talkUntil = t + 2.2;
    } else if (next === 'talk') {
      s.talkUntil = t + 3.8;
      s.waveBoostUntil = t + 2.4;
      s.hopStart = t;
    } else if (next === 'wink') {
      s.winkUntil = t + 2.8;
    } else if (next === 'happy') {
      s.happyUntil = t + 3.6;
      s.waveBoostUntil = t + 3.6;
      s.hopStart = t;
    } else {
      s.happyUntil = -1;
      s.winkUntil = -1;
      s.talkUntil = -1;
      s.waveBoostUntil = -1;
    }

    const info = MODES.find((m) => m.id === next);
    if (info) {
      setReactionText(info.quote);
      onReact?.(info.quote);
    }
    setHeartBurstId((n) => n + 1);
  };

  const boxSizeClass =
    size === 'gate'
      ? 'w-[250px] h-[335px] sm:w-[290px] sm:h-[388px]'
      : size === 'compact'
      ? 'w-[140px] h-[188px]'
      : 'w-[295px] h-[395px] sm:w-[350px] sm:h-[468px]';

  return (
    <div className="relative flex flex-col items-center select-none">
      {/* Interactive Living Multi-Frame Anime Character Stage */}
      <button
        type="button"
        onClick={handleTap}
        className={`relative ${boxSizeClass} flex items-center justify-center cursor-pointer group focus:outline-none`}
        aria-label="Sentuh kepala atau badan Bintang untuk melihat animasi reaksinya"
      >
        {/* Back glowing theme aura */}
        <div
          className="absolute inset-4 rounded-full pointer-events-none transition-all duration-500"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${accentColor}52 0%, ${secondaryColor}26 46%, transparent 74%)`,
          }}
        />

        {/* Orbiting dimensional ring 1 */}
        <div
          className="absolute w-[108%] h-[38%] rounded-full border pointer-events-none companion-orbit-a"
          style={{
            borderColor: `${accentColor}77`,
            boxShadow: `0 0 18px ${accentColor}30`,
          }}
        />

        {/* Orbiting dimensional ring 2 */}
        <div
          className="absolute w-[92%] h-[32%] rounded-full border pointer-events-none companion-orbit-b"
          style={{
            borderColor: `${secondaryColor}66`,
          }}
        />

        {/* Initial frame shown cleanly while other 7 frames finish loading */}
        {!ready && (
          <img
            src={FRAMES.idle}
            alt="Karakter anime hidup Amalia"
            referrerPolicy="no-referrer"
            className="relative w-full h-full object-contain pointer-events-none"
            style={{
              maskImage:
                'radial-gradient(ellipse 68% 72% at 50% 49%, rgba(0,0,0,1) 60%, rgba(0,0,0,0.4) 84%, rgba(0,0,0,0) 100%)',
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 72% at 50% 49%, rgba(0,0,0,1) 60%, rgba(0,0,0,0.4) 84%, rgba(0,0,0,0) 100%)',
            }}
          />
        )}

        {/* Real 60fps Multi-Frame Sprite + Layered Blink/Mouth/Expression + Breathing Canvas */}
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-300 ${
            ready ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            filter: `drop-shadow(0 12px 28px ${accentColor}38)`,
          }}
        />

        {/* Foreground sparkles */}
        <Sparkles
          className="absolute top-6 right-5 w-4 h-4 pointer-events-none companion-sparkle-1"
          style={{ color: accentColor }}
        />
        <Sparkles
          className="absolute bottom-14 left-4 w-3.5 h-3.5 pointer-events-none companion-sparkle-2"
          style={{ color: secondaryColor }}
        />

        {/* Floating heart burst on tap / action */}
        {heartBurstId > 0 && (
          <div key={heartBurstId} className="absolute inset-0 pointer-events-none">
            <Heart
              className="absolute top-8 left-12 w-5 h-5 companion-heart-pop-1"
              style={{ color: accentColor }}
              fill="currentColor"
            />
            <Heart
              className="absolute top-4 right-12 w-6 h-6 companion-heart-pop-2"
              style={{ color: '#ff8fb3' }}
              fill="currentColor"
            />
            <Heart
              className="absolute top-14 right-8 w-4 h-4 companion-heart-pop-3"
              style={{ color: secondaryColor }}
              fill="currentColor"
            />
          </div>
        )}
      </button>

      {/* Action Mode + Speed Controls */}
      {showControls && (
        <div className="mt-2 flex flex-col items-center gap-2">
          <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-full surface-panel">
            {MODES.map((m) => {
              const selected = m.id === mode;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMode(m.id)}
                  className={`min-h-[30px] px-3 rounded-full text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                    selected ? 'btn-accent font-semibold' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1.5 text-[10px]">
            <span style={{ color: 'var(--theme-text-muted)' }}>Kecepatan:</span>
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-black/35 border border-white/12">
              {SPEEDS.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSpeed(sp.id)}
                  className={`min-h-[24px] px-2.5 rounded-full font-medium transition-colors cursor-pointer ${
                    speed === sp.id ? 'bg-white/20 text-white' : 'text-white/55 hover:text-white'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px]" style={{ color: 'var(--theme-text-muted)' }}>
            {reactionText && !onReact ? reactionText : 'Elus kepala atau ketuk badan untuk melambai'}
          </p>
        </div>
      )}
    </div>
  );
}
