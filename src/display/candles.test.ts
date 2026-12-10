import { expect, test } from "vitest";
import { candlesLit } from "./candles";

test("no candles before any pair is found", () => {
  expect(candlesLit(0, 12)).toBe(0);
  expect(candlesLit(0, 0)).toBe(0);
});

test("the first pair always lights a candle", () => {
  expect(candlesLit(1, 40)).toBe(1);
});

test("all eight only when the board is done", () => {
  expect(candlesLit(11, 12)).toBe(7);
  expect(candlesLit(12, 12)).toBe(8);
});

test("halfway lights four", () => {
  expect(candlesLit(6, 12)).toBe(4);
});
