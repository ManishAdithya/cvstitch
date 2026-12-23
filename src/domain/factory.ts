import { isOwn } from "./sections";
import { PROFILE_ID, SECTION_KINDS } from "./types";
import type { Bullet, Id, ListItem, ListKind, Profile, Version } from "./types";

export function newId(): Id {
  // getRandomValues also works on plain http (for example a phone on the local network),
  // where crypto.randomUUID is unavailable.
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

let lastStamp = 0;
/** Always increasing, so items created in the same millisecond keep their order. */
export function stamp(): number {
  lastStamp = Math.max(Date.now(), lastStamp + 1);
  return lastStamp;
}

export function newProfile(): Profile {
  return { id: PROFILE_ID, kind: "profile", createdAt: stamp(), name: "", headline: "", email: "", phone: "", location: "", summary: "", links: [] };
}

export function newItem(kind: ListKind): ListItem {
  const base = { id: newId(), createdAt: stamp() };
  if (isOwn(kind)) return { ...base, kind: "own", section: kind, title: "", detail: "", date: "", url: "" };
  switch (kind) {
    case "experience":
      return { ...base, kind, organisation: "", role: "", start: "", end: "" };
    case "project":
      return { ...base, kind, name: "", tech: "", url: "", website: "" };
    case "skill":
      return { ...base, kind, name: "", group: "" };
    case "education":
      return { ...base, kind, qualification: "", institution: "", start: "", end: "", detail: "" };
    case "certification":
      return { ...base, kind, name: "", issuer: "", year: "", url: "" };
  }
}

export function newBullet(parentId: Id, text = ""): Bullet {
  return { id: newId(), kind: "bullet", createdAt: stamp(), parentId, text };
}

export function newVersion(name: string, role: string): Version {
  const now = stamp();
  return {
    id: newId(),
    name,
    role,
    createdAt: now,
    updatedAt: now,
    showSummary: true,
    sectionOrder: [...SECTION_KINDS],
    lists: { experience: [], project: [], skill: [], education: [], certification: [] },
    bullets: {},
    overrides: {},
  };
}
