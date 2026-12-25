import React, { useMemo } from 'react';

type ConfettiShape = 'diamond' | 'ribbon' | 'star' | 'hex';

interface ConfettiPiece {
  id: number;
  left: number;
  delay: number;
  duration: number;
  driftX: number;
  spin: number;
  size: number;
  color: string;
  shape: ConfettiShape;
  opacity: number;
}

interface EmberParticle {
  id: number;
  left: number;
  delay: number;
  duration: number;
  swayX: number;
  size: number;
  color: string;
  blur: number;
}

const TACTICAL_COLORS = [
  '#facc15', // gold
  '#fde047', // bright gold
  '#f97316', // ember orange
  '#ef4444', // crimson
  '#22d3ee', // portal cyan
  '#34d399', // emerald
  '#fff8e6', // parchment cream
];

const EMBER_COLORS = ['#fef9c3', '#fde047', '#facc15', '#f59e0b', '#fb923c'];
const SHAPES: ConfettiShape[] = ['diamond', 'ribbon', 'star', 'hex'];

// Deterministic PRNG so particles never flicker across re-renders
function seeded(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export const VictoryCelebration: React.FC = () => {
  const { confetti, embers } = useMemo(() => {
    const confettiList: ConfettiPiece[] = Array.from({ length: 48 }, (_, i) => {
      const r1 = seeded(i + 1);
      const r2 = seeded(i + 101);
      const r3 = seeded(i + 201);
      const r4 = seeded(i + 301);
      const r5 = seeded(i + 401);
      return {
        id: i,
        left: r1 * 100,
        delay: r2 * 2.4,
        duration: 3.1 + r3 * 2.3,
        driftX: (r4 - 0.5) * 140,
        spin: 360 + Math.round(r5 * 540),
        size: 8 + Math.round(r3 * 8),
        color: TACTICAL_COLORS[i % TACTICAL_COLORS.length],
        shape: SHAPES[i % SHAPES.length],
        opacity: 0.85 + r2 * 0.15,
      };
    });

    const emberList: EmberParticle[] = Array.from({ length: 34 }, (_, i) => {
      const r1 = seeded(i + 501);
      const r2 = seeded(i + 601);
      const r3 = seeded(i + 701);
      const r4 = seeded(i + 801);
      return {
        id: i,
        left: 6 + r1 * 88,
        delay: r2 * 3.0,
        duration: 2.4 + r3 * 2.2,
        swayX: (r4 - 0.5) * 90,
        size: 5 + Math.round(r3 * 10),
        color: EMBER_COLORS[i % EMBER_COLORS.length],
        blur: r4 > 0.65 ? 1 : 0,
      };
    });

    return { confetti: confettiList, embers: emberList };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Warm golden fire aura radiating behind the victory card */}
      <div className="victory-golden-aura absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full" />

      {/* Bottom molten gold ember bed */}
      <div
        className="absolute inset-x-0 bottom-0 h-44"
        style={{
          background:
            'radial-gradient(ellipse at 50% 100%, rgba(250, 204, 21, 0.32) 0%, rgba(249, 115, 22, 0.18) 38%, transparent 74%)',
        }}
      />

      {/* Rising golden fire embers & sparks */}
      {embers.map((em) => (
        <span
          key={`em-${em.id}`}
          className="animate-victory-ember absolute bottom-[-16px] rounded-full"
          style={
            {
              left: `${em.left}%`,
              width: `${em.size}px`,
              height: `${em.size * 1.45}px`,
              background: `radial-gradient(circle at 50% 35%, #ffffff 0%, ${em.color} 55%, rgba(234,88,12,0) 100%)`,
              boxShadow: `0 0 ${em.size * 1.8}px ${em.color}`,
              filter: em.blur ? 'blur(0.8px)' : undefined,
              animationDelay: `${em.delay}s`,
              animationDuration: `${em.duration}s`,
              '--vx': `${em.swayX}px`,
            } as React.CSSProperties
          }
        />
      ))}

      {/* Tactical confetti raining across the victory screen (isometric diamonds, hex shields, stars, ribbons) */}
      {confetti.map((cf) => (
        <div
          key={`cf-${cf.id}`}
          className="animate-victory-confetti absolute top-[-28px]"
          style={
            {
              left: `${cf.left}%`,
              animationDelay: `${cf.delay}s`,
              animationDuration: `${cf.duration}s`,
              opacity: cf.opacity,
              '--cx': `${cf.driftX}px`,
              '--cr': `${cf.spin}deg`,
            } as React.CSSProperties
          }
        >
          {cf.shape === 'diamond' && (
            <svg width={cf.size + 4} height={cf.size} viewBox="0 0 20 14">
              <polygon points="10,1 19,7 10,13 1,7" fill={cf.color} stroke="#261a12" strokeWidth="1.2" />
            </svg>
          )}
          {cf.shape === 'hex' && (
            <svg width={cf.size + 2} height={cf.size + 2} viewBox="0 0 18 18">
              <polygon
                points="9,1 16,5 16,13 9,17 2,13 2,5"
                fill={cf.color}
                stroke="#261a12"
                strokeWidth="1.2"
              />
            </svg>
          )}
          {cf.shape === 'star' && (
            <svg width={cf.size + 4} height={cf.size + 4} viewBox="0 0 20 20">
              <polygon
                points="10,1 12.5,7.5 19,10 12.5,12.5 10,19 7.5,12.5 1,10 7.5,7.5"
                fill={cf.color}
                stroke="#261a12"
                strokeWidth="1"
              />
            </svg>
          )}
          {cf.shape === 'ribbon' && (
            <div
              className="rounded-xs border border-[#261a12]/50"
              style={{
                width: `${cf.size * 0.65}px`,
                height: `${cf.size * 1.4}px`,
                backgroundColor: cf.color,
              }}
            />
          )}
        </div>
      ))}
    </div>
  );
};
