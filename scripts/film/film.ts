/**
 * The demo video: one shot, in a world where everything is paper. A crumpled draft opens into the app,
 * and every step folds, flips, curls or tears into the next. `world(t)` is the whole film: it says what
 * is on the desk and where the camera is at any moment, so every picture can be made on its own.
 */
import { foldedPage, STRIDE } from "../../src/features/landing/plane";
import { studio } from "./paper";
import type { Thing, Tone, Vec, View } from "./paper";

interface Shot { file: string; at: [number, number]; wait: number; click: boolean }
interface Word { width: number; height: number; letters: [number, number][] }
interface Shots { scenes: Record<string, Shot[]>; words: Record<string, Word>; long: { height: number; blocks: { text: string; top: number; bottom: number }[] }; preview: { x: number; y: number; width: number } }

const NAVY: Tone = [0.102, 0.161, 0.271];
const CLAY: Tone = [0.66, 0.298, 0.205];
const MIST: Tone = [0.79, 0.82, 0.85];
const RUST: Tone = [0.8, 0.385, 0.27];

const { PI, sin, cos, min, max, abs, floor, hypot, exp } = Math;
const clamp = (x: number, a = 0, b = 1) => min(b, max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: Vec, b: Vec, k: number): Vec => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const part = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const ease = (k: number) => k * k * (3 - 2 * k);
const soft = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);
const out = (k: number) => 1 - (1 - k) ** 3;
const into = (k: number) => k ** 3;
/** Goes past the end, then settles there. */
const spring = (x: number, bounce = 5, speed = 11) => (x <= 0 ? 0 : 1 - exp(-bounce * x) * cos(speed * x));
const random = (seed: number) => {
  const x = sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - floor(x);
};
/** Turns about x, then y, then z. */
const spun = (p: Vec, rx: number, ry: number, rz: number): Vec => {
  let [x, y, z] = p;
  [y, z] = [y * cos(rx) - z * sin(rx), y * sin(rx) + z * cos(rx)];
  [x, z] = [x * cos(ry) + z * sin(ry), z * cos(ry) - x * sin(ry)];
  [x, y] = [x * cos(rz) - y * sin(rz), x * sin(rz) + y * cos(rz)];
  return [x, y, z];
};
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

type UV = [number, number, number, number];
/** A sheet as a grid of triangles. `shape` gives the place of each point, `map` its place on the pictures. */
function grid(nx: number, ny: number, shape: (u: number, v: number) => Vec, map: (u: number, v: number) => UV = (u, v) => [u, v, u, v]) {
  const corners: number[] = [];
  const points: number[][] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) points.push([...shape(i / nx, j / ny), ...map(i / nx, j / ny)]);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const [p, q, r, s] = [points[a]!, points[a + 1]!, points[a + nx + 1]!, points[a + nx + 2]!];
      corners.push(...p, ...r, ...q, ...q, ...r, ...s);
    }
  return corners;
}

const [W, H] = [16, 10];
const flat = (u: number, v: number, w = W, h = H): Vec => [(u - 0.5) * w, (0.5 - v) * h, 0];
const onScreen = ([x, y]: [number, number]): [number, number] => [(x / 1440 - 0.5) * W, (0.5 - y / 900) * H];

/** From a ball (1) to a flat sheet (0). Paper creases in straight lines, so both ends are made of flat faces. */
function crumpled(k: number, w: number, h: number, radius: number, seed: number) {
  const wrap = soft(clamp(k * 1.25 - 0.2));
  const rough = clamp(k * 1.6) ** 0.8;
  const creases = Array.from({ length: 9 }, (_, i) => {
    const a = random(seed + i * 5.3) * PI;
    return { a: cos(a), b: sin(a), often: 1.1 + random(seed + i * 2.9) * 3.4, off: random(seed + i), deep: 0.5 - i * 0.03 };
  });
  const faces = Array.from({ length: 34 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 34;
    const a = i * 2.399963 + random(seed + i * 9.1) * 0.7;
    const wide = Math.sqrt(1 - y * y);
    return [cos(a) * wide, y, sin(a) * wide, 0.8 + random(seed + i * 3.7) * 0.24] as const;
  });
  return (u: number, v: number): Vec => {
    const [x, y] = [(u - 0.5) * w, (0.5 - v) * h];
    let bumps = 0;
    for (const { a, b, often, off, deep } of creases) {
      const s = ((x * a + y * b) / w) * often * 2 + off;
      bumps += (abs(s - floor(s) - 0.5) * 2 - 0.5) * deep;
    }
    const open: Vec = [x * (1 - 0.28 * rough), y * (1 - 0.28 * rough), (bumps * 1.25 + 1.1) * rough + (hypot(x / w, y / h) * 2) ** 2 * wrap * 5];
    if (!wrap) return open;
    const [a, b] = [(u - 0.5) * PI * 2, (v - 0.5) * PI];
    const n: Vec = [cos(b) * sin(a), -sin(b), -cos(b) * cos(a)];
    let deep = 1.25;
    for (const [fx, fy, fz, far] of faces) deep = min(deep, far / max(0.35, n[0] * fx + n[1] * fy + n[2] * fz));
    deep = radius * (deep + bumps * 0.09);
    return mix3(open, [n[0] * deep, n[1] * deep, n[2] * deep + radius], wrap);
  };
}
/** Falls from a height and bounces. Gives the height above the desk. */
function bounce(t: number, height: number) {
  const g = 34;
  let fall = Math.sqrt((2 * height) / g);
  if (t < fall) return height - (g * t * t) / 2;
  let [left, speed] = [t - fall, g * fall * 0.45];
  for (let i = 0; i < 4; i++) {
    fall = (2 * speed) / g;
    if (left < fall) return speed * left - (g * left * left) / 2;
    left -= fall;
    speed *= 0.42;
  }
  return 0;
}
/** Rolls the part past `line` around a cylinder and lays the rest on top, upside down. `way` is an angle. */
function curl(p: Vec, line: number, way: number, radius: number): Vec {
  const [dx, dy] = [cos(way), sin(way)];
  const past = p[0] * dx + p[1] * dy - line;
  if (past <= 0) return p;
  const a = past / radius;
  const on = a < PI ? radius * sin(a) : -(past - PI * radius);
  return [p[0] + dx * (on - past), p[1] + dy * (on - past), p[2] + (a < PI ? radius * (1 - cos(a)) : 2 * radius)];
}

export async function open(canvas: HTMLCanvasElement, folder: string, width: number, height: number) {
  const { scenes, words, long, preview } = (await (await fetch(`${folder}/shots.json`)).json()) as Shots;
  const paint = studio(canvas, width, height);

  // When everything happens, in seconds.
  const plan = (name: string, start: number, pace: number) => {
    let at = start;
    const steps = scenes[name]!.map((shot) => ({ ...shot, from: at, to: (at += shot.wait * pace) }));
    return { name, start, end: at, steps };
  };
  const write = plan("write", 5.5, 1.32);
  const sections = plan("sections", write.end + 1.9, 1.36);
  const create = plan("create", sections.end + 1.5, 1.45);
  const fit = plan("fit", create.end + 1.35, 1.75);
  const ACCORDION = write.end;
  const BLINDS = sections.end;
  const CURL = create.end;
  const clicks = fit.steps.filter((step) => step.click).map((step) => step.from);
  const [, cutOne, cutTwo, EXPORT] = [clicks[0]!, clicks[1]!, clicks[2]!, clicks[3]!];
  const LIFT = fit.start + 1.0;
  const FOLD = EXPORT + 0.45;
  const FLY = FOLD + 2.5;
  const LOGO = FLY + 3.7;
  const END = LOGO + 5;

  const shotAt = (scene: ReturnType<typeof plan>, t: number) => scene.steps.findLast((step) => step.from <= t) ?? scene.steps[0]!;
  const pointer = (scene: ReturnType<typeof plan>, t: number): [number, number] => {
    const i = scene.steps.indexOf(shotAt(scene, t));
    const [now, next] = [scene.steps[i]!, scene.steps[i + 1]];
    const from = onScreen(now.at);
    if (!next || next.at === now.at) return from;
    const to = onScreen(next.at);
    const k = soft(part(t, max(now.from, next.from - 0.62), next.from - 0.06));
    // A curved way there looks like a hand, not a ruler.
    const bend = sin(k * PI) * min(1.2, hypot(to[0] - from[0], to[1] - from[1]) * 0.14);
    return [mix(from[0], to[0], k) + bend * 0.4, mix(from[1], to[1], k) + bend];
  };

  /** Letters that stand up from the desk one after another, like a pop-up book. */
  const letters = (name: string, wide: number, x: number, y: number, up: number, down: number, fall: (i: number, x: number) => number = (i) => down + i * 0.018, lean = 66) => (t: number): Thing[] => {
    const word = words[name]!;
    const scale = wide / word.width;
    return word.letters.flatMap(([left, right], i): Thing[] => {
      const start = up + i * 0.034;
      const place = x + (left - word.width / 2) * scale;
      const end = fall(i, place);
      if (t < start || t > end + 0.4) return [];
      const rise = spring(t - start, 6, 13);
      const drop = into(part(t, end, end + 0.34));
      const angle = (lean * rise * (1 - drop)) * (PI / 180);
      const tall = word.height * scale * out(part(t, start, start + 0.12)) * (1 - into(part(t, end + 0.2, end + 0.4)));
      const shape = (u: number, v: number): Vec => {
        const h = (0.86 - v) * tall;
        return [x + (mix(left - 6, right + 6, u) - word.width / 2) * scale, y + h * cos(angle), h * sin(angle) + 0.03];
      };
      return [{ corners: grid(1, 1, shape, (u, v) => { const s = mix(left - 6, right + 6, u) / word.width; return [s, v, s, v]; }), front: `word-${name}.png`, backTone: [0.75, 0.75, 0.74], cut: true }];
    });
  };
  const captions = [
    letters("tired", 11.5, -1.2, 3.2, 0.35, 3.45, (i) => 3.5 + i * 0.012),
    letters("again", 14.5, 0.4, 0.4, 1.35, 3.5, (i) => 3.52 + i * 0.012),
    letters("write", 13, 0, 5.35, 4.7, ACCORDION + 0.05),
    letters("sections", 12, 0, 5.35, ACCORDION + 1.15, BLINDS + 0.05),
    letters("create", 11, 0, 5.35, BLINDS + 0.75, CURL + 0.05),
    letters("fit", 12.5, 0, 5.35, CURL + 0.75, cutTwo + 0.15),
    letters("fits", 7.4, 0.5, 9.4, cutTwo + 0.75, FOLD + 1.0),
    letters("send", 14, 0, 9.2, FOLD + 1.25, FLY + 2, (_, x) => FLY + 0.42 + abs(x) * 0.03),
    letters("logo", 15, 0, 48, LOGO, END + 9, undefined, 62),
    letters("url", 11, 0, 45.4, LOGO + 0.55, END + 9, undefined, 58),
    letters("free", 6.4, 0, 43.9, LOGO + 1.0, END + 9, undefined, 54),
  ];

  /** A new colour for the desk, unrolled from the left. */
  const cloth = (tone: Tone, start: number, layer: number) => (t: number): Thing[] => {
    if (t < start) return [];
    const k = part(t, start, start + 1.05);
    const front = mix(-34, 40, ease(k));
    const shape = (u: number, v: number): Vec => {
      const s = -36 + u * 72;
      const y = 60 - v * 90;
      if (s <= front || k >= 1) return [s, y, layer * 0.006];
      const a = (s - front) / 0.95;
      const r = 0.95 - a * 0.008;
      return [front + r * sin(a), y, layer * 0.006 + 0.95 - r * cos(a)];
    };
    return [{ corners: k >= 1 ? grid(1, 1, shape) : grid(420, 1, shape), tone, backTone: tone.map((c) => mix(c, 1, 0.12)) as unknown as Tone, desk: k >= 1 }];
  };
  const cloths = [cloth(CLAY, ACCORDION + 0.45, 1), cloth(MIST, BLINDS + 0.15, 2), cloth(NAVY, CURL + 0.1, 3)];

  const junk = Array.from({ length: 11 }, (_, i) => ({ x: [-8.6, -3.6, 8.9, -6.4, 5.8, 1.2, 9.4, -9.6, -1.4, 7.6, 3.4][i]!, y: [-1.6, -3.4, 2.6, -4.6, -3.2, -5.4, -1.2, 4.2, -2.4, -5.6, 7.4][i]!, at: 0.05 + i * 0.13, r: 0.62 + random(i + 80) * 0.4, seed: i * 3.3 + 1 }));
  const bits = (count: number, at: number, from: Vec, power: number, seed: number, lasts = 4.5, wide = 1) => (t: number): Thing[] => {
    const age = t - at;
    if (age < 0 || age > lasts) return [];
    const by: Record<string, number[]> = { white: [], rust: [], navy: [] };
    for (let i = 0; i < count; i++) {
      const s = seed + i * 7.1;
      const way = random(s) * PI * 2;
      const push = power * (wide > 1 ? 0.8 + random(s + 1) * 0.6 : 0.4 + random(s + 1) * 0.9);
      const slow = (1 - exp(-2.2 * age)) / 2.2;
      const z = from[2] + push * 1.5 * (0.5 + random(s + 2)) * slow - 2.1 * age * age * 0.55;
      const landed = z < 0.03;
      const spin = landed ? 0 : age * (4 + random(s + 3) * 9);
      const p: Vec = [from[0] + cos(way) * push * slow * wide + sin(age * 4 + s) * 0.2, from[1] + sin(way) * push * slow, max(0.03 + i * 0.0002, z)];
      const left = 1 - into(part(age, lasts - 0.6, lasts));
      const [w, h] = [(0.1 + random(s + 4) * 0.2) * left, (0.08 + random(s + 5) * 0.1) * left];
      by[["white", "rust", "white", "navy"][i % 4]!]!.push(...grid(1, 1, (u, v) => add(spun(flat(u, v, w, h), spin, spin * 0.7, s), p)));
    }
    return [{ corners: by.white! }, { corners: by.rust!, tone: RUST, backTone: RUST }, { corners: by.navy!, tone: MIST, backTone: MIST }];
  };
  const confetti = [bits(60, 3.62, [0, 0, 0.8], 15, 5, 1.7), bits(80, cutTwo + 0.62, [1, 0, 4], 11, 900, 1.9), bits(150, LOGO + 0.15, [0, 46, 0.4], 14, 3000, 99, 1.7)];

  // The resume that lifts off the screen, in the four pieces it is cut into.
  const PW = (preview.width / 1440) * W;
  const PX = ((preview.x + preview.width / 2) / 1440 - 0.5) * W;
  const PY = (0.5 - preview.y / 900) * H;
  const blockAt = (text: string) => long.blocks.findIndex((block) => block.text.startsWith(text));
  const edge = (i: number) => (long.blocks[i - 1]!.bottom + long.blocks[i]!.top) / 2;
  const cuts = [0, edge(blockAt("Papertrail")), edge(blockAt("Gridnotes")), edge(blockAt("Skills")), long.height];
  const A4 = 297 / 210;

  /** Planes: a way through the world, how big, which resume is on it, and how it banks. */
  const along = (points: Vec[], k: number): Vec => {
    const at = clamp(k) * (points.length - 1);
    const i = min(points.length - 2, floor(at));
    const f = at - i;
    const [a, b, c, d] = [points[max(0, i - 1)]!, points[i]!, points[i + 1]!, points[min(points.length - 1, i + 2)]!];
    return [0, 1, 2].map((n) => 0.5 * (2 * b[n]! + (c[n]! - a[n]!) * f + (2 * a[n]! - 5 * b[n]! + 4 * c[n]! - d[n]!) * f * f + (3 * b[n]! - a[n]! - 3 * c[n]! + d[n]!) * f ** 3)) as Vec;
  };
  const unit = (a: Vec): Vec => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const folded = (fold: number, size: number, at: Vec, nose: Vec, up: Vec, look: Partial<Thing>): Thing => {
    const y = unit(nose);
    const x = unit(cross(y, up));
    const z = cross(x, y);
    const made: number[] = [];
    foldedPage(fold, (p) => [0, 1, 2].map((n) => at[n]! + size * (x[n]! * p[0] + y[n]! * p[1] + z[n]! * p[2])) as Vec, made);
    const corners: number[] = [];
    for (let i = 0; i < made.length; i += STRIDE) corners.push(made[i]!, made[i + 1]!, made[i + 2]!, made[i + 6]!, made[i + 7]!, made[i + 6]!, made[i + 7]!);
    return { corners, ...look };
  };
  const flyer = (points: Vec[], from: number, to: number, size: number, look: Partial<Thing>, rolls = 0, landing = true) => (t: number): Thing[] => {
    if (t < from || (!landing && t > to)) return [];
    const k = part(t, from, to);
    const way = landing ? 1 - (1 - k) ** 1.7 : k;
    const p = along(points, way);
    const ahead = along(points, min(1, way + 0.012));
    const behind = along(points, max(0, way - 0.012));
    const nose = unit([ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]]);
    const later = along(points, min(1, way + 0.06));
    const turning = clamp(((later[0] - p[0]) * nose[1] - (later[1] - p[1]) * nose[0]) * 0.35, -1, 1) * (1 - k ** 6);
    const bank = turning + rolls * PI * 2 * soft(part(k, 0.25, 0.7));
    const side = unit(cross(nose, [0, 0, 1]));
    const over = cross(side, nose);
    const up = [0, 1, 2].map((n) => over[n]! * cos(bank) + side[n]! * sin(bank)) as Vec;
    return [folded(1, size, p, nose, up, look)];
  };
  const heroStart: Vec = [PX, 1.2, 6.2];
  const heroPath: Vec[] = [heroStart, [PX, 4.5, 5.9], [0.3, 10, 5.3], [-2.4, 16.5, 5.6], [-2, 24, 8.2], [5, 31, 9], [8, 38, 5], [5.5, 44, 2.5], [9.6, 51.2, 0.7]];
  const flyers = [
    flyer([[-15, -9, 3], [-7, 0, 4.4], [-4.4, 10, 5], [-8, 20, 5], [-6, 30, 9], [-10, 40, 5], [-9.2, 49.2, 0.7]], FLY + 0.1, LOGO + 1.2, 5, { front: "microsoft.png" }, 1),
    flyer([[17, -8, 4], [8, 0, 5], [5, 10, 6.4], [9, 20, 4], [2, 30, 6], [-4, 38, 5], [-6.4, 42.4, 0.55]], FLY + 0.35, LOGO + 1.5, 4.2, { tone: RUST, backTone: RUST }, -1),
    flyer([[-4, -16, 6], [1, -4, 8], [4, 8, 9], [0, 20, 11], [6, 32, 9], [11, 40, 4], [9.9, 45.2, 0.6]], FLY + 0.5, LOGO + 1.7, 4.6, { front: "visa.png" }, 1),
    flyer([[8, -18, 3], [12, 0, 7], [13, 14, 6], [6, 26, 7], [12, 36, 7], [2, 46, 6], [-2, 54, 0.6]], FLY + 0.8, LOGO + 1.9, 4, { front: "google.png" }),
  ];

  // More of them cross the way, so the sky is never empty.
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const [a, b, c] = [random(i + 7), random(i + 31), random(i + 63)];
    const look = i % 4 === 2 ? { tone: RUST, backTone: RUST } : { front: `${["google", "visa", "microsoft"][i % 3]}.png` };
    flyers.push(flyer([[side * (14 + a * 8), 2 + i * 2, 2 + b * 4], [side * 6, 10 + i * 2.2, 3 + c * 5], [side * -1 * a * 6, 20 + i * 2.2, 3.5 + b * 6], [side * -9, 32 + i * 2, 5 + a * 6], [side * -30, 46 + i * 3, 12 + c * 8]], FLY + 0.35 + i * 0.13, FLY + 3.3 + i * 0.13, 2.8 + b * 1.6, look, i % 3 ? side : 0, false));
  }

  // The camera: where it looks, how far away, how steep, from which side, and how it leans.
  type Key = [t: number, x: number, y: number, z: number, far: number, steep: number, side: number, lean: number];
  const keys: Key[] = [
    [0, 0.5, 1.2, 0.6, 15, 26, -26, -4],
    [1.5, 0, 1.6, 0.6, 18, 44, -10, 0],
    [3.1, 0, 1.0, 0.4, 19.5, 50, 5, 1],
    [3.75, 0, 0.3, 1.2, 12, 54, 14, 5],
    [5.0, 0, 1.4, 0, 21, 57, 0, 0],
    [5.9, 0, 1.2, 0, 20, 58, 0, 0],
    [write.steps[1]!.from + 0.4, 3.2, 1.6, 0, 11.5, 64, 7, 1],
    [write.end - 1.6, 3.0, 1.7, 0, 11, 66, -6, -1],
    [write.end - 0.5, 1.2, 1.2, 0, 16, 62, -3, 0],
    [ACCORDION + 0.85, 0, 0.5, 1.6, 19, 33, 38, -5],
    [sections.start - 0.15, 0, 1.4, 0, 21, 57, 0, 0],
    [sections.steps[1]!.from - 0.2, 0, 1.2, 0, 19.5, 60, 0, 0],
    [sections.steps[2]!.from + 0.4, -3.2, -2.3, 0, 11.5, 66, -8, -1],
    [sections.steps[4]!.from + 0.5, 2.0, 1.6, 0, 13, 64, 6, 1],
    [BLINDS - 0.25, 1.6, 1.6, 0, 15, 62, 4, 0],
    [BLINDS + 0.75, 0, 0.4, 0.6, 19, 38, -30, 5],
    [create.start - 0.05, 0, 1.4, 0, 21, 57, 0, 0],
    [create.steps[1]!.from + 0.3, 0, 0.6, 0, 13, 64, 5, 0],
    [CURL - 0.1, 0, 0.3, 0, 12.5, 65, -3, 0],
    [CURL + 0.7, 0.4, 0.6, 1, 19, 44, 24, -4],
    [fit.start + 0.1, 0, 1.4, 0, 21, 57, 0, 0],
    [LIFT + 0.9, -0.6, 0.4, 1.6, 17.5, 48, -24, -2],
    [cutOne, -1.0, -1.3, 1.6, 15.5, 50, -28, -2],
    [cutTwo + 0.2, -0.6, -0.8, 1.7, 15.5, 48, -20, -1],
    [cutTwo + 1.0, 0.5, 3.0, 1.2, 20.5, 47, 8, 1],
    [EXPORT, 1.0, 2.8, 1.2, 20, 49, 6, 1],
    [FOLD + 1.1, 0.4, 1.6, 4.2, 15, 34, -34, -5],
    [FLY - 0.25, 0.4, 3.4, 3.8, 15.5, 25, -8, 0],
    [FLY + 0.75, 0, 11, 3.2, 16, 24, 5, 5],
    [FLY + 1.9, -1, 23, 5.5, 19, 22, -14, -9],
    [FLY + 2.9, 1, 37, 3.6, 21, 30, 12, 6],
    [LOGO + 0.5, 0, 46.8, 0.8, 19, 46, 3, 0],
    [LOGO + 2.2, 0, 46.9, 0.8, 22.6, 52, 0, 0],
    [END + 1, 0, 46.9, 0.8, 21.8, 53, 0, 0],
  ];
  keys.sort((a, b) => a[0] - b[0]);
  const camera = (t: number): View => {
    const i = clamp(keys.findLastIndex((key) => key[0] <= t), 0, keys.length - 2);
    const [a, b] = [keys[i]!, keys[i + 1]!];
    const span = b[0] - a[0];
    const k = part(t, a[0], b[0]);
    const slope = (n: number, at: number) => {
      const [p, q, r] = [keys[at - 1], keys[at]!, keys[at + 1]];
      if (!p || !r) return 0;
      const [l, m] = [(q[n]! - p[n]!) / (q[0] - p[0]), (r[n]! - q[n]!) / (r[0] - q[0])];
      // Never overshoots a stop.
      return l * m <= 0 ? 0 : (2 * l * m) / (l + m);
    };
    const at = (n: number) => {
      const [k2, k3] = [k * k, k ** 3];
      return (2 * k3 - 3 * k2 + 1) * a[n]! + (k3 - 2 * k2 + k) * span * slope(n, i) + (3 * k2 - 2 * k3) * b[n]! + (k3 - k2) * span * slope(n, i + 1);
    };
    const target: Vec = [at(1), at(2), at(3)];
    const [far, steep, side] = [at(4), (at(5) * PI) / 180, (at(6) * PI) / 180];
    return { target, eye: [target[0] + far * cos(steep) * sin(side), target[1] - far * cos(steep) * cos(side), target[2] + far * sin(steep)], roll: (at(7) * PI) / 180, lens: 34 };
  };

  const arrow = (x: number, y: number, z: number, press: number): Thing[] => {
    const outline: [number, number][] = [[0, 0], [0, -1], [0.24, -0.78], [0.4, -1.14], [0.56, -1.07], [0.41, -0.72], [0.72, -0.72]];
    const make = (grow: number, lift: number) => {
      const p = outline.map(([a, b]): Vec => add(spun([(a - 0.25) * grow + 0.25, (b + 0.55) * grow - 0.55, 0], -0.32 * (1 - press), 0.25 * (1 - press), 0.12), [x, y, z + lift]));
      const corners: number[] = [];
      for (const [i, j, k] of [[0, 1, 2], [0, 2, 5], [2, 3, 4], [2, 4, 5], [0, 5, 6]] as const) for (const n of [i, j, k]) corners.push(...p[n]!, 0, 0, 0, 0);
      return corners;
    };
    return [{ corners: make(1.24, 0) }, { corners: make(0.92, 0.035), tone: RUST, backTone: RUST }];
  };
  const pointing = (scene: ReturnType<typeof plan>, t: number, shown: number, base = 0): Thing[] => {
    if (shown <= 0) return [];
    const [x, y] = pointer(scene, t);
    const near = scene.steps.filter((step) => step.click).reduce((most, step) => max(most, 1 - abs(t - step.from) / 0.13), 0);
    const click = scene.steps.findLast((step) => step.click && step.from <= t);
    const things = arrow(x, y, base + 0.08 + 0.42 * (1 - ease(clamp(near))) + (1 - out(shown)) * 9, clamp(near));
    // A ring of paper opens where it was pressed.
    if (click && t - click.from < 0.5) {
      const k = part(t, click.from, click.from + 0.5);
      const [cx, cy] = onScreen(click.at);
      const [outer, inner] = [out(k) * 0.95, out(k) * 0.95 * (0.45 + 0.55 * k)];
      things.push({ corners: grid(36, 1, (u, v) => { const r = mix(inner, outer, v); return [cx + cos(u * PI * 2) * r, cy + sin(u * PI * 2) * r, base + 0.045]; }), tone: RUST, backTone: RUST });
    }
    return things;
  };

  const world = (t: number, still: number): { things: Thing[]; view: View } => {
    const things: Thing[] = [];
    // `still` is the middle of the picture: which screen is shown must not change while it blurs.
    const base = still > CURL + 1.2 ? NAVY : still > BLINDS + 1.25 ? MIST : still > ACCORDION + 1.55 ? CLAY : NAVY;
    things.push({ corners: grid(1, 1, (u, v) => [(u - 0.5) * 300, (0.5 - v) * 300 + 20, -0.01]), tone: base, desk: true });
    cloths.forEach((make) => things.push(...make(t)));
    captions.forEach((make) => things.push(...make(t)));
    confetti.forEach((make) => things.push(...make(t)));

    // Drafts nobody wants.
    if (t < 5) junk.forEach(({ x, y, at, r, seed }, i) => {
      const age = t - at;
      if (age < 0) return;
      const z = bounce(age, 9 + i * 0.4);
      const blown = out(part(t, 3.55, 4.6)) * 24;
      const d = hypot(x, y) || 1;
      const roll = out(clamp(age / 1.7)) * 5 * (i % 2 ? 1 : -1) + blown * 0.7;
      const ball = crumpled(1, 4, 5.6, r, seed);
      things.push({ corners: grid(30, 24, (u, v) => { const p = ball(u, v); return add(spun([p[0], p[1], p[2] - r], roll, roll * 0.6, seed), [x + (x / d) * blown + roll * 0.12, y + (y / d) * blown, z + r + sin(part(t, 3.55, 4.6) * PI) * 2.4]); }), front: `${["google", "microsoft", "visa"][i % 3]}.png` });
    });

    // Step 1: the biggest ball turns out to be the app.
    const screen = (scene: ReturnType<typeof plan>) => shotAt(scene, still).file;
    if (t > 1.9 && t < ACCORDION) {
      const k = 1 - soft(part(t, 3.55, 5.05));
      const drop = bounce(t - 1.9, 12);
      const turn = (1 - out(part(t, 1.9, 3.3))) * 3 + k * 0.5;
      const make = crumpled(k, W, H, 1.75, 4.2);
      const leap = sin(part(t, 3.5, 4.7) * PI) * 3;
      const n = k > 0.001;
      things.push({ corners: grid(n ? 64 : 1, n ? 40 : 1, (u, v) => { const p = make(u, v); return add(spun([p[0], p[1], p[2] - 1.75 * k], turn * k, turn * 0.4 * k, k * 0.8), [3.4 * k, -4.7 * k, drop + 1.75 * k + leap + 0.02]); }), front: screen(write) });
    }
    things.push(...pointing(write, t, part(t, write.start - 0.5, write.start) * (1 - part(t, write.end - 0.3, write.end))));

    // Step 2: folds up like an accordion, turns around, and opens as the next screen.
    if (t >= ACCORDION && t < BLINDS) {
      const k = soft(part(t, ACCORDION, ACCORDION + 0.72)) - soft(part(t, ACCORDION + 0.98, sections.start - 0.05)) + 0.05 * sin(part(t, sections.start - 0.1, sections.start + 0.35) * PI);
      const panels = 10;
      const w = W / panels;
      const a = k * 86 * (PI / 180);
      const lift = sin(part(t, ACCORDION, sections.start) * PI) * 3.6;
      const turn = soft(part(t, ACCORDION + 0.25, sections.start - 0.2)) * PI * 2;
      const second = still > ACCORDION + 0.85;
      const shape = (u: number, v: number): Vec => {
        const s = u * panels;
        const i = min(panels - 1, floor(s + 1e-6));
        const f = s - i;
        const x = (i + f - panels / 2) * w * cos(a);
        const z = (i % 2 ? 1 - f : f) * w * sin(a);
        return add(spun([x, (0.5 - v) * H, z], 0, turn * 0, turn), [0, 0, 0.02 + lift]);
      };
      things.push({ corners: k < 0.002 && lift < 0.01 ? grid(1, 1, shape) : grid(panels, 1, shape), front: second ? screen(sections) : write.steps.at(-1)!.file });
    }
    things.push(...pointing(sections, t, part(t, sections.start - 0.5, sections.start) * (1 - part(t, BLINDS - 0.3, BLINDS))));

    // Step 3: flips over in strips, like blinds. The next screen is on the back.
    if (t >= BLINDS && t < create.start) {
      const strips = 12;
      const h = H / strips;
      for (let i = 0; i < strips; i++) {
        const k = soft(part(t, BLINDS + i * 0.05, BLINDS + 0.72 + i * 0.05));
        const a = -k * PI;
        const rise = sin(k * PI) * 2.6;
        const middle = (0.5 - (i + 0.5) / strips) * H;
        const [v0, v1] = [i / strips, (i + 1) / strips];
        things.push({
          corners: grid(1, 1, (u, v) => add(spun([(u - 0.5) * W, (0.5 - v) * h, 0], a, 0, sin(k * PI) * 0.12 * (i % 2 ? 1 : -1)), [sin(k * PI) * (i % 2 ? 1.4 : -1.4), middle, 0.02 + rise]), (u, v) => [u, mix(v0, v1, v), u, mix(v1, v0, v)]),
          front: sections.steps.at(-1)!.file,
          back: create.steps[0]!.file,
        });
      }
    }
    if (t >= create.start && t < CURL) things.push({ corners: grid(1, 1, (u, v) => add(flat(u, v), [0, 0, 0.02])), front: screen(create) });
    things.push(...pointing(create, t, part(t, create.start - 0.5, create.start) * (1 - part(t, CURL - 0.2, CURL))));

    // Step 4: the page turns, and the editor lies under it.
    const gone = into(part(t, FOLD - 0.1, FOLD + 1.2));
    if (t >= CURL && gone < 1) {
      things.push({ corners: grid(gone ? 24 : 1, gone ? 16 : 1, (u, v) => { const p = flat(u, v); return add(gone ? curl(p, mix(9.6, -12, gone), 0.35, 1.1) : p, [-gone * 26, -gone * 8, 0.02 + gone * 2]); }), front: screen(fit) });
      const k = part(t, CURL, CURL + 1.15);
      if (k < 1) things.push({ corners: grid(110, 70, (u, v) => { const p = curl(flat(u, v), mix(9.5, -12, ease(k)), -0.5, 1.5); return add(p, [-into(k) * 14, into(k) * 5, 0.06 + into(k) * 3]); }), front: create.steps.at(-1)!.file });
    }
    things.push(...pointing(fit, t, part(t, fit.start - 0.4, fit.start) * (1 - part(t, EXPORT + 0.25, EXPORT + 0.55))));

    // The resume rises from the screen. Pulling a project out closes the gap.
    if (t >= LIFT && t < FOLD) {
      const up = spring(t - LIFT, 3.4, 6) * 2.7;
      const tip = 0.13 * ease(part(t, LIFT, LIFT + 0.8)) * (1 - ease(part(t, EXPORT, FOLD)));
      const away = [part(t, cutTwo + 0.05, cutTwo + 1.5), part(t, cutOne + 0.05, cutOne + 1.5)];
      const close = [spring(t - cutTwo - 0.22, 7, 12), spring(t - cutOne - 0.22, 7, 12)];
      const sizes = [cuts[2]! - cuts[1]!, cuts[3]! - cuts[2]!];
      const place = (x: number, y: number, z: number): Vec => add(spun([x, y, z], tip, tip * 0.8, 0), [PX, PY - tip * 3, 0.05 + up + tip * 9]);
      cuts.slice(0, 4).forEach((top, i) => {
        const bottom = cuts[i + 1]!;
        const gap = i === 3 ? sizes[0]! * close[0]! + sizes[1]! * close[1]! : i === 2 ? sizes[0]! * close[0]! : 0;
        const pulled = i === 1 ? away[0]! : i === 2 ? away[1]! : 0;
        if (pulled >= 1) return;
        const rows = 1;
        things.push({
          corners: grid(pulled ? 28 : 1, rows, (u, v) => {
            const x = (u - 0.5) * PW;
            const y = -(mix(top, bottom, v) - gap) * PW;
            if (!pulled) return place(x, y, 0);
            const k = into(pulled);
            const wave = sin(u * 5 - pulled * 13) * min(1, pulled * 5) * 0.32;
            return add(place(x, y, 0), [k * 19 + pulled * 1.2, k * 3 + sin(u * 3 + pulled * 5) * pulled * 0.6, out(pulled) * 2.2 + wave + 0.03]);
          }, (u, v) => { const at = mix(top, bottom, v) / long.height; return [u, at, u, at]; }),
          front: "long.png",
        });
      });
      // Where the page ends.
      const band = spring(t - LIFT - 0.5, 5, 9) - into(part(t, cutTwo + 0.75, cutTwo + 1.2)) * 3;
      if (band > 0.01 || t < cutTwo) things.push({ corners: grid(1, 1, (u, v) => place((u - 0.5) * PW * 1.3 * max(0, band), -(A4 + (v - 0.5) * 0.022) * PW, 0.05)), tone: RUST, backTone: RUST });
    }

    // Step 5: it folds into a plane and leaves.
    if (t >= FOLD) {
      const size = PW * A4;
      const start: Vec = [PX, PY - size / 2, 2.75];
      if (t < FLY) {
        const k = part(t, FOLD, FLY - 0.1);
        const lift = soft(part(t, FOLD, FOLD + 1.1));
        const wind = into(part(t, FLY - 0.6, FLY));
        const at = add(mix3(start, heroStart, lift), [0, -wind * 1.6 + sin(k * PI * 2) * 0.1, sin(k * PI) * 0.5]);
        const turn = soft(part(t, FOLD + 0.2, FLY - 0.35)) * PI * 2;
        const tilt = sin(part(t, FOLD, FLY) * PI) * 0.5;
        things.push(folded(soft(part(t, FOLD + 0.25, FLY - 0.35)), mix(size, 6, lift), at, [0, cos(tilt * 0.6), sin(tilt * 0.6)], [sin(turn), 0, cos(turn)], { front: "short.png" }));
      } else things.push(...flyer([add(heroStart, [0, -1.6, 0]), ...heroPath.slice(1)], FLY, LOGO + 0.9, 6, { front: "short.png" })(t));
      flyers.forEach((make) => things.push(...make(t)));
    }
    return { things: things.filter((thing) => thing.corners.length), view: camera(t) };
  };

  const where = (name: string) => (/^(google|microsoft|visa)\.png$/.test(name) ? `/prints/${name}` : `${folder}/${name}`);
  return {
    length: END,
    /** What the sound needs to know. */
    cues: {
      drops: [...junk.map(({ at }) => at + 0.75), 1.9 + 0.84],
      clicks: [write, sections, create, fit].flatMap(({ steps }) => steps.filter((step) => step.click).map((step) => step.from)),
      keys: [write, sections, create].flatMap(({ steps }) => steps.filter((step) => !step.click && step.wait <= 0.31 && step.wait >= 0.05).map((step) => step.from)),
      pops: [0.35, 1.35, 4.7, ACCORDION + 1.15, BLINDS + 0.75, CURL + 0.75, cutTwo + 0.75, FOLD + 1.25, LOGO, LOGO + 0.55, LOGO + 1],
      crumple: [3.55], accordion: [ACCORDION, ACCORDION + 1], blinds: [BLINDS], curl: [CURL], pull: [cutOne, cutTwo], folds: [FOLD + 0.3, FOLD + 1.0, FOLD + 1.6], fly: [FLY - 0.2], logo: LOGO, fits: cutTwo + 0.6, end: END,
    },
    async frame(t: number, rate: number, blur: number) {
      const parts = Array.from({ length: blur }, (_, i) => world(t + ((i + 0.5) / blur - 0.5) * (0.55 / rate), t));
      await paint.need(parts.flatMap(({ things }) => things.flatMap(({ front, back }) => [front, back].filter((name) => name !== undefined))), where);
      paint.draw(parts);
    },
  };
}
