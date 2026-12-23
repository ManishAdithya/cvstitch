import { describe, expect, it } from "vitest";
import { browserKind, chooseNotice, NEW_MEMO, QUIET } from "@/domain/safety";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

describe("browser recognition", () => {
  it.each([
    [`${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, "safari"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15", "safari"],
    [`${IPHONE} Mobile/15E148 [LinkedInApp]/9.30`, "in-app"],
    [`${IPHONE} Mobile/15E148 Instagram 380.0`, "in-app"],
    [`${IPHONE} Mobile/15E148`, "in-app"],
    ["Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36", "in-app"],
    [`${IPHONE} CriOS/140.0.0.0 Mobile/15E148 Safari/604.1`, "other"],
    ["Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", "other"],
    [CHROME, "other"],
    [`${CHROME} Edg/140.0.0.0`, "other"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0", "other"],
  ])("%s", (agent, kind) => expect(browserKind(agent)).toBe(kind));
});

describe("which notice to show", () => {
  const now = 1_000 * QUIET;
  const base = { memo: NEW_MEMO, browser: "other", landing: false, hasResumes: true, inAppSeen: false, now } as const;
  const memo = (patch: object) => ({ ...NEW_MEMO, since: now - 1000, ...patch });

  it("reminds after many changes or after three days, and not before", () => {
    expect(chooseNotice(base)).toBeUndefined();
    expect(chooseNotice({ ...base, memo: memo({ changes: 19 }) })).toBeUndefined();
    expect(chooseNotice({ ...base, memo: memo({ changes: 20 }) })).toBe("backup");
    expect(chooseNotice({ ...base, memo: memo({ changes: 1, since: now - QUIET }) })).toBe("backup");
  });
  it("stays quiet after Not now, on the home page and without resumes", () => {
    expect(chooseNotice({ ...base, memo: memo({ changes: 99, quietUntil: now + 1 }) })).toBeUndefined();
    expect(chooseNotice({ ...base, memo: memo({ changes: 99 }), landing: true })).toBeUndefined();
    expect(chooseNotice({ ...base, memo: memo({ changes: 99 }), hasResumes: false })).toBeUndefined();
  });
  it("warns about in-app browsers first, even on the home page", () => {
    expect(chooseNotice({ ...base, browser: "in-app", landing: true, hasResumes: false })).toBe("in-app");
    expect(chooseNotice({ ...base, browser: "in-app", inAppSeen: true })).toBeUndefined();
    expect(chooseNotice({ ...base, browser: "safari" })).toBe("safari");
    expect(chooseNotice({ ...base, browser: "safari", memo: { ...NEW_MEMO, safariSeen: true } })).toBeUndefined();
  });
});
