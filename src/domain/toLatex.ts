import type { ResumeDocument, ResumeEntry, TextLink } from "./resolveResume";

const SPECIAL: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "{": "\\{",
  "}": "\\}",
  $: "\\$",
  "&": "\\&",
  "#": "\\#",
  _: "\\_",
  "%": "\\%",
  "~": "\\textasciitilde{}",
  "^": "\\textasciicircum{}",
  "<": "\\textless{}",
  ">": "\\textgreater{}",
  "|": "\\textbar{}",
  '"': "\\textquotedbl{}",
  "–": "--",
  "—": "---",
  "‘": "`",
  "’": "'",
  "“": "``",
  "”": "''",
  "…": "\\ldots{}",
  "•": "\\textbullet{}",
  "·": "\\textperiodcentered{}",
  "→": "$\\rightarrow$",
  "×": "$\\times$",
  "≥": "$\\geq$",
  "≤": "$\\leq$",
  "₹": "Rs.\\ ",
  "€": "\\texteuro{}",
  "\u00a0": "~",
};

/** One pass over the text, so what one replacement adds is never escaped again. */
export const escapeLatex = (text: string) => text.replace(/\s*[\r\n]+\s*/g, " ").replace(/[\\{}$&#_%~^<>|"–—‘’“”…•·→×≥≤₹€\u00a0]/g, (char) => SPECIAL[char] ?? char);

/** Inside \href only these need care. Web addresses never contain braces or backslashes once parsed. */
const escapeUrl = (url: string) => url.replace(/[{}\\]/g, encodeURIComponent).replace(/[%#&]/g, "\\$&");
const link = ({ text, href }: TextLink) => (href ? `\\href{${escapeUrl(href)}}{${escapeLatex(text)}}` : escapeLatex(text));

function entryLines(entry: ResumeEntry): string[] {
  const title = [entry.title && `\\textbf{${escapeLatex(entry.title)}}`, entry.links.map(link).join(" \\textbar{} ")].filter(Boolean).join(" ");
  return [
    ...(title || entry.aside ? [`\\entry{${title}}{${escapeLatex(entry.aside)}}`] : []),
    ...(entry.detail ? [`${escapeLatex(entry.detail)}\\par`] : []),
    ...(entry.bullets.length ? ["\\begin{itemize}", ...entry.bullets.map((bullet) => `  \\item {}${escapeLatex(bullet.text)}`), "\\end{itemize}"] : []),
    "",
  ];
}

export function toLatex(doc: ResumeDocument): string {
  const contact = (items: TextLink[]) => items.map(link).join(" \\textbar{} ");
  const head = [doc.name && `{\\LARGE\\bfseries ${escapeLatex(doc.name)}}`, contact(doc.contact), contact(doc.links)].filter(Boolean);
  const body = doc.sections.flatMap((section) => [
    `\\section*{${escapeLatex(section.title)}}`,
    ...(section.text ? [escapeLatex(section.text), ""] : []),
    ...section.groups.map((group) => `${group.label ? `\\textbf{${escapeLatex(group.label)}:} ` : ""}${escapeLatex(group.items.join(", "))}\\par`),
    ...section.entries.flatMap(entryLines),
    "",
  ]);
  return `% Made with CVStitch. In Overleaf: New project, Blank project, then paste this over main.tex.
% If your resume uses a script other than Latin, choose XeLaTeX in the Overleaf menu and set a font that has it.
\\documentclass[a4paper,10pt]{article}
\\usepackage{iftex}
\\ifPDFTeX
  \\usepackage[T1]{fontenc}
  \\usepackage[utf8]{inputenc}
\\else
  \\usepackage{fontspec}
\\fi
\\usepackage{textcomp}
\\usepackage[top=14mm,bottom=14mm,left=16mm,right=16mm]{geometry}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage{xcolor}
\\usepackage[hidelinks]{hyperref}
\\definecolor{link}{HTML}{1A3FAE}
\\hypersetup{colorlinks=true,urlcolor=link}
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\titleformat{\\section}{\\large\\bfseries}{}{0pt}{}[\\titlerule]
\\titlespacing*{\\section}{0pt}{${doc.gap}pt}{4pt}
\\setlist[itemize]{leftmargin=13pt,itemsep=0pt,topsep=1pt,parsep=0pt}
\\newcommand{\\entry}[2]{\\par\\addvspace{4pt}\\noindent #1\\hfill #2\\par}

\\begin{document}
${head.length ? `\\begin{center}\n${head.join("\\\\[2pt]\n")}\n\\end{center}\n` : ""}
${body.join("\n").trimEnd()}

\\end{document}
`;
}
