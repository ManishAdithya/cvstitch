import { newBullet, newId, newItem, newProfile } from "./factory";
import { displayUrl, safeHref } from "./links";
import { LIST_KINDS, SECTION_KINDS } from "./types";
import type { AppState, Certification, Education, Experience, Id, LibraryItem, ListKind, Profile, Project, SectionKind, Skill, Version } from "./types";

type Fields<T> = Omit<T, "id" | "kind" | "createdAt" | "deletedAt">;
export type JobDraft = Fields<Experience> & { bullets: string[] };
export type ProjectDraft = Fields<Project> & { bullets: string[] };

/** What was understood from pasted text. The person checks it before anything is saved. */
export interface ResumeDraft {
  profile: Omit<Fields<Profile>, "links"> & { links: string[] };
  experience: JobDraft[];
  project: ProjectDraft[];
  skill: Fields<Skill>[];
  education: Fields<Education>[];
  certification: Fields<Certification>[];
  /** Sections in the order they were found. */
  order: SectionKind[];
  /** Lines that fit nowhere, so nothing is lost without a word. */
  unsorted: string[];
}

type Heading = SectionKind | "contact" | "other";
const HEADINGS: [Heading, RegExp][] = [
  ["contact", /^(?:contact(?: me| info(?:rmation)?| details)?|get in touch|(?:social |web )?links)$/],
  ["summary", /^(?:(?:professional|career|executive|personal)?\s*(?:summary|profile|objective|statement)|about(?: me)?|summary of qualifications)$/],
  ["experience", /^(?:(?:professional|work|relevant|industry|employment)?\s*(?:experience|history|employment)|internships?|work experience and internships?|experience and internships?|career history)$/],
  ["project", /^(?:(?:personal|academic|key|selected|notable|side|technical)?\s*projects?(?: work| experience)?)$/],
  ["skill", /^(?:(?:technical|key|core|professional|relevant|soft)?\s*(?:skills?|competenc(?:ies|y)|proficienc(?:ies|y))(?: summary| set)?|technologies|tech stack|tools and technologies|skills and (?:tools|technologies|interests)|areas of expertise)$/],
  ["education", /^(?:education(?:al)?(?: background| qualifications?| details)?|academic (?:background|qualifications?|details|history)|qualifications|education and training)$/],
  ["certification", /^(?:(?:professional )?(?:certifications?|certificates?|licen[cs]es?)(?: and (?:licen[cs]es?|certifications?|courses|training))?|courses(?: and certifications)?|training and certifications)$/],
  ["other", /^(?:(?:honou?rs|awards|achievements|accomplishments)(?: and (?:honou?rs|awards|achievements|activities))?|publications?|languages?(?: known)?|interests|hobbies(?: and interests)?|interests and hobbies|volunteer(?:ing)?(?: work| experience)?|extra-?curricular(?: activities)?|activities|positions? of responsibility|leadership(?: experience)?|references?|declaration|personal (?:details|information)|patents)$/],
];

export function headingOf(line: string): Heading | undefined {
  if (line.length > 48) return undefined;
  const text = line
    // Some templates space the letters out: E D U C A T I O N.
    .replace(/^(?:\p{L} ){3,}\p{L}$/u, (spaced) => spaced.replace(/ /g, ""))
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^\p{L}\s-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return HEADINGS.find(([, pattern]) => pattern.test(text))?.[0];
}

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|autumn|fall|winter)\\.?,?\\s*";
const DATE = `(?:${MONTH}(?:\\d{4}|['’]\\d{2})|(?:0?[1-9]|1[0-2])[/.]\\d{4}|(?:19|20)\\d{2})`;
const NOW = "(?:present|current|now|today|ongoing|till date|to date|date)";
const RANGE = new RegExp(`[([]?\\s*(?<![\\p{L}\\p{N}])(${DATE})\\s*(?:-|–|—|−|to|until|till)\\s*(${DATE}|(?:20)?\\d{2}(?!\\d)|${NOW})(?![\\p{L}\\p{N}])\\s*[)\\]]?`, "iu");
const SINGLE = new RegExp(`[([]?\\s*(?<![\\p{L}\\p{N}/.])(${DATE})(?![\\p{L}\\p{N}])\\s*[)\\]]?`, "iu");

export const BULLET = /^\s*(?:[•●○◦▪▫■□‣⁃∙·*➢➤►▶✓✔❖\uf0b7\uf0a7\uf0d8\uf0fc]\s*|[-–—]\s+|o\s+(?=\p{Lu})|\d{1,2}[.)]\s+(?=\p{Lu}))/u;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?:\+|\(|\b\d)[\d\s().-]{7,18}\d\b/;
const URL_TEXT = /(?:https?:\/\/|www\.)[^\s|,;)]+|(?<![@\w.])(?:[a-z\d-]+\.)+(?:com|org|net|io|dev|in|co|ai|app|me|uk|edu|tech|site|xyz)(?:\/[^\s|,;)]*)?(?![\w@])/gi;

/** Technologies and degrees that look like web addresses. */
const NOT_A_SITE = /^(?:asp\.net|[bm]\.tech)$/i;

const ROLE = /\b(?:engineer|developer|manager|intern(?:ship)?|analyst|designer|consultant|architect|assistant|associate|director|lead|head|officer|specialist|coordinator|administrator|executive|teacher|lecturer|professor|tutor|nurse|doctor|accountant|auditor|scientist|researcher|programmer|tester|trainee|apprentice|representative|supervisor|technician|writer|editor|recruiter|founder|president|freelancer?|volunteer|chef|cashier|driver|clerk|advisor|adviser|strategist|producer|owner|partner|agent|operator|sde|qa|member|fellow)\b/i;
const DEGREE = /\b(?:b\.?\s?tech|m\.?\s?tech|b\.?\s?e\b|m\.?\s?e\b|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|b\.?a\b|m\.?a\b|b\.?s\b|m\.?s\b|bba|mba|bca|mca|ph\.?\s?d|bachelors?|bachelor['’]s|masters?|master['’]s|doctorate|diploma|degree|associate|high school|secondary|hsc|sslc|ssc|cbse|icse|a-?levels?|gcses?|class (?:x|xii|10|12)|1[02]th)\b/i;
const SCHOOL = /\b(?:university|college|school|institute|academy|polytechnic|vidyalaya|iit|nit|iiit|bits)\b/i;
const GRADE = /\b(?:c?gpa|grade|percentage|first class|distinction|honou?rs|score|marks)\b|\d(?:\.\d+)?\s*%|\b\d\.\d{1,2}\s*\/\s*(?:4|5|10)/i;

const trimEnds = (text: string) => text.replace(/^[\s,|;:•·–—-]+|[\s,|;:•·–—(-]+$/g, "").replace(/\s+/g, " ");
/** Splits "Acme | Developer", "Acme — Developer" and columns made with tabs or wide gaps. */
const parts = (line: string) => line.split(/\s*[|•·]\s*|\s+[–—-]\s+|\t+|\s{3,}/).map(trimEnds).filter(Boolean);
/** Commas outside brackets, so "AWS (S3, EC2)" stays together. */
const commas = (text: string) => text.split(/[,;|•·](?![^(]*\))/).map(trimEnds).filter(Boolean);

function takeDates(line: string): { rest: string; start: string; end: string } | undefined {
  const range = RANGE.exec(line);
  const hit = range ?? SINGLE.exec(line);
  if (!hit) return undefined;
  const rest = trimEnds(`${line.slice(0, hit.index)}   ${line.slice(hit.index + hit[0].length)}`.replace(/\(\s*\)/, "")) && `${line.slice(0, hit.index)}   ${line.slice(hit.index + hit[0].length)}`;
  const tidy = (text = "") => text.trim().replace(/^\p{Ll}/u, (letter) => letter.toUpperCase());
  return { rest, start: range ? tidy(range[1]) : "", end: tidy(range ? range[2] : hit[1]) };
}

interface Line {
  text: string;
  bullet: boolean;
}

/** Text copied from a PDF breaks where the page did, so the rest of a bullet is joined back on. */
function joinWrapped(raw: string[]): Line[] {
  const lines: Line[] = [];
  let pending = false;
  let lastLength = 0;
  let gap = false;
  for (const text of raw) {
    if (!text) {
      gap = true;
      continue;
    }
    const marked = BULLET.test(text);
    const clean = (marked ? text.replace(BULLET, "") : text).trim();
    // Some PDFs put the bullet mark on a line of its own.
    if (marked && !clean) {
      pending = true;
      continue;
    }
    if (!clean) continue;
    const last = lines.at(-1);
    const continues = !marked && !pending && last?.bullet && !RANGE.test(clean) && (/^[\p{Ll}\d(&]/u.test(clean) || (!gap && lastLength > 60 && !/[.!?]$/.test(last.text)));
    if (continues && last) last.text += /[\p{L}]-$/u.test(last.text) ? clean : ` ${clean}`;
    else lines.push({ text: clean, bullet: marked || pending });
    pending = false;
    gap = false;
    lastLength = clean.length;
  }
  return lines;
}

interface Block {
  head: string[];
  bullets: string[];
}
/** A job or project is one or more heading lines followed by bullets. */
function blocks(lines: Line[]): Block[] {
  const found: Block[] = [];
  let hasDate = false;
  for (const { text, bullet } of lines) {
    let block = found.at(-1);
    if (bullet) {
      if (!block) found.push((block = { head: [], bullets: [] }));
      block.bullets.push(text);
      continue;
    }
    // A full sentence under a heading is a description, even without a bullet mark.
    if (block?.head.length && text.replace(URL_TEXT, "").length > 70 && !RANGE.test(text)) {
      block.bullets.push(text);
      continue;
    }
    const dated = RANGE.test(text);
    if (!block || block.bullets.length || block.head.length >= 3 || (dated && hasDate)) {
      found.push({ head: [text], bullets: [] });
      hasDate = dated;
    } else {
      block.head.push(text);
      hasDate ||= dated;
    }
  }
  return found;
}

/** Removes dates and links from heading lines and returns what is left, in pieces. */
function readHead(head: string[]) {
  let dates: { start: string; end: string } | undefined;
  const urls: string[] = [];
  const pieces = head.map((line) => {
    let text = line.replace(URL_TEXT, (url) => {
      if (!safeHref(url) || NOT_A_SITE.test(url)) return url;
      urls.push(url);
      return "   ";
    });
    const taken = dates ? undefined : takeDates(text);
    if (taken) {
      dates = { start: taken.start, end: taken.end };
      text = taken.rest;
    }
    return parts(text);
  });
  return { start: dates?.start ?? "", end: dates?.end ?? "", urls, pieces };
}

function toJob({ head, bullets }: Block): JobDraft {
  const { start, end, pieces } = readHead(head);
  let words = pieces.flat();
  // "Acme, Developer" and "Developer at Acme" are one piece each.
  if (words.length === 1) words = (words[0] ?? "").split(/\s+(?:at|@)\s+/);
  const isRole = (text: string) => ROLE.test(text);
  if (!words.some((word, i) => isRole(word) && words.some((other, n) => n !== i && !isRole(other)))) words = words.flatMap(commas);
  const at = words.findIndex(isRole);
  const role = at >= 0 ? (words[at] ?? "") : (words[1] ?? "");
  const rest = words.filter((_, i) => i !== (at >= 0 ? at : 1));
  // Places usually come last, so the first piece left is the company.
  return { organisation: rest[0] ?? "", role, start, end, bullets };
}

function toProject({ head, bullets }: Block): ProjectDraft {
  const { urls, pieces } = readHead(head);
  const words = pieces.flat().filter((word) => !/^(?:link|github|live|demo|code|source|website)$/i.test(word));
  let name = words[0] ?? "";
  let tech = words.slice(1).join(", ");
  const inside = /^(.*?)\s*[([]([^)\]]+)[)\]]$/.exec(name);
  if (inside && !tech) [name, tech] = [inside[1] ?? name, inside[2] ?? ""];
  tech = tech.replace(/^(?:tech(?:nologies|nology| stack)?(?: used)?|built with|tools|stack)\s*:\s*/i, "");
  const code = urls.find((url) => /github|gitlab|bitbucket/i.test(url)) ?? urls[0] ?? "";
  return { name, tech, url: code, website: urls.find((url) => url !== code) ?? "", bullets };
}

function toSkills(lines: Line[]): ResumeDraft["skill"] {
  const seen = new Set<string>();
  return lines.flatMap(({ text: raw }) => {
    const text = raw.replace(/https?:\/\/\S+/g, "");
    const labelled = /^([^:,]{2,40}):\s*(.*)$/.exec(text);
    const group = labelled ? trimEnds(labelled[1] ?? "") : "";
    return commas(labelled ? (labelled[2] ?? "") : text).flatMap((skill) => {
      const name = skill.replace(/\.$/, "").replace(/^and\s+/i, "");
      if (!name || seen.has(name.toLowerCase())) return [];
      seen.add(name.toLowerCase());
      return [{ name, group }];
    });
  });
}

function toEducation(lines: Line[]): ResumeDraft["education"] {
  const found: ResumeDraft["education"] = [];
  let current: ResumeDraft["education"][number] | undefined;
  for (const { text } of lines) {
    const { start, end, pieces } = readHead([text]);
    const words = pieces.flat().flatMap((piece) => (GRADE.test(piece) && !DEGREE.test(piece) ? [piece] : commas(piece)));
    // A grade can look like a degree, "Class 10: 92%", so the clearer signs are read first.
    const school = words.find((word) => SCHOOL.test(word) && !/^high school/i.test(word));
    const degree = words.find((word) => word !== school && DEGREE.test(word));
    const again = current && ((school && current.institution) || (degree && current.qualification) || (end && current.end));
    if (!current || again) found.push((current = { qualification: "", institution: "", start: "", end: "", detail: "" }));
    if (school) current.institution = school;
    if (degree) current.qualification = degree;
    if (end) Object.assign(current, { start, end });
    const rest = words.filter((word) => word !== school && word !== degree);
    // "B.Sc, Physics" names one qualification.
    if (degree && rest[0] && !GRADE.test(rest[0]) && words.indexOf(rest[0]) === words.indexOf(degree) + 1 && !school) current.qualification += `, ${rest.shift()}`;
    if (!current.qualification && !current.institution && rest[0]) current.qualification = rest.shift() ?? "";
    current.detail = [current.detail, ...rest].filter(Boolean).join(", ");
  }
  return found;
}

const toCertifications = (lines: Line[]): ResumeDraft["certification"] =>
  lines.flatMap(({ text }) => {
    const { end, urls, pieces } = readHead([text]);
    const [name = "", ...rest] = pieces.flat().length > 1 ? pieces.flat() : pieces.flat().flatMap(commas);
    return name ? [{ name, issuer: rest.join(", ").replace(/^(?:issued )?by\s+/i, ""), year: end, url: urls[0] ?? "" }] : [];
  });

function readTop(lines: string[], profile: ResumeDraft["profile"], unsorted: string[]) {
  const left: string[] = [];
  for (const line of lines) {
    let text = line.replace(BULLET, "");
    const take = (pattern: RegExp) => {
      const hit = pattern.exec(text)?.[0] ?? "";
      if (hit) text = text.replace(hit, " | ");
      return hit.trim();
    };
    profile.email ||= take(EMAIL);
    text = text.replace(URL_TEXT, (url) => {
      if (!safeHref(url) || NOT_A_SITE.test(url)) return url;
      profile.links.push(url);
      return " | ";
    });
    const phone = PHONE.exec(text)?.[0] ?? "";
    if (!profile.phone && phone.replace(/\D/g, "").length >= 8) profile.phone = take(PHONE);
    left.push(...parts(text.replace(/\b(?:e-?mail|phone|mobile|mob|tel|contact|linkedin|github|portfolio|website|address|location)\s*:/gi, " | ")));
  }
  for (const piece of left) {
    // The names of links that were not copied as addresses, such as "LinkedIn", say nothing on their own.
    if (/^(?:linkedin|github|portfolio|website|email|phone|curriculum vitae|resume|cv)$/i.test(piece)) continue;
    if (!profile.name && !/\d/.test(piece) && piece.split(" ").length <= 5) profile.name = piece === piece.toUpperCase() ? piece.toLowerCase().replace(/(?<![\p{L}'’])\p{L}/gu, (letter) => letter.toUpperCase()) : piece;
    else if (piece.length > 90 && !profile.summary) profile.summary = piece;
    else if (!profile.headline && ROLE.test(piece) && piece.length <= 90) profile.headline = piece;
    else if (!profile.location && /^[\p{L} .'-]+,\s*[\p{L} .'-]+(?:,\s*[\p{L} .'-]+)?(?:\s*-?\s*\d{5,6})?$/u.test(piece) && piece.length < 60) profile.location = piece;
    else unsorted.push(piece);
  }
}

/** No real line is this long, and searching one would be slow. */
const shorten = (line: string) => (line.length > 2000 ? (line.match(/.{1,1000}(?:\s|$)|.{1,1000}/gu) ?? []) : [line]);

export function parseResume(text: string): ResumeDraft {
  const draft: ResumeDraft = {
    profile: { name: "", headline: "", email: "", phone: "", location: "", summary: "", links: [] },
    experience: [],
    project: [],
    skill: [],
    education: [],
    certification: [],
    order: [],
    unsorted: [],
  };
  const top: string[] = [];
  const sections: { kind: Heading; title: string; lines: string[] }[] = [];
  for (const raw of text.normalize("NFC").replace(/[\u200b\u200c\ufeff\u00ad]/g, "").replace(/\u00a0/g, " ").split(/\r\n?|\n|\f/).flatMap(shorten)) {
    const line = raw.trim();
    // Page numbers belong to the old file.
    // An empty line says that a bullet has ended.
    if (!line && sections.at(-1)?.lines.length) sections.at(-1)?.lines.push("");
    if (!line || /^(?:page\s*)?\d{1,2}(?:\s*(?:of|\/)\s*\d{1,2})?$/i.test(line)) continue;
    const kind = headingOf(line);
    const inline = kind ? undefined : /^([^:]{3,30}):\s+(.+)$/.exec(line);
    const inlineKind = inline && !sections.length ? headingOf(inline[1] ?? "") : undefined;
    if (kind) sections.push({ kind, title: line, lines: [] });
    else if (inlineKind) sections.push({ kind: inlineKind, title: inline?.[1] ?? "", lines: [inline?.[2] ?? ""] });
    else (sections.at(-1)?.lines ?? top).push(line);
  }
  top.push(...sections.filter((section) => section.kind === "contact").flatMap((section) => section.lines.filter(Boolean)));
  readTop(top, draft.profile, draft.unsorted);
  for (const { kind, title, lines: raw } of sections) {
    if (kind === "contact") continue;
    if (kind === "other") {
      if (raw.length) draft.unsorted.push(`${title}:`, ...raw.filter(Boolean));
      continue;
    }
    if (raw.length && !draft.order.includes(kind)) draft.order.push(kind);
    if (kind === "summary") {
      draft.profile.summary = [draft.profile.summary, ...raw.map((line) => line.replace(BULLET, "").trim())].filter(Boolean).join(" ");
      continue;
    }
    const lines = joinWrapped(raw);
    if (kind === "experience") draft.experience.push(...blocks(lines).map(toJob));
    else if (kind === "project") draft.project.push(...blocks(lines).map(toProject));
    else if (kind === "skill") draft.skill.push(...toSkills(lines));
    else if (kind === "education") draft.education.push(...toEducation(lines));
    else draft.certification.push(...toCertifications(lines));
  }
  return draft;
}

export const isEmptyDraft = (draft: ResumeDraft) => !LIST_KINDS.some((kind) => draft[kind].length) && !Object.values(draft.profile).some((value) => value.length);

/** Turns a checked draft into library items and, when named, a resume that uses all of them. */
export function draftToState(draft: ResumeDraft, resumeName?: string): AppState {
  const items: Record<Id, LibraryItem> = {};
  const lists: Version["lists"] = { experience: [], project: [], skill: [], education: [], certification: [] };
  const bullets: Version["bullets"] = {};
  const { links, ...details } = draft.profile;
  if (links.length || Object.values(details).some((value) => value.trim())) {
    const profile = newProfile();
    items[profile.id] = { ...profile, ...details, links: links.filter((url) => url.trim()).map((url) => ({ id: newId(), label: "", url: displayUrl(url) })) };
  }
  for (const kind of LIST_KINDS as readonly ListKind[]) {
    for (const { bullets: texts = [], ...fields } of draft[kind] as (Record<string, unknown> & { bullets?: string[] })[]) {
      const kept = texts.map((text) => text.trim()).filter(Boolean);
      if (!kept.length && Object.values(fields).every((value) => !String(value ?? "").trim())) continue;
      const item = { ...newItem(kind), ...fields } as LibraryItem;
      items[item.id] = item;
      lists[kind].push(item.id);
      if (kind !== "experience" && kind !== "project") continue;
      bullets[item.id] = kept.map((text) => {
        const bullet = newBullet(item.id, text);
        items[bullet.id] = bullet;
        return bullet.id;
      });
    }
  }
  if (!resumeName) return { items, versions: {} };
  const now = Date.now();
  const version: Version = {
    id: newId(),
    name: resumeName,
    role: "",
    createdAt: now,
    updatedAt: now,
    showSummary: true,
    sectionOrder: [...draft.order, ...SECTION_KINDS.filter((kind) => !draft.order.includes(kind))],
    lists,
    bullets,
    overrides: {},
  };
  return { items, versions: { [version.id]: version } };
}
