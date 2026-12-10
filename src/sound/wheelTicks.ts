import { SPIN_MS, WHEEL_EASING } from "../display/motion";

/** A CSS `cubic-bezier()` timing function: share of the distance covered at share `t` of the time. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const curve = (a: number, b: number, s: number) => 3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (curve(x1, x2, mid) < t) lo = mid;
      else hi = mid;
    }
    return curve(y1, y2, (lo + hi) / 2);
  };
}

/**
 * When (ms after the spin starts) each slice edge passes the wheel's pointer, for a wheel of
 * `slices` names turning `totalDegrees`. Ticks closer than `minGapMs` blur into a buzz, so they're dropped.
 */
export function wheelTickTimes(totalDegrees: number, slices: number, minGapMs = 35): number[] {
  const slice = 360 / slices;
  const ease = cubicBezier(...WHEEL_EASING);
  const times: number[] = [];
  let last = -Infinity;
  for (let k = 1; k * slice <= totalDegrees; k++) {
    const goal = (k * slice) / totalDegrees;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (ease(mid) < goal) lo = mid;
      else hi = mid;
    }
    const ms = hi * SPIN_MS;
    if (ms - last >= minGapMs) {
      times.push(ms);
      last = ms;
    }
  }
  return times;
}
