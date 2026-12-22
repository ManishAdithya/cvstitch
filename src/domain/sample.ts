import { newBullet, newItem, newProfile, newVersion } from "./factory";
import { LIST_KINDS } from "./types";
import type { AppState, Bullet, Id, LibraryItem, ListItem, ListKind } from "./types";

/** Entirely invented data: the person, employers, projects and results do not exist. */
export function sampleState(): AppState {
  const items: Record<Id, LibraryItem> = {};
  const add = <K extends ListKind>(kind: K, fields: Partial<Extract<ListItem, { kind: K }>>, texts: string[] = []) => {
    const item = { ...newItem(kind), ...fields } as ListItem;
    items[item.id] = item;
    const bullets = texts.map((text) => newBullet(item.id, text));
    bullets.forEach((bullet) => (items[bullet.id] = bullet));
    return { id: item.id, bullets };
  };
  items.profile = {
    ...newProfile(),
    name: "Maya Lindqvist",
    headline: "Frontend Engineer",
    location: "Stockholm",
    phone: "555 0142",
    email: "maya@example.com",
    summary: "Frontend engineer with five years of experience building clear, accessible tools for people who use them all day. Comfortable owning a feature from first sketch to release.",
    links: [
      { id: "link-site", label: "", url: "https://maya.example.com" },
    ],
  };
  const fernway = add("experience", { organisation: "Fernway Health", role: "Frontend Engineer", start: "Mar 2023", end: "Present" }, [
    "Rebuilt the appointment booking flow in React and TypeScript, cutting failed bookings by 31%.",
    "Moved 60 screens to strict TypeScript in small releases, with no downtime for clinic staff.",
    "Set up Playwright checks for the ten busiest patient journeys, run on every pull request.",
    "Reduced the first page load from 4.1 to 1.8 seconds by splitting routes and resizing images.",
    "Ran weekly design reviews with two clinicians and turned their notes into small, testable changes.",
  ]);
  const tidemark = add("experience", { organisation: "Tidemark Logistics", role: "Junior Web Developer", start: "Jun 2021", end: "Feb 2023" }, [
    "Built the driver schedule view used by 240 drivers across six depots.",
    "Replaced a spreadsheet handover with a shared form that validates shipment data on entry.",
    "Wrote the component guide that three product teams still use for forms and tables.",
    "Fixed 85 keyboard and screen reader problems found in an outside accessibility audit.",
  ]);
  const library = add("experience", { organisation: "Eastmere University Library", role: "Student Web Assistant", start: "Sep 2019", end: "May 2021" }, [
    "Maintained the opening hours and room booking pages for four library buildings.",
    "Shortened the room booking form from eleven fields to five after watching students use it.",
  ]);
  const harbor = add("project", { name: "Harbor Timetable", tech: "Next.js, IndexedDB", url: "https://harbor.example.com" }, [
    "Offline ferry timetable that keeps working with no signal and syncs when back online.",
    "Keyboard-first route search, tested with NVDA and VoiceOver.",
  ]);
  const opsboard = add("project", { name: "Opsboard", tech: "React, WebSockets" }, [
    "Live incident board that shows who is working on what, with a readable audit trail.",
    "Handles 5,000 rows without dropped frames by drawing only what is on screen.",
  ]);
  const papertrail = add("project", { name: "Papertrail", tech: "TypeScript, Node.js" }, [
    "Command-line tool that turns folders of receipts into one tidy expense report.",
    "Covered the parser with 120 unit tests built from awkward, made-up receipts.",
  ]);
  const gridnotes = add("project", { name: "Gridnotes", tech: "Svelte, Canvas" }, [
    "Drawing tool for quick floor plans, with snapping, undo and image export.",
    "Kept drawing at 60 frames per second on a five-year-old tablet.",
  ]);
  const skills = (
    [
      ["Languages", ["TypeScript", "JavaScript", "HTML", "CSS", "SQL"]],
      ["Frameworks", ["React", "Next.js", "Node.js", "Tailwind CSS"]],
      ["Testing", ["Vitest", "Playwright", "Testing Library", "axe"]],
    ] as const
  ).flatMap(([group, names]) => names.map((name) => add("skill", { name, group }).id));
  const degree = add("education", { qualification: "BSc Computer Science", institution: "Eastmere University", start: "2018", end: "2021" });
  const access = add("certification", { name: "Web Accessibility Specialist", issuer: "Openfield Institute", year: "2024" });
  const cloud = add("certification", { name: "Cloud Foundations", issuer: "Northgate Academy", year: "2023" });

  const versions: AppState["versions"] = {};
  const build = (name: string, role: string, entries: { id: Id; bullets: Bullet[] }[], skip: string[] = []) => {
    const version = newVersion(name, role);
    for (const kind of LIST_KINDS) version.lists[kind] = entries.filter(({ id }) => items[id]?.kind === kind).map(({ id }) => id);
    version.lists.skill = skills;
    version.lists.education = [degree.id];
    for (const { id, bullets } of entries) if (bullets.length) version.bullets[id] = bullets.map((b) => b.id).filter((_, i) => !skip.includes(`${id}:${i}`));
    versions[version.id] = version;
    return version;
  };
  const northbeam = build("Northbeam", "Frontend Engineer", [fernway, tidemark, library, harbor, opsboard, papertrail, access, cloud], [`${fernway.id}:4`]);
  const rewritten = fernway.bullets[0];
  if (rewritten) northbeam.overrides[rewritten.id] = "Rebuilt the booking flow with accessible React components, cutting failed bookings by 31%.";
  build("Kestrel Bank", "React Developer", [fernway, tidemark, opsboard, papertrail, access], [`${fernway.id}:3`, `${tidemark.id}:2`]);
  build("Lumen Maps", "UI Engineer", [fernway, tidemark, gridnotes, harbor, access], [`${fernway.id}:2`, `${tidemark.id}:1`]);
  // Deliberately too long, to show the overflow warning.
  build("General", "Any web role", [fernway, tidemark, library, harbor, opsboard, papertrail, gridnotes, access, cloud]);
  return { items, versions };
}
