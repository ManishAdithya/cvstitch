import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { pdfToText } from "@/domain/pdfText";
import type { PdfDot, PdfPage } from "@/domain/pdfText";
import { FileProblem } from "./readFile";

const MAX_PAGES = 12;

/** Reads text positions and links with Mozilla's PDF.js, in a worker so the page stays responsive. */
export async function readPdf(data: ArrayBuffer): Promise<string> {
  const port = new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
  const failed = new Promise<never>((_, reject) => {
    port.addEventListener("error", () => reject(new FileProblem("The PDF reader could not be loaded. Check your internet connection and try again.")));
  });
  const worker = pdfjs.PDFWorker.create({ port });
  const task = pdfjs.getDocument({ data: new Uint8Array(data), worker, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  try {
    return await Promise.race([readPages(task), failed]);
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") throw new FileProblem("This PDF is locked with a password. Save a copy without one, then choose that.");
    if (name === "InvalidPDFException") throw new FileProblem("This PDF looks damaged and could not be opened. Try saving it again, or paste the text below.");
    throw error;
  } finally {
    await task.destroy().catch(() => undefined);
    port.terminate();
  }
}

async function readPages(task: pdfjs.PDFDocumentLoadingTask): Promise<string> {
  const pdf = await task.promise;
  if (pdf.numPages > MAX_PAGES) throw new FileProblem(`This PDF has ${pdf.numPages} pages, which is too long for a resume. Choose another one, or paste the text below.`);
  const pages: PdfPage[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const [content, notes, dots] = await Promise.all([page.getTextContent(), page.getAnnotations(), findDots(page).catch(() => [])]);
    pages.push({
      dots,
      pieces: content.items.flatMap((item) => {
        if (!("str" in item) || !item.str) return [];
        const [a = 0, b = 0, , , x = 0, y = 0] = item.transform as number[];
        // Sideways text is decoration, such as a name along the edge.
        if (Math.abs(b) > Math.abs(a)) return [];
        return [{ text: item.str, x, y, width: item.width, size: item.height || Math.abs(a) }];
      }),
      links: (notes as { subtype?: string; url?: string; unsafeUrl?: string; rect: number[] }[]).flatMap((note) => {
        const url = note.url ?? note.unsafeUrl;
        if (note.subtype !== "Link" || !url) return [];
        const [left = 0, bottom = 0, right = 0, top = 0] = note.rect;
        return [{ url, left, bottom, right, top }];
      }),
    });
  }
  const text = pdfToText(pages);
  if (text.replace(/\s/g, "").length < 30) throw new FileProblem("This PDF is a picture of a resume, so there is no text to read. Choose a PDF saved from Word, Google Docs or LaTeX, or type the text below.");
  return text;
}

type Matrix = [number, number, number, number, number, number];
const multiply = ([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix => [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];

/** Follows the page's drawing commands and keeps the shapes that are small enough to be a list mark. */
async function findDots(page: pdfjs.PDFPageProxy): Promise<PdfDot[]> {
  const { OPS } = pdfjs;
  const { fnArray, argsArray } = await page.getOperatorList();
  const dots: PdfDot[] = [];
  const stack: Matrix[] = [];
  let at: Matrix = [1, 0, 0, 1, 0, 0];
  fnArray.forEach((op, i) => {
    const args = argsArray[i] as unknown[] | null;
    if (op === OPS.save) stack.push(at);
    else if (op === OPS.restore || op === OPS.paintFormXObjectEnd) at = stack.pop() ?? at;
    else if (op === OPS.transform) at = multiply(at, args as unknown as Matrix);
    else if (op === OPS.paintFormXObjectBegin) {
      stack.push(at);
      if (args?.[0]) at = multiply(at, args[0] as Matrix);
    } else if (op === OPS.constructPath && args?.[2]) {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = Array.from(args[2] as ArrayLike<number>);
      const [a, b, c, d, e, f] = at;
      const xs = [a * x1 + c * y1 + e, a * x2 + c * y2 + e];
      const ys = [b * x1 + d * y1 + f, b * x2 + d * y2 + f];
      const [left, right] = [Math.min(...xs), Math.max(...xs)];
      const height = Math.abs(ys[0]! - ys[1]!);
      const width = right - left;
      if (width > 1 && width < 9 && height > width * 0.7 && height < width * 1.4) dots.push({ left, right, y: (ys[0]! + ys[1]!) / 2 });
    }
  });
  return dots;
}
