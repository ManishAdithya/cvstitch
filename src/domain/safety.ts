/** What this browser remembers about backups. It is not part of the user's data. */
export interface SafetyMemo {
  /** Saves since the last backup, and when the first of them happened. */
  changes: number;
  since: number;
  /** Until when the backup reminder stays quiet. */
  quietUntil: number;
  safariSeen: boolean;
  /** When the browser was last asked to keep the data. */
  askedAt: number;
}
export const NEW_MEMO: SafetyMemo = { changes: 0, since: 0, quietUntil: 0, safariSeen: false, askedAt: 0 };

const DAY = 24 * 60 * 60 * 1000;
export const QUIET = 3 * DAY;
export const ASK_AGAIN = 7 * DAY;
const MANY_CHANGES = 20;

export type BrowserKind = "in-app" | "safari" | "other";
/** Apps such as LinkedIn and Instagram open links in a browser of their own, with its own storage. */
export function browserKind(agent: string): BrowserKind {
  if (/LinkedInApp|Instagram|FBAN|FBAV|FB_IAB|Twitter|Snapchat|MicroMessenger|\bLine\/|; wv\)/.test(agent)) return "in-app";
  if (/iPhone|iPad|iPod/.test(agent) && /AppleWebKit/.test(agent) && !/Safari\//.test(agent)) return "in-app";
  if (/Version\/[\d.]+.*Safari\//.test(agent) && !/Chrome|Chromium|Android/.test(agent)) return "safari";
  return "other";
}

export type Notice = "in-app" | "backup" | "safari";
interface Situation {
  memo: SafetyMemo;
  browser: BrowserKind;
  /** On the home page only the in-app warning is useful, because nothing has been made yet. */
  landing: boolean;
  hasResumes: boolean;
  inAppSeen: boolean;
  now: number;
}
/** The one message that matters most, or none. */
export function chooseNotice({ memo, browser, landing, hasResumes, inAppSeen, now }: Situation): Notice | undefined {
  if (browser === "in-app" && !inAppSeen) return "in-app";
  if (landing || !hasResumes) return undefined;
  if (memo.since && now >= memo.quietUntil && (memo.changes >= MANY_CHANGES || now - memo.since >= QUIET)) return "backup";
  if (browser === "safari" && !memo.safariSeen) return "safari";
  return undefined;
}
