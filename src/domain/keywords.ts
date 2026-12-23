import { KEYWORDS } from "./keywordList";
import { itemTitle, liveBullets, liveItems } from "./queries";
import { bulletText } from "./resolveResume";
import type { ResumeDocument } from "./resolveResume";
import { idsOf, listSections } from "./sections";
import type { AppState, Id, LibraryItem, Version } from "./types";

interface Term {
  name: string;
  /** Finds the word in any of its spellings. */
  pattern: RegExp;
  length: number;
}
export interface Suggestion {
  id: Id;
  text: string;
  /** The job or project a bullet belongs to. */
  from?: string;
}
export interface Match {
  name: string;
  found: boolean;
  /** Library items that mention the word but are not on this resume. */
  suggestions: Suggestion[];
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The dot keeps "node.js" from also counting as "JS". */
const START = "(?<![\\p{L}\\p{N}+#]|\\p{L}\\.)";
const END = "(?![\\p{L}\\p{N}+#])";
const LISTED_BEFORE = "(?<=[,/(;|•]\\s?(?:and\\s|or\\s)?)";
const LISTED_AFTER = "(?=\\s?[,/);|]|\\s(?:programming|language|developer|engineer)|[.]?\\s*$)";

/** Spaces and hyphens are treated alike, so "problem-solving" and "problem solving" are the same. */
function spelling(raw: string): string {
  const strict = raw.startsWith("=");
  const listed = raw.includes("~");
  const text = raw.replace(/^[=~]+/, "");
  const letters = Array.from(text, (char) => {
    if (/[\s-]/.test(char)) return "[\\s-]+";
    if (char === "/") return "\\s*/\\s*";
    return !strict && /\p{L}/u.test(char) ? `[${char.toLowerCase()}${char.toUpperCase()}]` : escape(char);
  }).join("");
  const word = `${START}${letters}${END}`;
  return listed ? `(?:${LISTED_BEFORE}${word}|${word}${LISTED_AFTER})` : word;
}

function toTerm(names: string[]): Term {
  return { name: (names[0] ?? "").replace(/^[=~]+/, ""), pattern: new RegExp(names.map(spelling).join("|"), "gmu"), length: Math.max(...names.map((name) => name.length)) };
}

let known: Term[] | undefined;
const knownTerms = () => (known ??= KEYWORDS.trim().split("\n").map((line) => toTerm(line.split("|").map((name) => name.trim()))));

const mentions = (term: Term, text: string) => {
  term.pattern.lastIndex = 0;
  return term.pattern.test(text);
};

/** Short capitals that appear in job posts but are not skills. */
const NOT_SKILLS = new Set("AM PM US USA UK EU UAE EST PST GMT IST CEO CTO CFO COO CV FAQ ASAP EOE EEO DEI PTO HR LLC LTD INC LLP PVT CTC LPA INR USD GBP EUR WFH NDA DBS OK ID IT TV OR AND THE TBC TBD FTE KPI KPIS OKR OKRS BE ME BS MS BA MA MBA PHD BTECH MTECH LGBTQ LGBTQIA JD".split(" "));

/** Names nobody can list in advance, recognised by their shape: HubSpot, dbt2, SOC2, ISO. */
function unlistedNames(job: string): string[] {
  const names = new Set<string>();
  for (const line of job.split("\n")) {
    const letters = line.replace(/[^\p{L}]/gu, "");
    // In a heading written in capitals, the capitals say nothing.
    if (letters.length > 6 && letters === letters.toUpperCase()) continue;
    // Addresses are full of odd capitals.
    const words = line.replace(/\S*(?:https?:|www\.|@)\S*/g, " ").match(/[\p{L}\p{N}][\p{L}\p{N}+#]*/gu) ?? [];
    for (const word of words) if (/^\p{Lu}[\p{Lu}\p{N}]{1,5}$/u.test(word) && !/^\p{Lu}?\d+$/u.test(word) && !NOT_SKILLS.has(word)) names.add(word);
  }
  return [...names];
}

const MAX_KEYWORDS = 40;

/** The words in a job post worth comparing, the most repeated first. */
export function findKeywords(job: string, items: AppState["items"]): Term[] {
  if (!job.trim()) return [];
  const terms = new Map<string, Term>();
  const add = (term: Term) => terms.has(term.name.toLowerCase()) || terms.set(term.name.toLowerCase(), term);
  knownTerms().forEach(add);
  // The person's own skills count too, whatever their field is.
  const covered = (name: string) => knownTerms().some((term) => mentions(term, name));
  for (const skill of liveItems(items, "skill")) {
    const name = skill.kind === "skill" ? skill.name.trim() : "";
    if (name.length > 2 && name.length < 40 && !covered(name)) add(toTerm([name]));
  }
  for (const name of unlistedNames(job)) if (!covered(name)) add(toTerm([`=${name}`]));

  // Longer names first, and each piece of text counts once, so "React Native" is not also "React".
  let rest = job;
  const hits: { term: Term; count: number; at: number }[] = [];
  for (const term of [...terms.values()].sort((a, b) => b.length - a.length)) {
    let count = 0;
    let at = 0;
    rest = rest.replace(term.pattern, (hit: string, ...args: unknown[]) => {
      if (!count) at = args.find((arg): arg is number => typeof arg === "number") ?? 0;
      count += 1;
      return "\u0000".repeat(hit.length);
    });
    if (count) hits.push({ term, count, at });
  }
  return hits
    .sort((a, b) => b.count - a.count || a.at - b.at)
    .slice(0, MAX_KEYWORDS)
    .map((hit) => hit.term);
}

/** Everything a reader sees on the page, as text. */
export function resumeText(doc: ResumeDocument): string {
  const lines = doc.contact.map((part) => part.text);
  for (const section of doc.sections) {
    lines.push(section.text ?? "", ...section.groups.flatMap((group) => [group.label, group.items.join(", ")]));
    for (const entry of section.entries) lines.push(entry.title, entry.aside, entry.detail ?? "", ...entry.bullets.map((bullet) => bullet.text));
  }
  return lines.join("\n");
}

const itemText = (item: LibraryItem) => {
  switch (item.kind) {
    case "experience":
      return `${item.organisation}\n${item.role}`;
    case "project":
      return `${item.name}\n${item.tech}`;
    case "skill":
      return item.name;
    case "education":
      return `${item.qualification}\n${item.institution}\n${item.detail}`;
    case "certification":
      return `${item.name}\n${item.issuer}`;
    case "own":
      return `${item.title}\n${item.detail}`;
    default:
      return "";
  }
};

const MAX_SUGGESTIONS = 3;

export function matchJob(state: AppState, version: Version, doc: ResumeDocument): Match[] {
  const terms = findKeywords(version.job ?? "", state.items);
  if (!terms.length) return [];
  const page = resumeText(doc);
  const unused: (Suggestion & { search: string })[] = [];
  for (const kind of listSections(state.items)) {
    for (const item of liveItems(state.items, kind)) {
      const on = idsOf(version, kind).includes(item.id);
      if (!on) unused.push({ id: item.id, text: itemTitle(item), search: itemText(item) });
      for (const bullet of liveBullets(state.items, item.id)) {
        if (on && version.bullets[item.id]?.includes(bullet.id)) continue;
        const text = bulletText(state, version, bullet.id);
        unused.push({ id: bullet.id, text, from: itemTitle(item), search: text });
      }
    }
  }
  return terms.map((term) => {
    const found = mentions(term, page);
    const suggestions = found ? [] : unused.filter((item) => mentions(term, item.search)).slice(0, MAX_SUGGESTIONS);
    return { name: term.name, found, suggestions: suggestions.map(({ id, text, from }) => ({ id, text, from })) };
  });
}
