import { useEffect, useState } from "react";
import { wheelFontSize, wheelLabel } from "./wheelLabels";
import { SPIN_MS, WHEEL_EASING_CSS, wheelLandingDegrees } from "./motion";

const R = 300;

function segmentPath(i: number, n: number) {
  if (n === 1) return `M ${R} 0 A ${R} ${R} 0 1 1 ${R - 0.01} 0 Z`;
  const a0 = (i / n) * 2 * Math.PI - Math.PI / 2;
  const a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
  const x0 = R + R * Math.cos(a0);
  const y0 = R + R * Math.sin(a0);
  const x1 = R + R * Math.cos(a1);
  const y1 = R + R * Math.sin(a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${R} ${R} L ${x0} ${y0} A ${R} ${R} 0 ${large} 1 ${x1} ${y1} Z`;
}

/** One triangle of a Star of David centred on (cx, cy). */
function star(cx: number, cy: number, r: number, flipped: boolean) {
  const s = flipped ? -1 : 1;
  return [
    [cx, cy - s * r],
    [cx + r * 0.866, cy + s * r * 0.5],
    [cx - r * 0.866, cy + s * r * 0.5],
  ]
    .map((pt) => pt.join(","))
    .join(" ");
}

/**
 * Full-screen wheel. Mounts already spinning toward `targetIndex`;
 * calls `onLanded` when it stops.
 */
export default function Wheel(props: {
  names: string[];
  targetIndex: number;
  team: number;
  onLanded: () => void;
}) {
  const { names, targetIndex, team, onLanded } = props;
  const n = names.length;
  const seg = 360 / n;
  const [rotation, setRotation] = useState(0);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    // Land near the middle of the target segment, under the pointer at the top.
    const jitter = (Math.random() - 0.5) * seg * 0.3;
    const target = wheelLandingDegrees(targetIndex, n) + jitter;
    const raf = requestAnimationFrame(() => setRotation(target));
    const t = setTimeout(() => {
      setLanded(true);
      onLanded();
    }, SPIN_MS + 100);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`wheel-overlay team-${team}`}>
      <div className="wheel-wrap">
        <svg className="wheel-pointer" viewBox="0 0 60 92" aria-hidden="true">
          <rect x="25" y="2" width="10" height="18" rx="4" fill="#d99a1e" />
          <path d="M8 18 H52 a6 6 0 0 1 6 6 V52 L30 90 L2 52 V24 a6 6 0 0 1 6 -6 Z" fill="url(#dreidel)" stroke="#6b4300" strokeWidth="2.5" />
          <text x="30" y="48" textAnchor="middle" dominantBaseline="middle" fontSize="28" fontWeight="700" fill="#6b4300">נ</text>
          <defs>
            <linearGradient id="dreidel" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe596" />
              <stop offset="1" stopColor="#f0b02c" />
            </linearGradient>
          </defs>
        </svg>
        <svg
          className="wheel"
          viewBox={`0 0 ${R * 2} ${R * 2}`}
          style={{ transform: `rotate(${rotation}deg)`, transitionDuration: `${SPIN_MS}ms`, transitionTimingFunction: WHEEL_EASING_CSS }}
        >
          {names.map((name, i) => {
            const mid = (i + 0.5) * seg;
            return (
              <g key={i}>
                <path d={segmentPath(i, n)} className={`seg seg-${i % 3}`} />
                <text
                  x={R}
                  y={R}
                  transform={`rotate(${mid - 90} ${R} ${R}) translate(${R * 0.9} 0)`}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fontSize={wheelFontSize([name], seg)}
                  className={landed && i === targetIndex ? "seg-text winner" : "seg-text"}
                >
                  {wheelLabel(name)}
                </text>
              </g>
            );
          })}
          <circle cx={R} cy={R} r={R * 0.14} className="hub" />
          <circle cx={R} cy={R} r={R * 0.11} className="hub-ring" />
          <polygon className="hub-star" points={star(R, R, R * 0.07, false)} />
          <polygon className="hub-star" points={star(R, R, R * 0.07, true)} />
        </svg>
      </div>
      <div className={`wheel-result ${landed ? "show" : ""}`}>
        <span className="wheel-name">{names[targetIndex]}</span>
        <span className="wheel-sub">pick two cards</span>
      </div>
    </div>
  );
}
