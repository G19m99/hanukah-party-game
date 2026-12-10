// A cute menorah. `lit` (0–8) candles burn; like the real thing, candles are
// added right to left, so the rightmost ones light first. The shamash always burns.

const SLOTS = [30, 67.5, 105, 142.5, 180, 217.5, 255, 292.5, 330];
const SHAMASH = 4;

function Flame({ x, top, delay }: { x: number; top: number; delay: number }) {
  return (
    <g>
      <circle cx={x} cy={top - 10} r={16} fill="url(#glow)" />
      <g className="flicker" style={{ animationDelay: `${delay}s` }}>
        <path
          d={`M ${x} ${top - 24} C ${x + 8} ${top - 13} ${x + 7} ${top - 2} ${x} ${top - 2} C ${x - 7} ${top - 2} ${x - 8} ${top - 13} ${x} ${top - 24} Z`}
          fill="url(#flame)"
        />
        <path
          d={`M ${x} ${top - 14} C ${x + 3.5} ${top - 9} ${x + 3} ${top - 4} ${x} ${top - 4} C ${x - 3} ${top - 4} ${x - 3.5} ${top - 9} ${x} ${top - 14} Z`}
          fill="#fff3c4"
        />
      </g>
    </g>
  );
}

export default function Menorah({ lit, className }: { lit: number; className?: string }) {
  const candles = SLOTS.map((x, slot) => {
    const isShamash = slot === SHAMASH;
    const index = slot < SHAMASH ? slot : slot - 1; // 0..7 left to right, skipping the shamash
    const burning = isShamash || index >= 8 - lit;
    const top = isShamash ? 8 : 28;
    const height = isShamash ? 32 : 34;
    return { x, isShamash, burning, top, height, index };
  });

  return (
    <svg className={className} viewBox="0 -20 360 170" role="img" aria-label={`${lit} of 8 candles lit`}>
      <defs>
        <linearGradient id="flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff7a1a" />
          <stop offset="0.6" stopColor="#ffb238" />
          <stop offset="1" stopColor="#ffd75e" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#ffcf6b" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffcf6b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="brass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe596" />
          <stop offset="1" stopColor="#d99a1e" />
        </linearGradient>
      </defs>

      {/* base, stem, branch bar */}
      <rect x={132} y={130} width={96} height={13} rx={6.5} fill="url(#brass)" />
      <rect x={173} y={74} width={14} height={60} rx={5} fill="url(#brass)" />
      <rect x={16} y={66} width={328} height={11} rx={5.5} fill="url(#brass)" />
      <rect x={175} y={44} width={10} height={24} rx={3} fill="url(#brass)" />

      {candles.map((c) => (
        <g key={c.x} className={c.burning ? "candle lit" : "candle"}>
          <rect x={c.x - 12} y={c.top + c.height - 1} width={24} height={8} rx={4} fill="url(#brass)" />
          <rect
            x={c.x - 6.5}
            y={c.top}
            width={13}
            height={c.height}
            rx={4}
            fill={c.isShamash ? "#fff6e6" : c.index % 2 ? "#9dbcff" : "#fff6e6"}
            opacity={c.burning ? 1 : 0.5}
          />
          <rect x={c.x - 0.8} y={c.top - 4} width={1.6} height={5} rx={0.8} fill="#5b4632" />
          {c.burning && <Flame x={c.x} top={c.top} delay={(c.x % 7) * 0.13} />}
        </g>
      ))}
    </svg>
  );
}
