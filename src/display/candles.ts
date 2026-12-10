/** Menorah candles to light for board progress: the first pair lights one, all eight only when the board is done. */
export function candlesLit(matchedPairs: number, totalPairs: number): number {
  if (totalPairs === 0 || matchedPairs === 0) return 0;
  if (matchedPairs >= totalPairs) return 8;
  return Math.min(7, Math.max(1, Math.floor((matchedPairs / totalPairs) * 8)));
}
