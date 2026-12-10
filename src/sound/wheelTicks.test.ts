import { describe, expect, test } from "vitest";
import { cubicBezier, wheelTickTimes } from "./wheelTicks";
import { SPIN_MS, WHEEL_EASING, wheelLandingDegrees } from "../display/motion";

describe("cubicBezier (CSS timing functions)", () => {
  test("matches the browser's built-in curves", () => {
    expect(cubicBezier(0, 0, 1, 1)(0.3)).toBeCloseTo(0.3, 4);
    // CSS "ease" is cubic-bezier(0.25, 0.1, 0.25, 1); at half time it is ~80% of the way.
    expect(cubicBezier(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.8024, 3);
    expect(cubicBezier(...WHEEL_EASING)(0)).toBe(0);
    expect(cubicBezier(...WHEEL_EASING)(1)).toBe(1);
  });
});

describe("wheelTickTimes", () => {
  test("one tick each time a name's slice passes the pointer, all within the spin", () => {
    const degrees = wheelLandingDegrees(2, 5);
    const ticks = wheelTickTimes(degrees, 5, 0);
    expect(ticks).toHaveLength(Math.floor(degrees / 72));
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]).toBeGreaterThan(ticks[i - 1]);
    expect(ticks[0]).toBeGreaterThan(0);
    expect(ticks.at(-1)!).toBeLessThanOrEqual(SPIN_MS);
  });

  test("ticks slow down as the wheel does", () => {
    const ticks = wheelTickTimes(wheelLandingDegrees(0, 6), 6, 0);
    const firstGap = ticks[1] - ticks[0];
    const lastGap = ticks.at(-1)! - ticks.at(-2)!;
    expect(lastGap).toBeGreaterThan(firstGap * 5);
  });

  test("ticks too close together to hear apart are thinned out", () => {
    const ticks = wheelTickTimes(wheelLandingDegrees(0, 12), 12, 40);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i] - ticks[i - 1]).toBeGreaterThanOrEqual(40);
  });
});
