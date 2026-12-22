export interface Overflow {
  /** Rendered lines that fall after page one. */
  lines: number;
  /** Where page one ends, in unscaled CSS pixels from the top of the sheet. */
  cutAt: number;
  height: number;
  /** Unused space on page one, in millimetres. */
  spare: number;
}

/** Counts rendered lines from the real layout, so wrapping and fonts are always right. */
function countLines(element: Element, scale: number): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  let lines = 0;
  let bottom = -Infinity;
  for (const rect of Array.from(range.getClientRects()).sort((a, b) => a.top - b.top)) {
    // Pieces of one line (bold text, links, a date on the right) overlap vertically.
    if (rect.height && rect.top >= bottom - 3 * scale) lines += 1;
    bottom = Math.max(bottom, rect.bottom);
  }
  return lines;
}

/** Finds the first block that does not fit on page one, following the same rules as the print styles. */
export function measureOverflow(sheet: HTMLElement): Overflow | null {
  const box = sheet.getBoundingClientRect();
  if (!box.width || !sheet.offsetWidth) return null;
  const scale = box.width / sheet.offsetWidth;
  const style = getComputedStyle(sheet);
  const limit = parseFloat(style.minHeight) - parseFloat(style.paddingBottom);
  const blocks = Array.from(sheet.querySelectorAll<HTMLElement>("[data-block]"));
  const top = (element: Element) => (element.getBoundingClientRect().top - box.top) / scale;
  const bottom = (element: Element) => (element.getBoundingClientRect().bottom - box.top) / scale;

  const last = blocks.at(-1);
  const spare = Math.max(0, Math.floor(((limit - (last ? bottom(last) : 0)) * 25.4) / 96));
  const result: Overflow = { lines: 0, cutAt: 0, height: sheet.offsetHeight, spare };
  let first = blocks.findIndex((block) => bottom(block) > limit + 0.5);
  if (first < 0) return result;
  while (first > 0 && blocks[first - 1]?.hasAttribute("data-keep")) first -= 1;
  const start = blocks[first];
  if (!start) return result;
  result.lines = blocks.slice(first).reduce((sum, block) => sum + countLines(block, scale), 0);
  result.cutAt = Math.max(0, top(start) - 4);
  return result;
}

export const linesText = (lines: number) => `${lines} ${lines === 1 ? "line" : "lines"} over`;
