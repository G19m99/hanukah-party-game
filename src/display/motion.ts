/**
 * Timings shared by the projector's animations and the MC laptop's sounds,
 * so the ticks follow the wheel and the fanfare lands with the winner screen.
 */

export const SPIN_MS = 4800;
export const WHEEL_TURNS = 6;
/** The wheel's slow-down curve, as CSS cubic-bezier control points. */
export const WHEEL_EASING = [0.12, 0.8, 0.18, 1] as const;
export const WHEEL_EASING_CSS = `cubic-bezier(${WHEEL_EASING.join(", ")})`;

/** Pause after the final pair before the winner screen shows. */
export const WINNER_DELAY_MS = 1800;

/** How far the wheel turns to stop with the middle of slice `targetIndex` under the pointer. */
export function wheelLandingDegrees(targetIndex: number, slices: number): number {
  return 360 * WHEEL_TURNS - (targetIndex + 0.5) * (360 / slices);
}
