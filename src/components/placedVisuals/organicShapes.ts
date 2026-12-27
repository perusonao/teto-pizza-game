/**
 * Topping Visuals 2.0 (Issue #824, Cycle 25): tiny deterministic shape generators shared by the cream-cheese / spinach / artichoke placed drawings.
 * Pure functions only (no DOM / React): every path is computed once from fixed numbers, so the drawings are stable across renders and need no ids / defs.
 */

const f = (n: number): string => (Math.round(n * 10) / 10).toString();

/** Deterministic angle in [-range, +range] degrees from a dough-percent coordinate (splitmix-style avalanche, same idea as the other placed drawings). */
export function hashedRotation(x: number, y: number, range: number, salt: number): number {
  if (!Number.isFinite(range)) return 0;
  const xi = Number.isFinite(x) ? Math.round(x * 100) : 0;
  const yi = Number.isFinite(y) ? Math.round(y * 100) : 0;
  const si = Number.isFinite(salt) ? salt | 0 : 0;
  let h = (Math.imul(xi, 0x9e3779b1) ^ Math.imul(yi, 0x85ebca77) ^ si) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return ((h / 0xffffffff) * 2 - 1) * range;
}

/** A closed, softly wobbling ellipse: radius is modulated by two low harmonics so the outline is organic, never a perfect oval. */
export function blobPath(cx: number, cy: number, rx: number, ry: number, phase: number, amp = 0.09, points = 32): string {
  const count = Number.isFinite(points) && points >= 3 ? Math.floor(points) : 32;
  const pts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = (2 * Math.PI * i) / count;
    const k = 1 + amp * Math.sin(3 * t + phase) + amp * 0.55 * Math.cos(5 * t + phase * 1.7);
    pts.push(`${f(cx + rx * k * Math.cos(t))} ${f(cy + ry * k * Math.sin(t))}`);
  }
  return `M${pts.join(" L")}Z`;
}

/**
 * A leaf outline lying along +x from its base (0, 0) to its tip (len, 0), then rotated by `angle` degrees and moved to (cx, cy).
 * `fullness` pushes the widest point toward the base (spinach is ovate: broad near the stem, pointed at the tip); `ruffle` adds a wilted wavy edge.
 */
export function leafPath(cx: number, cy: number, len: number, wid: number, angle: number, fullness: number, ruffle: number, phase: number): string {
  const steps = 14;
  const safeFullness = Number.isFinite(fullness) && fullness > 0 ? fullness : 1;
  const a = (angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const place = (u: number, v: number): string => `${f(cx + u * cos - v * sin)} ${f(cy + u * sin + v * cos)}`;
  const half = (t: number, side: number): number => {
    const body = Math.pow(Math.sin(Math.PI * Math.pow(t, safeFullness)), 0.55);
    return wid * body * (1 + ruffle * Math.sin(t * 17 + phase + side * 1.3));
  };
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    top.push(place(len * t, -half(t, 1)));
    bottom.push(place(len * (1 - t), half(1 - t, -1)));
  }
  return `M${top.join(" L")} L${bottom.join(" L")}Z`;
}

/** A straight-ish line along a leaf's midrib or a vein: from (u0, v0) to (u1, v1) in the leaf's own frame. */
export function leafLine(cx: number, cy: number, angle: number, u0: number, v0: number, u1: number, v1: number): string {
  const a = (angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  return `M${f(cx + u0 * cos - v0 * sin)} ${f(cy + u0 * sin + v0 * cos)} L${f(cx + u1 * cos - v1 * sin)} ${f(cy + u1 * sin + v1 * cos)}`;
}
