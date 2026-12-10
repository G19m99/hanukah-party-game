const MAX_LABEL = 22;

/** Shorten very long names so they fit on a wheel segment (the full name shows in the result text). */
export function wheelLabel(name: string): string {
  return name.length > MAX_LABEL ? name.slice(0, MAX_LABEL - 1).trimEnd() + "…" : name;
}

/** Font size (SVG units, wheel radius 300) so the longest label fits between hub and rim. */
export function wheelFontSize(names: string[], segmentDegrees: number): number {
  const longest = Math.max(4, ...names.map((n) => wheelLabel(n).length));
  return Math.max(14, Math.min(40, 360 / longest, (segmentDegrees / 360) * 900));
}
