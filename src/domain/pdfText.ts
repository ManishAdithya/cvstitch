import { writeLinks, markLink } from "./importLinks";
import { BULLET, headingOf, entryMarks } from "./importText";

/** A piece of text on a PDF page. y grows upwards, as it does in the file. */
export interface PdfPiece {
  text: string;
  x: number;
  y: number;
  width: number;
  size: number;
}
export interface PdfLink {
  url: string;
  left: number;
  right: number;
  bottom: number;
  top: number;
}
export interface PdfDot {
  left: number;
  right: number;
  /** The height of its centre. */
  y: number;
}
export interface PdfPage {
  pieces: PdfPiece[];
  links: PdfLink[];
  /** Small round or square shapes. Browsers draw list marks this way instead of writing them. */
  dots?: PdfDot[];
}

/** Text on one line without a wide gap inside it. */
interface Segment {
  text: string;
  left: number;
  right: number;
}
interface Row {
  segments: Segment[];
  y: number;
  size: number;
}

/** Icon fonts use private characters, and older LaTeX files control characters. The four kept here are Word's bullet marks. */
const ICONS = /(?![\uf0b7\uf0a7\uf0d8\uf0fc])[\ue000-\uf8ff\u0080-\u009f]/g;

/** A drawn list mark becomes a written one when there is text right after it. */
function toMark(dot: PdfDot, pieces: PdfPiece[]): PdfPiece[] {
  const beside = pieces.filter((piece) => Math.abs(piece.y + piece.size * 0.33 - dot.y) < piece.size * 0.35 && piece.x >= dot.right - 0.5).sort((a, b) => a.x - b.x)[0];
  const width = dot.right - dot.left;
  if (!beside || beside.x - dot.right > beside.size * 2.5 || width > beside.size * 0.7 || width < beside.size * 0.12) return [];
  return [{ text: "•", x: dot.left, y: beside.y, width, size: beside.size }];
}

function toRows({ pieces, links, dots = [] }: PdfPage): Row[] {
  const written = pieces.map((piece) => ({ ...piece, text: piece.text.replace(ICONS, "") })).filter((piece) => piece.text.trim() && piece.size > 0);
  const all = [...written, ...dots.flatMap((dot) => toMark(dot, written))];
  const covers = (link: PdfLink, piece: PdfPiece, from = piece.x, to = piece.x + piece.width) => {
    const middle = piece.y + piece.size * 0.3;
    return middle > link.bottom && middle < link.top && (from + to) / 2 > link.left && (from + to) / 2 < link.right;
  };
  const used = new Set<PdfLink>();
  const lines: { y: number; size: number; pieces: PdfPiece[] }[] = [];
  for (const piece of [...all].sort((a, b) => b.y - a.y)) {
    const line = lines.findLast((other) => Math.abs(other.y - piece.y) < 0.4 * Math.max(other.size, piece.size));
    if (!line) lines.push({ y: piece.y, size: piece.size, pieces: [piece] });
    else {
      line.pieces.push(piece);
      if (piece.size > line.size) Object.assign(line, { size: piece.size, y: piece.y });
    }
  }
  const rows = lines.map(({ y, size, pieces: found }): Row => {
    const segments: Segment[] = [];
    let open: PdfLink | undefined;
    let end = -Infinity;
    const close = (segment?: Segment) => {
      if (open && segment) segment.text += `\u0002${open.url}\u0003`;
      open = undefined;
    };
    for (const piece of found.sort((a, b) => a.x - b.x)) {
      const near = links.filter((link) => link.left < piece.x + piece.width && link.right > piece.x && link.bottom < piece.y + piece.size && link.top > piece.y);
      const gap = piece.x - end;
      let segment = segments.at(-1);
      // A bullet mark can stand far from its text, but they belong together.
      const mark = segment && !segment.text.replace(BULLET, "").trim();
      if (!segment || (gap > 1.8 * piece.size && !mark)) {
        close(segment);
        segments.push((segment = { text: "", left: piece.x, right: piece.x }));
      } else if ((gap > 0.15 * piece.size || mark) && !/\s$/.test(segment.text) && !/^\s/.test(piece.text)) segment.text += " ";
      const step = piece.width / piece.text.length;
      // Words are kept whole, because a letter's position is only an estimate.
      for (const { 0: word, index } of piece.text.matchAll(/\s+|\S+/g)) {
        const from = piece.x + step * index;
        const link = word.trim() ? near.find((other) => covers(other, piece, near.length === 1 && piece.text.trim().split(/\s+/).length === 1 ? piece.x : from, from + step * word.length)) : open;
        if (link !== open) {
          close(segment);
          if (link) segment.text += "\u0001";
          open = link;
          if (link) used.add(link);
        }
        segment.text += word;
      }
      end = piece.x + piece.width;
      segment.right = Math.max(segment.right, end);
    }
    close(segments.at(-1));
    return { segments: segments.map((segment) => ({ ...segment, text: segment.text.trim() })), y, size };
  });
  // An icon or picture can be a link without any text.
  for (const link of links) {
    if (used.has(link) || !link.url) continue;
    used.add(link);
    const row = rows.find((other) => other.y + other.size * 0.3 > link.bottom && other.y + other.size * 0.3 < link.top);
    const segment = { text: markLink("", link.url), left: link.left, right: link.right };
    // The same address often covers both the icon and the text beside it.
    if (row?.segments.some((other) => other.text.includes(link.url))) continue;
    if (row) row.segments = [...row.segments, segment].sort((a, b) => a.left - b.left);
    else rows.push({ segments: [segment], y: link.bottom, size: link.top - link.bottom });
  }
  return rows.sort((a, b) => b.y - a.y);
}

const bare = (text: string) => writeLinks(text, true);
const isHeading = (segment: Segment) => !!headingOf(bare(segment.text));

/** Runs of rows that a vertical line at x does not cut through. */
function bands(rows: Row[], x: number): { split: boolean; rows: Row[] }[] {
  const found: { split: boolean; rows: Row[] }[] = [];
  for (const row of rows) {
    const split = !row.segments.some((segment) => segment.left < x - 1 && segment.right > x + 1);
    const last = found.at(-1);
    if (last?.split === split) last.rows.push(row);
    else found.push({ split, rows: [row] });
  }
  return found;
}
const sideOf = (rows: Row[], x: number, right: boolean) =>
  rows.map((row) => ({ ...row, segments: row.segments.filter((segment) => segment.left >= x - 1 === right) })).filter((row) => row.segments.length);
const hasHeading = (rows: Row[]) => rows.some((row) => row.segments.some(isHeading));

/** Two columns only when each side has a section heading. Dates on the right never do. */
function findGutter(rows: Row[]): number | undefined {
  let best: number | undefined;
  let most = 0;
  for (const start of new Set(rows.flatMap((row) => row.segments.filter(isHeading).map((segment) => Math.round(segment.left))))) {
    const x = start - 2;
    const size = bands(rows, x)
      .filter((band) => band.split && hasHeading(sideOf(band.rows, x, false)) && hasHeading(sideOf(band.rows, x, true)))
      .reduce((sum, band) => sum + band.rows.length, 0);
    if (size > most) [best, most] = [x, size];
  }
  return best;
}

/** Joins lines that only broke because the column was full, and marks where one entry ends. */
function writeRows(rows: Row[], before: string[]): string[] {
  const out: { text: string; bullet: boolean }[] = [];
  let top = !before.some((line) => headingOf(line));
  const edge = Math.max(0, ...rows.flatMap((row) => row.segments.map((segment) => segment.right)));
  let last: { row: Row; left: number; markAt?: number } | undefined;
  for (const row of rows) {
    const [first] = row.segments;
    if (!first) continue;
    const text = row.segments.map((segment) => segment.text).join("\t");
    const words = bare(text);
    const marked = BULLET.test(words);
    const line = out.at(-1);
    let joins = false;
    if (last && line && !marked && row.segments.length === 1 && !headingOf(words)) {
      const gap = last.row.y - row.y;
      const close = gap > 0 && gap < 2.1 * row.size && Math.abs(last.row.size - row.size) < 0.1 * row.size;
      const hanging = last.markAt !== undefined && first.left > last.markAt + 0.4 * row.size;
      const nextWord = ((first.right - first.left) / Math.max(1, words.length)) * (words.split(/\s/)[0]?.length ?? 0);
      const wasFull = last.row.segments.length === 1 && last.row.segments[0]!.right + nextWord > edge - row.size && Math.abs(first.left - last.left) < row.size * 0.5;
      const unfinished = /,$/.test(bare(line.text)) && !headingOf(bare(line.text)) && Math.abs(first.left - last.left) < row.size * 0.5;
      joins = close && (hanging || wasFull || unfinished);
    }
    if (joins && line && last) {
      line.text += /\p{L}-$/u.test(bare(line.text)) ? text : ` ${text}`;
      last = { ...last, row };
      continue;
    }
    if (line?.bullet && !marked) out.push({ text: "", bullet: false });
    out.push({ text, bullet: marked });
    last = { row, left: first.left, markAt: marked ? first.left : undefined };
  }
  const lines = out.map(({ text }) => bare(text));
  // A bullet mark can also stand before the name of a job, a project or a certificate, whose links matter.
  const names = entryMarks(lines, before);
  return out.map(({ text, bullet }, i) => {
    if (headingOf(lines[i]!)) top = false;
    return writeLinks(text, bullet && !top && !names[i], top).trimEnd();
  });
}

/** Rebuilds reading order and lines from the positions in a PDF. */
export function pdfToText(pages: PdfPage[]): string {
  const out: string[] = [];
  let left: string[] = [];
  let right: string[] = [];
  let gutter: number | undefined;
  const flush = () => {
    const at = (lines: string[]) => {
      const index = lines.findIndex((line) => headingOf(line));
      return index < 0 ? lines.length : index;
    };
    // A name can stand above the main column while the contact details fill the other one.
    out.push(...left.slice(0, at(left)), ...right.slice(0, at(right)), ...left.slice(at(left)), ...right.slice(at(right)));
    left = [];
    right = [];
  };
  for (const page of pages) {
    const rows = toRows(page);
    const found = findGutter(rows);
    const x = found ?? gutter;
    if (x === undefined) {
      out.push(...writeRows(rows, out));
      continue;
    }
    for (const band of bands(rows, x)) {
      const sides = [sideOf(band.rows, x, false), sideOf(band.rows, x, true)] as const;
      const both = hasHeading(sides[0]) && hasHeading(sides[1]);
      // On a later page one column may run on without a heading of its own.
      const runsOn = left.length > 0 && band.split;
      if (band.split && (both || runsOn)) {
        left.push(...writeRows(sides[0], left));
        right.push(...writeRows(sides[1], right));
      } else {
        flush();
        out.push(...writeRows(band.rows, out));
      }
    }
    gutter = x;
  }
  flush();
  return out.join("\n").trim();
}
