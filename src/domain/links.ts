const SAFE = new Set(["http:", "https:", "mailto:"]);

/** Turns typed text into a safe link target, or undefined when it cannot be one. */
export function safeHref(value: string): string | undefined {
  const text = value.trim();
  if (!text || /\s/.test(text)) return undefined;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(candidate);
    if (!SAFE.has(url.protocol)) return undefined;
    if (url.protocol !== "mailto:" && !url.hostname.includes(".")) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export const mailHref = (email: string) => (/^[^\s@]+@[^\s@]+$/.test(email.trim()) ? `mailto:${email.trim()}` : undefined);

export const displayUrl = (url: string) => url.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
