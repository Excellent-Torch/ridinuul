import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { PartyPopper, Sparkles, Gift, Crown, Star } from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const YEAR = 2027;

/**
 * The celebration only runs during the holiday window:
 * Dec 20 of the prior year through Jan 5 of the new year (local time).
 * Outside this range both the badge and the decorations render nothing.
 */
const WINDOW_START = new Date(YEAR - 1, 11, 20, 0, 0, 0, 0);
const WINDOW_END = new Date(YEAR, 0, 5, 23, 59, 59, 999);

function isHolidayWindow(now: Date = new Date()): boolean {
  return now >= WINDOW_START && now <= WINDOW_END;
}

const CONFETTI_COLORS = [
  '#F6C453',
  '#FFD97A',
  '#FFF3D6',
  '#E63946',
  '#C1121F',
  '#2EC4B6',
  '#4CC9F0',
  '#9B5DE5',
  '#F15BB5',
  '#FFFFFF',
];

const ARTIFACT_COLORS = [
  '#F6C453',
  '#FFD97A',
  '#E63946',
  '#2EC4B6',
  '#4CC9F0',
  '#9B5DE5',
  '#F15BB5',
  '#FFF3D6',
];

/* ------------------------------------------------------------------ */
/*  Reduced motion                                                     */
/* ------------------------------------------------------------------ */

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

/* ------------------------------------------------------------------ */
/*  Canvas confetti engine (dependency-free, capped particle count)    */
/* ------------------------------------------------------------------ */

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rotation: number;
  vr: number;
  color: string;
  circle: boolean;
  wobble: number;
  wobbleSpeed: number;
  wobblePhase: number;
}

function makeParticle(x: number, y: number, vx: number, vy: number): ConfettiParticle {
  return {
    x,
    y,
    vx,
    vy,
    w: 5 + Math.random() * 6,
    h: 8 + Math.random() * 8,
    rotation: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.32,
    color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
    circle: Math.random() < 0.28,
    wobble: 0.6 + Math.random() * 1.6,
    wobbleSpeed: 0.04 + Math.random() * 0.08,
    wobblePhase: Math.random() * Math.PI * 2,
  };
}

class ConfettiEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: ConfettiParticle[] = [];
  private raf = 0;
  private last = 0;
  private dpr = 1;
  private width = 0;
  private height = 0;
  private timers: number[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context is unavailable');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', this.resize, { passive: true });
  }

  private resize = () => {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private spawnCannon(originX: number, originY: number, baseAngle: number, count: number) {
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (Math.random() - 0.5) * 0.9;
      const speed = 7 + Math.random() * 8;
      this.particles.push(
        makeParticle(originX, originY, Math.cos(angle) * speed, Math.sin(angle) * speed),
      );
    }
  }

  /** Fire two upward cannons plus a short top-down rain. */
  burst = (power = 1) => {
    const w = this.width || window.innerWidth;
    const h = this.height || window.innerHeight;
    const scale = power * (w < 640 ? 0.8 : 1);

    this.spawnCannon(w * 0.06, h * 0.92, -Math.PI / 2 + 0.32, Math.round(55 * scale));
    this.spawnCannon(w * 0.94, h * 0.92, -Math.PI / 2 - 0.32, Math.round(55 * scale));

    const rainCount = Math.round(24 * scale);
    for (let i = 0; i < rainCount; i++) {
      this.particles.push(
        makeParticle(
          Math.random() * w,
          -20 - Math.random() * h * 0.2,
          (Math.random() - 0.5) * 1.6,
          1.5 + Math.random() * 2.5,
        ),
      );
    }

    // Hard safety cap so a long session can never accumulate particles.
    if (this.particles.length > 420) {
      this.particles.splice(0, this.particles.length - 420);
    }
    this.ensureLoop();
  };

  private ensureLoop() {
    if (this.raf) return;
    this.last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(2.5, Math.max(0.1, (now - this.last) / 16.667));
      this.last = now;
      const { ctx, width: w, height: h } = this;

      ctx.clearRect(0, 0, w, h);

      const list = this.particles;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.vy += 0.22 * dt;
        p.vx *= Math.pow(0.992, dt);
        p.vy *= Math.pow(0.996, dt);
        p.wobblePhase += p.wobbleSpeed * dt;
        p.x += p.vx * dt + Math.sin(p.wobblePhase) * p.wobble * 0.4;
        p.y += p.vy * dt;
        p.rotation += p.vr * dt;

        if (p.y > h + 48 || p.x < -80 || p.x > w + 80) {
          list.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.circle) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const ribbonHeight = p.h * (0.5 + 0.5 * Math.abs(Math.sin(p.wobblePhase)));
          ctx.fillRect(-p.w / 2, -ribbonHeight / 2, p.w, ribbonHeight);
        }
        ctx.restore();
      }

      if (list.length > 0) {
        this.raf = requestAnimationFrame(tick);
      } else {
        this.raf = 0;
        ctx.clearRect(0, 0, w, h);
      }
    };

    this.raf = requestAnimationFrame(tick);
  }

  /** Welcome burst plus occasional gentle cannons while the scene is live. */
  startAmbient() {
    this.stopAmbient();

    const welcome = window.setTimeout(() => this.burst(0.95), 450);
    this.timers.push(welcome);

    const scheduleNext = () => {
      const id = window.setTimeout(
        () => {
          if (!document.hidden) this.burst(0.6);
          scheduleNext();
        },
        15000 + Math.random() * 7000,
      );
      this.timers.push(id);
    };
    scheduleNext();
  }

  stopAmbient() {
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
  }

  destroy() {
    this.stopAmbient();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.removeEventListener('resize', this.resize);
    this.particles = [];
  }
}

function ConfettiCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new ConfettiEngine(canvasRef.current);
    engine.startAmbient();
    return () => engine.destroy();
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 block" aria-hidden="true" />;
}

/* ------------------------------------------------------------------ */
/*  Decorative SVG shapes                                              */
/* ------------------------------------------------------------------ */

function SparkleShape({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true" focusable="false">
      <path d="M12 0c.7 6.3 5 10.6 12 12-7 1.4-11.3 5.7-12 12-.7-6.3-5-10.6-12-12C7 10.6 11.3 6.3 12 0z" />
    </svg>
  );
}

function BurstShape({ size, color }: { size: number; color: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke={color}
      strokeWidth="2.4"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = (i * Math.PI) / 4;
        const x1 = 24 + Math.cos(angle) * 8;
        const y1 = 24 + Math.sin(angle) * 8;
        const x2 = 24 + Math.cos(angle) * 21;
        const y2 = 24 + Math.sin(angle) * 21;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
      <circle cx="24" cy="24" r="3.4" fill={color} stroke="none" />
    </svg>
  );
}

function BalloonShape({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 40" aria-hidden="true" focusable="false">
      <path
        d="M16 2c7.2 0 12 5.4 12 12.4 0 8-6 14.6-12 14.6S4 22.4 4 14.4C4 7.4 8.8 2 16 2z"
        fill={color}
      />
      <path d="M16 29l-2.2 3.4h4.4L16 29z" fill={color} />
      <path
        d="M16 32.4c0 2.6 2.4 2.8 2.4 5.2"
        stroke={color}
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
        opacity="0.8"
      />
      <ellipse cx="12" cy="11" rx="3" ry="4.4" fill="#ffffff" opacity="0.28" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Rolling artifact model                                             */
/* ------------------------------------------------------------------ */

type ShapeKind =
  | 'sparkle'
  | 'star'
  | 'burst'
  | 'balloon'
  | 'gift'
  | 'party'
  | 'crown'
  | 'chip2027';

type MotionKind = 'drift-roll' | 'drift-sway' | 'float';

interface ArtifactConfig {
  id: number;
  shape: ShapeKind;
  motion: MotionKind;
  top: number;
  left: number;
  size: number;
  dur: number;
  delay: number;
  reverse: boolean;
  color: string;
  swayDur: number;
  opacity: number;
}

const SHAPE_CYCLE: ShapeKind[] = [
  'sparkle',
  'chip2027',
  'star',
  'balloon',
  'gift',
  'burst',
  'party',
  'crown',
];

const FLOAT_SPOTS = [
  { top: 13, left: 2.5 },
  { top: 19, left: 90.5 },
  { top: 47, left: 1.5 },
  { top: 53, left: 92 },
  { top: 71, left: 88 },
  { top: 36, left: 94 },
];

function buildArtifacts(count: number, small: boolean): ArtifactConfig[] {
  const list: ArtifactConfig[] = [];

  for (let i = 0; i < count; i++) {
    const shape = SHAPE_CYCLE[i % SHAPE_CYCLE.length];
    const isFloat = i % 4 === 3;
    const motion: MotionKind = isFloat
      ? 'float'
      : shape === 'sparkle' || shape === 'star' || shape === 'burst'
        ? 'drift-roll'
        : 'drift-sway';

    const isChip = shape === 'chip2027';
    const size = isChip ? 12 + Math.random() * 5 : 19 + Math.random() * 22;
    const dur = isFloat ? 6 + Math.random() * 4 : small ? 11 + Math.random() * 9 : 16 + Math.random() * 12;
    const delay = isFloat ? -Math.random() * 6 : -Math.random() * dur;
    const spot = FLOAT_SPOTS[i % FLOAT_SPOTS.length];

    list.push({
      id: i,
      shape,
      motion,
      top: isFloat ? spot.top : 4 + Math.random() * (small ? 64 : 78),
      left: spot.left,
      size,
      dur,
      delay,
      reverse: !isFloat && Math.random() < 0.4,
      color: ARTIFACT_COLORS[(Math.random() * ARTIFACT_COLORS.length) | 0],
      swayDur: 3 + Math.random() * 2.4,
      opacity: 0.82 + Math.random() * 0.18,
    });
  }

  return list;
}

function ArtifactShape({ artifact }: { artifact: ArtifactConfig }) {
  const { shape, size, color } = artifact;

  switch (shape) {
    case 'sparkle':
      return <SparkleShape size={size} color={color} />;
    case 'burst':
      return <BurstShape size={size + 10} color={color} />;
    case 'balloon':
      return <BalloonShape size={size + 8} color={color} />;
    case 'gift':
      return <Gift size={size} color={color} strokeWidth={2.2} />;
    case 'party':
      return <PartyPopper size={size} color={color} strokeWidth={2.2} />;
    case 'crown':
      return <Crown size={size} color={color} strokeWidth={2.2} />;
    case 'star':
      return <Star size={size} color={color} fill={color} strokeWidth={1.6} />;
    case 'chip2027':
      return (
        <span className="ny-chip ny-chip--year" style={{ fontSize: size }}>
          {YEAR}
        </span>
      );
    default:
      return null;
  }
}

function ArtifactNode({ artifact }: { artifact: ArtifactConfig }) {
  const { motion, top, left, opacity, color, dur, delay, reverse, swayDur } = artifact;

  if (motion === 'float') {
    const outerStyle = {
      top: `${top}%`,
      left: `${left}%`,
      opacity,
      color,
    } as CSSProperties;
    const innerStyle = {
      '--ny-dur': `${dur}s`,
      '--ny-delay': `${delay}s`,
    } as CSSProperties;

    return (
      <div className="ny-artifact" style={outerStyle}>
        <div className="ny-motion ny-float" style={innerStyle}>
          <ArtifactShape artifact={artifact} />
        </div>
      </div>
    );
  }

  const outerStyle = {
    top: `${top}%`,
    opacity,
    color,
    '--ny-dur': `${dur}s`,
    '--ny-delay': `${delay}s`,
  } as CSSProperties;

  const innerStyle =
    motion === 'drift-sway'
      ? ({ '--ny-sway': `${swayDur}s` } as CSSProperties)
      : undefined;

  return (
    <div
      className={`ny-artifact ny-motion ny-drift${reverse ? ' ny-drift--rev' : ''}`}
      style={outerStyle}
    >
      <div
        className={`ny-motion ${motion === 'drift-roll' ? 'ny-roll' : 'ny-sway'}`}
        style={innerStyle}
      >
        <ArtifactShape artifact={artifact} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero badge (mounted inside the hero section in App.tsx)            */
/* ------------------------------------------------------------------ */

export function NewYearHeroBadge() {
  if (!isHolidayWindow()) return null;

  return (
    <span className="ny-badge-in mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-amber-200/40 bg-amber-400/15 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-amber-200 backdrop-blur-sm sm:mb-3.5 sm:px-4 sm:py-1.5 sm:text-xs">
      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
      Happy New Year {YEAR}
      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */

export default function NewYearCelebration() {
  const reducedMotion = usePrefersReducedMotion();

  const isSmallScreen = useMemo(
    () => typeof window !== 'undefined' && window.innerWidth < 640,
    [],
  );
  const artifacts = useMemo(
    () => buildArtifacts(isSmallScreen ? 11 : 18, isSmallScreen),
    [isSmallScreen],
  );

  // Outside the holiday window (or with reduced motion) nothing animates.
  if (reducedMotion || !isHolidayWindow()) return null;

  return (
    <div className="ny-layer ny-live" aria-hidden="true">
      <ConfettiCanvas />
      {artifacts.map((artifact) => (
        <ArtifactNode key={artifact.id} artifact={artifact} />
      ))}
    </div>
  );
}
