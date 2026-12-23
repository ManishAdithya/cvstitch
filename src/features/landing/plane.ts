/**
 * The geometry of a paper plane. Every crease of a classic dart passes through its nose, the middle
 * of the top edge, so folding is only a matter of turning wedges of the page around lines through
 * that point. Lengths are in page heights. A flat page faces +z.
 */
export const RATIO = 210 / 297;
export type Vec = [number, number, number];

const RAD = Math.PI / 180;
/** Where the wings bend away from the body, as an angle from the middle line. */
const WING = 8.5;
/** The creases on one half of the page, from the middle line out to the top edge. */
const CREASES = [0, WING, 22.5, 45 - WING, 45, 45 + WING, 67.5, 90 - WING, 90];

const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (from: number, to: number, t: number) => {
  const x = clamp((t - from) / (to - from));
  return x * x * (3 - 2 * x);
};

/** Turns a point around the line from the nose at `angle` from the middle. Positive lifts the outer side. */
function turn([x, y, z]: Vec, angle: number, by: number): Vec {
  const a = angle * RAD;
  const [dx, dy] = [Math.sin(a), -Math.cos(a)];
  const [c, s] = [Math.cos(by * RAD), Math.sin(by * RAD)];
  const along = (dx * x + dy * y) * (1 - c);
  return [x * c + dy * z * s + dx * along, y * c - dx * z * s + dy * along, z * c + (dx * y - dy * x) * s];
}

/** The point where a line from the nose leaves the page. */
function edge(angle: number): [number, number] {
  const tan = Math.tan(angle * RAD);
  return angle < 90 && tan <= RATIO / 2 ? [tan, 1] : [RATIO / 2, angle < 90 ? RATIO / 2 / tan : 0];
}

const CORNER = Math.atan(RATIO / 2) / RAD;
const WEDGES = CREASES.slice(1).map((to, i) => {
  const from = CREASES[i]!;
  const rim = [edge(from), ...(from < CORNER && CORNER < to ? [[RATIO / 2, 1] as [number, number]] : []), edge(to)];
  return { middle: (from + to) / 2, rim };
});

/** Numbers per corner: position, direction it faces, place on the page. */
export const STRIDE = 8;

/**
 * The page as triangles, `fold` of the way from flat (0) to a plane (1): first the corners, then the
 * sides, then the body and wings. Angles stop just short of 180 degrees, so the layers do not flicker.
 */
export function foldedPage(fold: number, place: (point: Vec) => Vec, out: number[]) {
  const corners = smooth(0, 0.36, fold) * 179.4;
  const sides = smooth(0.3, 0.66, fold) * 179.2;
  const body = smooth(0.6, 1, fold) * 82;
  for (const { middle, rim } of WEDGES) {
    const inner = middle > 45 ? 90 - middle : middle;
    const last = inner > 22.5 ? 45 - inner : inner;
    const bend = (point: Vec): Vec => {
      let p = point;
      if (middle > 45) p = turn(p, 45, corners);
      if (inner > 22.5) p = turn(p, 22.5, sides);
      if (last > WING) p = turn(p, WING, -body * 1.02);
      return turn(p, 0, body);
    };
    for (const side of [1, -1]) {
      const corner = ([u, y]: [number, number]) => {
        const [bx, by, bz] = bend([u, -y, 0]);
        return { at: place([bx * side, by + 0.5, bz]), map: [0.5 + (u * side) / RATIO, y] as const };
      };
      const nose = corner([0, 0]);
      const points = rim.map(corner);
      for (let i = 1; i < points.length; i++) {
        // The same order on both halves would show the back of one of them.
        const [a, b, c] = side > 0 ? [nose, points[i - 1]!, points[i]!] : [nose, points[i]!, points[i - 1]!];
        const [p, q, r] = [a.at, b.at, c.at];
        const u: Vec = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const v: Vec = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
        const n: Vec = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const length = Math.hypot(...n) || 1;
        for (const { at, map } of [a, b, c]) out.push(...at, n[0] / length, n[1] / length, n[2] / length, ...map);
      }
    }
  }
}

/** Where a page is and how it is turned, in degrees: roll around its nose, then heading, then tilt. */
export interface Place {
  x: number;
  y: number;
  z: number;
  size: number;
  roll: number;
  heading: number;
  tilt: number;
}

export function placer({ x, y, z, size, roll, heading, tilt }: Place) {
  const [cr, sr, ch, sh, ct, st] = [roll, heading, tilt].flatMap((a) => [Math.cos(a * RAD), Math.sin(a * RAD)]) as [number, number, number, number, number, number];
  return ([px, py, pz]: Vec): Vec => {
    const [ax, az] = [px * cr + pz * sr, pz * cr - px * sr];
    const [bx, by] = [ax * ch - py * sh, ax * sh + py * ch];
    return [bx * size + x, (by * ct - az * st) * size + y, (by * st + az * ct) * size + z];
  };
}

export const between = (a: Place, b: Place, t: number) => Object.fromEntries((Object.keys(a) as (keyof Place)[]).map((key) => [key, a[key] + (b[key] - a[key]) * t])) as unknown as Place;
