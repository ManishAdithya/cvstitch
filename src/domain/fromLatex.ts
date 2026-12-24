import { markLink, writeLinks } from "./importLinks";
import { headingOf } from "./importText";

/**
 * Reads the words out of a LaTeX resume. It is not a full LaTeX engine: it follows the file's own
 * \newcommand definitions, knows the commands resumes commonly use, and keeps the text inside any other.
 */
interface Macro {
  count: number;
  optional?: string;
  body: string;
}
interface Environment extends Macro {
  end: string;
}

/** Commands whose arguments are measurements or settings, and how many they take. */
const DROP: Record<string, number> = {
  vspace: 1, hspace: 1, setlength: 2, addtolength: 2, color: 1, textcolor: 1, colorbox: 1, fontsize: 2, selectfont: 0, includegraphics: 1, raisebox: 1, scalebox: 1, resizebox: 2, parbox: 1,
  definecolor: 3, colorlet: 2, pagestyle: 1, thispagestyle: 1, pagenumbering: 1, usepackage: 1, documentclass: 1, hypersetup: 1, urlstyle: 1, geometry: 1, titleformat: 5, titlespacing: 4,
  setlist: 1, label: 1, ref: 1, cite: 1, bibliography: 1, bibliographystyle: 1, fancyhf: 1, fancyhead: 1, fancyfoot: 1, addvspace: 1, linespread: 1, setcounter: 2,
  fontfamily: 1, fontseries: 1, fontshape: 1, setmainfont: 1, setsansfont: 1, moderncvstyle: 1, moderncvcolor: 1, moderncvtheme: 1, photo: 1, hyphenpenalty: 0, columnratio: 1, faIcon: 1, faicon: 1,
  multicolumn: 2, multirow: 2, cline: 1, extracolsep: 1, let: 0, phantom: 1, hphantom: 1, vphantom: 1, pdfbookmark: 2, makebox: 0, tikz: 1, pdfgentounicode: 0, hypertarget: 1, hyperlink: 1,
};
/** Environments whose settings come before their text. */
const ENV_ARGS: Record<string, number> = { tabular: 1, "tabular*": 2, tabularx: 2, tabulary: 2, longtable: 1, array: 1, minipage: 1, multicols: 1, "multicols*": 1, adjustwidth: 2, spacing: 1, paracol: 1, list: 2, textblock: 1 };
const LISTS = /^(?:itemize|enumerate|description|compactitem|compactenum|cvitems|highlights)\*?$/;
const SYMBOLS: Record<string, string> = {
  "%": "%", "&": "&", $: "$", "#": "#", _: "_", "{": "{", "}": "}", " ": " ", "/": "", ",": " ", ";": " ", ":": " ", "!": "", "-": "", "@": "", "\n": " ", "|": "|", "(": "", ")": "", "[": "", "]": "",
  textbackslash: "\\", textasciitilde: "~", textasciicircum: "^", textless: "<", textgreater: ">", textbar: "|", textquotedbl: '"', textquotesingle: "'", textendash: "–", textemdash: "—", ldots: "…", dots: "…", textellipsis: "…",
  textbullet: "•", bullet: "•", cdot: "·", textperiodcentered: "·", rightarrow: "→", to: "→", Rightarrow: "→", times: "×", geq: "≥", ge: "≥", leq: "≤", le: "≤", approx: "≈", sim: "~", pm: "±", texteuro: "€", euro: "€", pounds: "£", textsterling: "£",
  textrupee: "₹", rupee: "₹", degree: "°", textdegree: "°", textregistered: "®", texttrademark: "™", copyright: "©", vert: "|", mid: "|", diamond: "|", ss: "ß", ae: "æ", AE: "Æ", oe: "œ", OE: "Œ", o: "ø", O: "Ø", aa: "å", AA: "Å", l: "ł", L: "Ł", i: "ı",
  LaTeX: "LaTeX", TeX: "TeX", quad: "   ", qquad: "   ", enspace: " ", thinspace: " ", space: " ", hfill: "\t", hfil: "\t", dotfill: "\t", tab: "\t",
};
const BREAKS = new Set(["par", "newline", "linebreak", "hrule", "hline", "hrulefill", "toprule", "midrule", "bottomrule", "titlerule", "bigskip", "medskip", "smallskip", "newpage", "pagebreak", "clearpage", "tabularnewline", "switchcolumn", "columnbreak"]);
const ACCENTS: Record<string, string> = { "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308", "~": "\u0303", "=": "\u0304", ".": "\u0307", c: "\u0327", v: "\u030c", u: "\u0306", H: "\u030b", k: "\u0328", r: "\u030a", d: "\u0323" };
/** What each handle's site is called in resume classes such as moderncv, Awesome-CV and AltaCV. */
const SITES: Record<string, string> = { linkedin: "https://linkedin.com/in/", github: "https://github.com/", gitlab: "https://gitlab.com/", twitter: "https://twitter.com/", x: "https://x.com/", stackoverflow: "https://stackoverflow.com/users/", medium: "https://medium.com/@", kaggle: "https://kaggle.com/" };

const MAX_STEPS = 400_000;
const MAX_OUTPUT = 400_000;
const ITEM = "\n\u0004";

/** Removes comments. An escaped percent sign is text. */
const uncomment = (source: string) => source.replace(/(^|[^\\])((?:\\\\)*)%[^\n]*(?:\n(?![ \t]*\n)[ \t]*)?/g, "$1$2");

export interface LatexText {
  text: string;
  /** Other files this one reads, which a browser cannot open by itself. */
  missing: string[];
}

export function latexToText(raw: string): LatexText {
  const source = uncomment(raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0007]/g, "").replace(/\\begin\{comment\}[\s\S]*?\\end\{comment\}/g, ""));
  const macros = new Map<string, Macro>();
  const environments = new Map<string, Environment>();
  const missing: string[] = [];
  const lists: { marks: boolean; used: boolean }[] = [];
  let out = "";
  let steps = 0;

  const blank = (src: string, at: number) => {
    while (at < src.length && /\s/.test(src[at]!)) at++;
    return at;
  };
  /** Reads {…} or […] at a position, keeping nested braces together. */
  const group = (src: string, at: number, open = "{", close = "}"): { body: string; end: number } | undefined => {
    const start = blank(src, at);
    if (src[start] !== open) return undefined;
    let depth = 0;
    for (let i = start; i < src.length; i++) {
      steps += 0.02;
      const char = src[i];
      if (char === "\\") i++;
      else if (open === "[" && char === close && depth === 1) return { body: src.slice(start + 1, i), end: i + 1 };
      else if (char === "{" || (i === start && char === open)) depth++;
      else if (char === "}") {
        depth--;
        if (open === "{" && depth === 0) return { body: src.slice(start + 1, i), end: i + 1 };
        if (depth < 0) return undefined;
      }
    }
    return undefined;
  };
  /** One argument: a group, a command or a single character. */
  const argument = (src: string, at: number): { body: string; end: number } => {
    const found = group(src, at);
    if (found) return found;
    const start = blank(src, at);
    const command = /^\\(?:[a-zA-Z@]+|[\s\S])/.exec(src.slice(start, start + 60))?.[0];
    if (src[start] === undefined || src[start] === "}") return { body: "", end: start };
    return { body: command ?? src[start]!, end: start + (command?.length ?? 1) };
  };
  const options = (src: string, at: number) => {
    let last = "";
    for (let found = group(src, at, "[", "]"); found; found = group(src, at, "[", "]")) [at, last] = [found.end, last || found.body];
    return { end: at, last };
  };
  const take = (src: string, at: number, count: number) => {
    const args: string[] = [];
    for (let i = 0; i < count; i++) {
      const next = argument(src, options(src, at).end);
      args.push(next.body);
      at = next.end;
    }
    return { args, end: at };
  };
  // In \small#1 the command ends at the #, so a space keeps it apart from what is filled in.
  const fill = (body: string, args: string[]) => body.replace(/(\\[a-zA-Z@]+)(?=#[1-9])/g, "$1 ").replace(/#([1-9])/g, (_, n: string) => args[Number(n) - 1] ?? "");
  const macroArgs = (macro: Macro, src: string, at: number) => {
    const args: string[] = [];
    let need = macro.count;
    if (macro.optional !== undefined && need > 0) {
      const given = group(src, at, "[", "]");
      args.push(given?.body ?? macro.optional);
      if (given) at = given.end;
      need--;
    }
    for (; need > 0; need--) {
      const next = argument(src, at);
      args.push(next.body);
      at = next.end;
    }
    return { args, end: at };
  };

  /** Reads \newcommand, \def and similar. Returns where the definition ends. */
  const define = (name: string, src: string, at: number): number => {
    if (src[at] === "*") at++;
    if (name === "def") {
      const head = /^\s*\\([a-zA-Z@]+)((?:#\d)*)\s*/.exec(src.slice(at, at + 200));
      if (!head) return at;
      const body = argument(src, at + head[0].length);
      if (!KEEP.has(head[1]!)) macros.set(head[1]!, { count: head[2]!.length / 2, body: body.body });
      return body.end;
    }
    const target = argument(src, at);
    const key = target.body.trim().replace(/^\\/, "");
    at = target.end;
    if (/DocumentCommand$/.test(name)) {
      const spec = argument(src, at);
      const body = argument(src, spec.end);
      if (/^[m\s]*$/.test(spec.body) && !KEEP.has(key)) macros.set(key, { count: spec.body.replace(/\s/g, "").length, body: body.body });
      return body.end;
    }
    const count = group(src, at, "[", "]");
    const optional = count && group(src, count.end, "[", "]");
    const body = argument(src, optional?.end ?? count?.end ?? at);
    const macro = { count: Number(count?.body) || 0, optional: optional?.body, body: body.body };
    if (!/environment$/.test(name)) {
      if (!KEEP.has(key)) macros.set(key, macro);
      return body.end;
    }
    const end = argument(src, body.end);
    if (!LISTS.test(key)) environments.set(key, { ...macro, end: end.body });
    return end.end;
  };

  const write = (text: string) => {
    out += text;
  };
  const inner = (src: string, depth: number) => {
    const before = out;
    out = "";
    run(src, depth + 1);
    const text = out;
    out = before;
    return text;
  };
  const plain = (src: string, depth: number) => inner(src, depth).replace(/\s+/g, " ").trim();
  const address = (url: string) => url.replace(/\\([%#&_~{}])/g, "$1").replace(/\\textasciitilde\s*(?:\{\})?/g, "~").replace(/[\s\u0001-\u0003]/g, "");
  /** The current item turns out to hold a heading, not a bullet. */
  const unmark = (anywhere: boolean) => {
    const at = Math.max(out.lastIndexOf("\u0004"), out.lastIndexOf("\u0005"));
    if (at >= 0 && out[at] === "\u0004" && (anywhere || !out.slice(at + 1).replace("\u0007", "").trim())) out = `${out.slice(0, at)}\u0005${out.slice(at + 1)}`;
  };
  const line = (pieces: string[], depth: number, between = "\t") => {
    write("\n");
    let any = false;
    for (const piece of pieces) {
      const text = inner(piece, depth).trim();
      if (!text) continue;
      write(`${any ? between : ""}${text}`);
      any = true;
    }
    write("\n");
  };

  /** Commands from resume classes, whose definitions are not in the file. */
  const classCommand = (name: string, src: string, at: number, depth: number): number | undefined => {
    const known = CLASS_ARGS[name];
    if (known === undefined || group(src, options(src, at).end) === undefined) return undefined;
    const { last } = options(src, at);
    const { args, end } = take(src, at, known);
    const [a = "", b = "", c = "", d = "", e = "", f = ""] = args;
    if (name === "cventry") {
      // moderncv: date, title, organisation, place, grade, text. Awesome-CV: title, organisation, place, date, text.
      const sixth = group(src, end);
      if (sixth) {
        line([b, c, d, a], depth);
        line([e], depth);
        write("\n");
        write(ITEM);
        run(sixth.body, depth + 1);
        write("\n\n");
        return sixth.end;
      }
      line([a, b, c, d], depth);
      run(e, depth + 1);
      write("\n\n");
    } else if (name === "cvevent") line([a, b, c, d], depth);
    else if (name === "cvhonor") line([a, b, c, d], depth);
    else if (name === "cvitem" || name === "cvline" || name === "cvskill" || name === "cvlanguage") line([a, b], depth, ": ");
    else if (name === "cvdoubleitem") {
      line([a, b], depth, ": ");
      line([c, d], depth, ": ");
    } else if (name === "cvlistitem") {
      write(ITEM);
      run(a, depth + 1);
      write("\n");
    } else if (name === "cvtag") {
      run(a, depth + 1);
      write(", ");
    } else if (name === "name") {
      const second = group(src, end);
      line(second ? [a, second.body] : [a], depth, " ");
      return second?.end ?? end;
    } else if (name === "address") {
      const more = group(src, end);
      const third = more && group(src, more.end);
      line([a, more?.body ?? "", third?.body ?? ""], depth, ", ");
      return third?.end ?? more?.end ?? end;
    } else if (name === "social" || SITES[name]) {
      const site = SITES[name === "social" ? last.trim().toLowerCase() : name];
      const handle = address(plain(a, depth));
      write(`\n${handle && site && !handle.includes("/") ? site + handle : handle}\n`);
    } else line([a, b, c, d, e, f], depth);
    return end;
  };

  function run(src: string, depth: number): void {
    if (depth > 60) return;
    for (let i = 0; i < src.length; ) {
      if (++steps > MAX_STEPS || out.length > MAX_OUTPUT) return;
      const char = src[i]!;
      if (char !== "\\") {
        if (char === "{" || char === "}" || char === "$") i++;
        else if (char === "&" || char === "~") {
          write(char === "&" ? "\t" : " ");
          i++;
        }
        else if (char === "^" || char === "_") i++;
        else if (char === "\n") {
          const gap = /^\s*/.exec(src.slice(i, i + 500))![0];
          write(gap.split("\n").length > 2 ? "\n" : " ");
          i += gap.length;
        } else {
          const text = /^[^\\{}$&~^_\n]+/.exec(src.slice(i, i + 4000))![0];
          write(text.replace(/---/g, "—").replace(/--/g, "–").replace(/``|''/g, '"').replace(/`/g, "'"));
          i += text.length;
        }
        continue;
      }
      const name = /^(?:[a-zA-Z@]+|[\s\S])/.exec(src.slice(i + 1, i + 80))?.[0];
      if (!name) return;
      let at = i + 1 + name.length;
      // Spaces after a command belong to the command.
      if (/^[a-zA-Z@]/.test(name)) while (src[at] === " " || src[at] === "\t") at++;
      i = at;

      const macro = macros.get(name);
      if (macro) {
        const { args, end } = macroArgs(macro, src, at);
        run(fill(macro.body, args), depth + 1);
        i = end;
      } else if (/^(?:(?:new|renew|provide)(?:command|environment)|(?:New|Renew|Provide|Declare)DocumentCommand|DeclareRobustCommand|def)$/.test(name)) i = define(name, src, at);
      else if (name === "\\") {
        write("\n");
        if (src[i] === "*") i++;
        const space = group(src, i, "[", "]");
        if (space && /^[\s\d.\-+a-z\\]*$/i.test(space.body)) i = space.end;
      } else if (name === "begin") {
        const env = argument(src, at);
        const key = env.body.trim();
        const custom = environments.get(key);
        i = env.end;
        if (custom) {
          const { args, end } = macroArgs(custom, src, i);
          run(fill(custom.body, args), depth + 1);
          i = end;
        } else if (LISTS.test(key)) {
          // A list inside an item: the item was the job or project, and the bullets are in here.
          if (lists.length === 1 && lists[0]!.used) unmark(true);
          const { end, last } = options(src, i);
          lists.push({ marks: !/label\s*=\s*(?:\{\s*\}|,|$)/.test(last), used: false });
          write("\n");
          i = end;
        } else {
          if (/^(?:tabular|longtable|minipage)/.test(key)) unmark(false);
          i = options(src, take(src, i, ENV_ARGS[key] ?? 0).end).end;
          write(out.endsWith("\u0005") ? "" : "\n");
        }
      } else if (name === "end") {
        const env = argument(src, at);
        const custom = environments.get(env.body.trim());
        if (custom) run(custom.end, depth + 1);
        else if (LISTS.test(env.body.trim())) lists.pop();
        write("\n");
        i = env.end;
      } else if (name === "item") {
        const label = group(src, at, "[", "]");
        const list = lists.at(-1);
        if (list) list.used = true;
        write(list?.marks === false ? "\n\u0005" : lists.length > 1 ? `${ITEM}\u0007` : ITEM);
        if (label) {
          const text = plain(label.body, depth);
          i = label.end;
          if (/[\p{L}\p{N}]/u.test(text)) write(`${text}${/[:.]$/.test(text) ? "" : ":"} `);
        }
      } else if (/^(?:part|chapter|(?:sub)*section|cvsection|cvsubsection|sectiontitle)$/.test(name)) {
        const { args, end } = take(src, src[at] === "*" ? at + 1 : at, 1);
        write(`\n\n${plain(args[0]!, depth)}\n`);
        i = end;
      } else if (name === "href") {
        const { args, end } = take(src, at, 2);
        write(markLink(plain(args[1]!, depth).replace(/[\u0001-\u0005]/g, ""), address(args[0]!)));
        i = end;
      } else if (name === "url" || name === "nolinkurl") {
        const { args, end } = take(src, at, 1);
        write(markLink(address(args[0]!), address(args[0]!)));
        i = end;
      } else if (name === "input" || name === "include" || name === "subfile") {
        const file = argument(src, at);
        if (!/glyphtounicode/.test(file.body)) missing.push(file.body.trim());
        i = file.end;
      } else if (name === "verb") {
        const close = src.indexOf(src[at] ?? "", at + 1);
        write(src.slice(at + 1, close < 0 ? src.length : close));
        i = close < 0 ? src.length : close + 1;
      } else if (name === "rule") i = take(src, at, 2).end;
      else if (ACCENTS[name] && (/^[^a-zA-Z]$/.test(name) || src[blank(src, at)] === "{")) {
        const letter = argument(src, at);
        const text = letter.body === "\\i" ? "i" : letter.body === "\\j" ? "j" : plain(letter.body, depth);
        write(`${text.slice(0, 1)}${text ? ACCENTS[name] : ""}${text.slice(1)}`.normalize("NFC"));
        i = letter.end;
      } else if (BREAKS.has(name)) write("\n");
      else if (Object.hasOwn(SYMBOLS, name)) write(SYMBOLS[name]!);
      else if (Object.hasOwn(DROP, name)) i = DROP[name] ? take(src, src[at] === "*" ? at + 1 : at, DROP[name]).end : options(src, at).end;
      else {
        const end = classCommand(name, src, at, depth);
        // Any other command, such as \textbf, only styles the text that follows it.
        i = end ?? options(src, at).end;
      }
    }
  }

  const begin = /\\begin\s*\{document\}/.exec(source);
  if (begin) {
    // Before the document starts, only definitions and the contact commands of resume classes matter.
    const preamble = source.slice(0, begin.index);
    const command = /\\([a-zA-Z@]+)[ \t]*/g;
    for (let hit = command.exec(preamble); hit; hit = command.exec(preamble)) {
      const name = hit[1]!;
      const at = hit.index + hit[0].length;
      if (/^(?:(?:new|renew|provide)(?:command|environment)|(?:New|Renew|Provide|Declare)DocumentCommand|DeclareRobustCommand|def)$/.test(name)) command.lastIndex = Math.max(at, define(name, preamble, at));
      else if (CONTACT.has(name) && !macros.has(name)) command.lastIndex = Math.max(at, classCommand(name, preamble, at, 0) ?? at);
    }
    const from = begin.index + begin[0].length;
    const end = source.indexOf("\\end{document}", from);
    run(source.slice(from, end < 0 ? undefined : end), 0);
  } else run(source, 0);

  let inItem = false;
  let top = true;
  const lines: string[] = [];
  // Set once an outer list holds text of its own, so the list inside it needs another mark.
  let outer = false;
  for (const rawLine of out.split("\n")) {
    const marked = rawLine.trimStart().startsWith("\u0004");
    const deep = rawLine.includes("\u0007");
    const text = rawLine.replace(/[\u0004\u0005\u0007]/g, "").replace(/ *\t[ \t]*/g, "\t").replace(/ {4,}/g, "   ").trim();
    if (!text) continue;
    if (inItem && !marked) lines.push("");
    inItem = marked;
    if (headingOf(text)) top = outer = false;
    if (marked && !deep) outer = true;
    const written = writeLinks(marked ? `${deep && outer ? "◦" : "•"} ${text}` : text, marked, top).trim();
    // Separators around removed icons leave nothing worth keeping.
    if (/[\p{L}\p{N}]/u.test(written)) lines.push(written);
  }
  return { text: lines.join("\n").trim(), missing: [...new Set(missing)] };
}

/** Commands this reader handles itself, even when the file restyles them. */
const KEEP = new Set(["section", "subsection", "item", "href", "url", "begin", "end", "par", "textbf", "textit", "emph", "\\", "&", "%"]);
const CLASS_ARGS: Record<string, number> = {
  cventry: 5, cvevent: 4, cvhonor: 4, cvitem: 2, cvline: 2, cvskill: 2, cvlanguage: 3, cvdoubleitem: 4, cvlistitem: 1, cvtag: 1,
  name: 1, address: 1, social: 1, linkedin: 1, github: 1, gitlab: 1, twitter: 1, stackoverflow: 1, medium: 1, kaggle: 1, email: 1, phone: 1, mobile: 1, homepage: 1, position: 1, location: 1, tagline: 1, title: 1, author: 1, mailaddress: 1,
};
const CONTACT = new Set(["name", "address", "social", "linkedin", "github", "gitlab", "twitter", "stackoverflow", "medium", "kaggle", "email", "phone", "mobile", "homepage", "position", "location", "tagline", "title", "author", "mailaddress"]);
