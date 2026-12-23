import { describe, expect, it } from "vitest";
import { foldedPage, placer, RATIO, STRIDE } from "@/features/landing/plane";

const still = placer({ x: 0, y: 0, z: 0, size: 1, roll: 0, heading: 0, tilt: 0 });
const corners = (fold: number) => {
  const out: number[] = [];
  foldedPage(fold, still, out);
  return Array.from({ length: out.length / STRIDE }, (_, i) => out.slice(i * STRIDE, (i + 1) * STRIDE));
};
const edges = (all: number[][]) =>
  all.map((a, i) => {
    const b = all[i % 3 === 2 ? i - 2 : i + 1]!;
    return Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
  });

describe("the paper plane", () => {
  it("is a flat A4 page when it is unfolded", () => {
    const all = corners(0);
    expect(Math.max(...all.map((c) => Math.abs(c[2]!)))).toBeLessThan(1e-9);
    expect(Math.max(...all.map((c) => c[0]!))).toBeCloseTo(RATIO / 2);
    expect(Math.max(...all.map((c) => c[1]!)) - Math.min(...all.map((c) => c[1]!))).toBeCloseTo(1);
    // Every triangle faces the reader.
    all.forEach((c) => expect(c[5]).toBeCloseTo(1));
  });

  it("never stretches the paper, and keeps it in one piece", () => {
    const flat = edges(corners(0));
    for (const fold of [0.2, 0.5, 0.8, 1]) {
      const all = corners(fold);
      edges(all).forEach((length, i) => expect(length).toBeCloseTo(flat[i]!, 6));
      // Neighbours stay together. Folded layers lie slightly apart so they cannot flicker, which
      // leaves a gap at the inner creases that is too small to see.
      const seen = new Map<string, number[]>();
      for (const c of all) {
        const key = `${c[6]!.toFixed(6)},${c[7]!.toFixed(6)}`;
        const other = seen.get(key);
        if (other) [0, 1, 2].forEach((axis) => expect(Math.abs(c[axis]! - other[axis]!)).toBeLessThan(0.004));
        seen.set(key, c);
      }
    }
  });
});
