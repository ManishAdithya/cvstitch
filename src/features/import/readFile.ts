import { latexToText } from "@/domain/fromLatex";

/** A problem the person can do something about. The message is shown as it is. */
export class FileProblem extends Error {}

export interface FileText {
  text: string;
  note?: string;
}

const MB = 1024 * 1024;

function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Older LaTeX files were often saved in the Western European encoding.
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Turns a chosen file into plain text for `parseResume`. Nothing leaves the browser. */
export async function readResumeFile(file: File): Promise<FileText> {
  const start = new TextDecoder("latin1").decode(await file.slice(0, 1024).arrayBuffer());
  // The contents decide, because a file can carry the wrong ending.
  const isPdf = start.includes("%PDF-");
  if (!isPdf && !/\.tex$/i.test(file.name)) {
    throw new FileProblem(/\.docx?$/i.test(file.name) ? "Word files can't be read here. In Word, use File, Save as, PDF, then choose that file. Or paste the text below." : "Choose a PDF or a .tex file. For anything else, paste the text below.");
  }
  if (file.size > (isPdf ? 15 : 1) * MB) throw new FileProblem("This file is too big for a resume. Choose another one, or paste the text below.");
  if (isPdf) {
    // Only loaded when someone picks a PDF, so nobody else downloads the reader.
    const { readPdf } = await import("./readPdf").catch(() => {
      throw new FileProblem("The PDF reader could not be loaded. Check your internet connection and try again.");
    });
    return { text: await readPdf(await file.arrayBuffer()) };
  }
  const { text, missing } = latexToText(decode(await file.arrayBuffer()));
  const files = missing.map((name) => (/\.\w+$/.test(name) ? name : `${name}.tex`)).join(", ");
  if (!text) throw new FileProblem(missing.length ? `This file only pulls in other files (${files}). Choose the one that holds the text, or paste the text below.` : "No text was found in this file. Try pasting the text below.");
  return { text, note: missing.length ? `This file also pulls in other files, and their text is not included here: ${files}. You can import those afterwards, or paste them in.` : undefined };
}
