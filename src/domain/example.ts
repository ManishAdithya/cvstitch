import { liveBullets } from "./queries";
import { sampleState } from "./sample";
import { chosenIds, hasBullets } from "./sections";
import type { AppState, Id, LibraryItem } from "./types";

/** What the first version of the app came with. The rest is in the sample of today. */
const OLD = {
  resumes: ["Northbeam", "Kestrel Bank", "Lumen Maps", "Spotify"],
  entries: ["Fernway Health", "Tidemark Logistics", "Eastmere University Library", "Harbor Timetable", "Eastmere University", "Web Accessibility Specialist|Openfield Institute", "Cloud Foundations|Northgate Academy"],
  emails: ["maya@example.com"],
  bullets: ["Offline ferry timetable that keeps working with no signal and syncs when back online."],
};

/** Names an entry by the made-up company, school or project in it. */
function nameOf(item: LibraryItem): string {
  switch (item.kind) {
    case "experience":
      return item.organisation;
    case "project":
      return item.name;
    case "skill":
      return `${item.group}|${item.name}`;
    case "education":
      return item.institution;
    case "certification":
      return `${item.name}|${item.issuer}`;
    default:
      return "";
  }
}

let known: { resumes: Set<string>; entries: Set<string>; emails: Set<string>; bullets: Set<string> } | undefined;
function examples() {
  if (known) return known;
  const { items, versions } = sampleState();
  const all = Object.values(items);
  known = {
    resumes: new Set([...OLD.resumes, ...Object.values(versions).map((version) => version.name)]),
    entries: new Set([...OLD.entries, ...all.map(nameOf).filter(Boolean)]),
    emails: new Set([...OLD.emails, ...all.flatMap((item) => (item.kind === "profile" ? [item.email] : []))]),
    bullets: new Set([...OLD.bullets, ...all.flatMap((item) => (item.kind === "bullet" ? [item.text] : []))]),
  };
  return known;
}

/**
 * Takes out the example person, their work and their resumes, which earlier versions offered to load.
 * Anything someone wrote is kept: their own entries, an example they added a bullet to, resumes with
 * an entry of their own, and whatever those use. Returns the same state if there is nothing to take out.
 */
export function withoutExamples(state: AppState): AppState {
  const { resumes, entries, emails, bullets } = examples();
  const all = Object.values(state.items);
  const isExample = (item: LibraryItem | undefined) => !!item && entries.has(nameOf(item)) && (!hasBullets(item) || liveBullets(state.items, item.id).every(({ text }) => !text.trim() || bullets.has(text)));
  // Skills such as React are common, so they only count beside the made-up jobs.
  if (!all.some((item) => item.kind !== "skill" && isExample(item)) && !all.some((item) => item.kind === "profile" && emails.has(item.email))) return state;

  const versions = Object.fromEntries(Object.entries(state.versions).filter(([, version]) => !(resumes.has(version.name) && chosenIds(version).every((id) => !state.items[id] || entries.has(nameOf(state.items[id]))))));
  const used = new Set<Id>(Object.values(versions).flatMap(chosenIds));
  const gone = new Set(all.filter((item) => (item.kind === "profile" ? emails.has(item.email) : isExample(item) && !used.has(item.id))).map((item) => item.id));
  const items = Object.fromEntries(Object.entries(state.items).filter(([id, item]) => !gone.has(id) && !(item.kind === "bullet" && gone.has(item.parentId))));
  return { items, versions };
}
