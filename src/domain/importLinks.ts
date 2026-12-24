import { displayUrl, safeHref } from "./links";

/**
 * Files keep a link's address apart from its text. While a file is read, links are kept inside
 * these marks, because whether the address is worth writing out depends on the finished line.
 */
export const markLink = (text: string, url: string) => `\u0001${text}\u0002${url}\u0003`;
const MARKED = /\u0001([^\u0001-\u0003]*)\u0002([^\u0001-\u0003]*)\u0003/g;
const STRAY = /[\u0001-\u0003]/g;

/** Text that only says "there is a link here". */
const GENERIC = /^(?:(?:view|see|visit|open|my)?\s*(?:the\s+)?(?:linked\s?in|git\s?hub|git\s?lab|leet\s?code|kaggle|behance|dribbble|medium|portfolio|web\s?site|homepage|profile|link|url|live(?: demo| site| link)?|site|demo|code|source(?: code)?|repo(?:sitory)?|project|app|credential|certificate|here|e-?mail|mail|phone|mobile)?)$/i;
/** A person's own page, where the text is often just their user name. */
const OWN_PAGE = /^(?:https?:\/\/)?(?:[\w-]+\.)*(?:linkedin\.com\/in|github\.com|gitlab\.com|leetcode\.com(?:\/u)?|kaggle\.com)\/[^/]+\/?$/i;
const labelOf = (text: string) => text.replace(/^[^\p{L}\p{N}+(]+/u, "").trim();
const LOOKS_LIKE_URL = /^(?:https?:\/\/|www\.)|^[\w-]+(?:\.[\w-]+)+(?:\/|$)/i;

/** Characters that end an address in plain text are escaped, so the parser reads all of it. */
const plainUrl = (url: string) => url.replace(/[\s|,;)]/g, (char) => (char === ")" ? "%29" : encodeURIComponent(char)));

function writeLink(text: string, url: string, inSentence: boolean, alone: boolean): string {
  const label = labelOf(text);
  const address = /^mailto:([^?]*)/i.exec(url)?.[1] ?? /^(?:tel|callto):(.*)/i.exec(url)?.[1];
  // An email address or phone number that is already readable is left as it was written.
  if (address !== undefined) {
    const readable = /^mailto:/i.test(url) ? text.includes("@") : text.replace(/\D/g, "").length >= 8;
    if (readable || inSentence) return text;
    try {
      return decodeURIComponent(address);
    } catch {
      return address;
    }
  }
  if (inSentence || !safeHref(url) || !/^https?:/i.test(url)) return text;
  if (GENERIC.test(label) || LOOKS_LIKE_URL.test(label) || displayUrl(url) === displayUrl(label) || (!/\s/.test(label) && OWN_PAGE.test(url))) return `${plainUrl(url)} `;
  return alone ? `${plainUrl(url)} ` : `${text}\t${plainUrl(url)} `;
}

/** Writes a finished line. Bullets and long sentences keep only the words, headings also get the address. In the
 * contact lines at the top the address is enough, unless the whole line is a link, which may be the name. */
export function writeLinks(line: string, bullet: boolean, top = false): string {
  const words = line.replace(MARKED, "$1").replace(STRAY, "");
  return line.replace(MARKED, (_, text: string, url: string) => writeLink(text, url, bullet || (words.length > 100 && !GENERIC.test(labelOf(text))), top && words.trim() !== text.trim())).replace(STRAY, "");
}
