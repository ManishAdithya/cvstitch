export type Id = string;

/** Library items that a version can include directly, in its own order. */
export const LIST_KINDS = ["experience", "project", "skill", "education", "certification"] as const;
export type BuiltKind = (typeof LIST_KINDS)[number];
/** A section someone added to their library, such as Achievements. */
export type OwnKind = `own-${string}`;
export type ListKind = BuiltKind | OwnKind;

export const SECTION_KINDS = ["summary", ...LIST_KINDS] as const;
export type SectionKind = "summary" | ListKind;

interface Base {
  id: Id;
  createdAt: number;
  /** Set when an item was deleted while a version still used it, so it can be restored. */
  deletedAt?: number;
}

/** A field someone added themselves. */
export interface ExtraField {
  id: Id;
  label: string;
  value: string;
}

export interface ProfileLink {
  id: Id;
  label: string;
  url: string;
}

export interface Profile extends Base {
  kind: "profile";
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  links: ProfileLink[];
  extra?: ExtraField[];
}

export interface Experience extends Base {
  kind: "experience";
  organisation: string;
  role: string;
  start: string;
  end: string;
  /** Missing in jobs saved before it existed. */
  location?: string;
  extra?: ExtraField[];
}

export interface Project extends Base {
  kind: "project";
  name: string;
  tech: string;
  url: string;
  /** A second link, such as the live site. Missing in projects saved before it existed. */
  website?: string;
  /** When it was made. Missing in projects saved before it existed. */
  date?: string;
  extra?: ExtraField[];
}

export interface Skill extends Base {
  kind: "skill";
  name: string;
  group: string;
}

export interface Education extends Base {
  kind: "education";
  qualification: string;
  institution: string;
  start: string;
  end: string;
  detail: string;
  extra?: ExtraField[];
}

export interface Certification extends Base {
  kind: "certification";
  name: string;
  issuer: string;
  year: string;
  url: string;
  extra?: ExtraField[];
}

/** One entry in a section someone added. */
export interface Own extends Base {
  kind: "own";
  section: OwnKind;
  title: string;
  detail: string;
  date: string;
  url: string;
  extra?: ExtraField[];
}

export interface SectionSetting {
  kind: SectionKind;
  /** Empty for a built-in section that still has its usual name. */
  title: string;
  /** Removed from the library and the resumes. Its items are kept, so it can come back. */
  hidden?: boolean;
}

/** The library's sections, in order. Missing until someone changes them. */
export interface Settings extends Base {
  kind: "settings";
  sections: SectionSetting[];
}

export interface Bullet extends Base {
  kind: "bullet";
  /** The job, project or added entry this bullet belongs to. */
  parentId: Id;
  text: string;
}

export type ListItem = Experience | Project | Skill | Education | Certification | Own;
export type LibraryItem = Profile | Settings | ListItem | Bullet;

export interface Version {
  id: Id;
  name: string;
  role: string;
  createdAt: number;
  updatedAt: number;
  showSummary: boolean;
  sectionOrder: SectionKind[];
  /** Headings renamed for this resume. */
  titles?: Partial<Record<SectionKind, string>>;
  /** Space above each section heading, in points. */
  gap?: number;
  /** The job post this resume is compared with. */
  job?: string;
  /** Included items, in display order. */
  lists: Record<ListKind, Id[]>;
  /** Included bullets per experience or project, in display order. */
  bullets: Record<Id, Id[]>;
  /** Bullet ID to wording used only in this version. */
  overrides: Record<Id, string>;
}

export interface AppState {
  items: Record<Id, LibraryItem>;
  versions: Record<Id, Version>;
}

export const GAP = { min: 2, max: 20, usual: 12 } as const;
export const PROFILE_ID = "profile";
export const SETTINGS_ID = "settings";
export const EMPTY_STATE: AppState = { items: {}, versions: {} };
