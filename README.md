# CVStitch

Keep one library of your experience and build a tailored, one-page resume from it for every job.

**Live site:** [cvstitch.vercel.app](https://cvstitch.vercel.app)

**The problem.** Each application needs a slightly different resume. Copying files means every correction has to be repeated in every copy. In CVStitch, resumes point to shared library items, so one fix reaches all of them, and any resume can still use its own wording.

There is no backend, account or AI service. Data stays in the browser's IndexedDB. All sample data is made up.

## Run it

Needs Node.js 20.9 or newer. The first build downloads the fonts, so it needs a connection.

```
npm install
npm run dev
```

## Test it

```
npm run typecheck
npm run lint
npm test               # data model, overrides, import validation
npx playwright install chromium
npm run build          # browser tests use the production build
npm run test:e2e       # desktop, phone and accessibility
npm run test:perf      # typing speed, about one minute
```

## Architecture

```
src/domain/     Types, changes, resolved resume, import validation. No React or browser storage.
src/storage/    IndexedDB reads and writes
src/state/      In-memory store and autosave
src/resume/     A4 template, its print styles, overflow measurement
src/features/   Library, versions, preview, backup
src/ui/         Shared controls
tests/          unit, e2e, performance
```

1. A screen dispatches an action. `applyAction` returns new state and leaves unchanged records untouched.
2. Components subscribe to the slice they show, so a keystroke re-renders only what it affects.
3. After 250 ms, changed records are written in one transaction. Closing or reloading the page saves at once.
4. `resolveResume` combines a version with the library into plain content, which the template draws.

## Key decisions

| Chosen | Alternative | Why |
|---|---|---|
| Versions store item IDs and overrides | Copy items into each version | An edit reaches every resume, and a reset only removes the override |
| Deleted items stay restorable while a version uses them | Delete everywhere at once | A resume never loses content without an explanation |
| Browser print | A PDF library | Real text, real links and a single template. The user goes through the print window |
| Preview scaled with a CSS transform | Smaller font sizes on screen | A transform cannot change line breaks |
| Measure rendered lines | Estimate from character counts | Correct for wrapping, fonts and long words |
| A static resume font (Carlito) | A variable font | Chromium embedded the variable font as Type 3, which some parsers read badly |
| Small custom store and IndexedDB code | Zustand and Dexie | Few dependencies, at the cost of maintaining and testing that code |
| Hand-written import validation | A schema library | One file format, clear messages, and unknown fields are dropped |
| `@axe-core/playwright` (tests only) | Manual checks alone | Catches missing labels and poor contrast on every run |

**Preview and PDF.** Both render the same component with the same CSS. Blocks marked `data-block` never split across pages, and headings marked `data-keep` stay with their content. The overflow warning reads those same markers. Tests compare every line break on screen and in print layout, and check the PDF's page count, page size, links and fonts.

**Later features.** Order is stored as lists, which suits drag and drop. All changes pass through one pure function, which suits undo. `.tex` export and keyword matching can read the output of `resolveResume`.

## Measured performance

50 projects and 300 bullets, 100 key presses per run, production build, headless Chromium, Intel Core i5-12500H. Times run from the key press to the end of the frame that shows it, and exclude keyboard and monitor delay.

| Typing in | Speed | Key press: median | 95% within | Slowest | Preview updated: median | 95% within |
|---|---|---|---|---|---|---|
| Library bullet | Normal | 4 ms | 5 ms | 6 ms | not shown there | |
| Resume with 5 projects, 30 bullets | Normal | 4 ms | 14 ms | 19 ms | 5 ms | 68 ms |
| Resume with all 50 projects, 300 bullets | Normal | 17 ms | 26 ms | 29 ms | 18 ms | 82 ms |
| Library bullet | 4x slower | 29 ms | 45 ms | 70 ms | not shown there | |
| Resume with 5 projects, 30 bullets | 4x slower | 30 ms | 53 ms | 94 ms | 32 ms | 107 ms |
| Resume with all 50 projects, 300 bullets | 4x slower | 45 ms | 124 ms | 183 ms | 61 ms | 181 ms |

"4x slower" uses Chromium's processor throttling to imitate a weaker device. It is not a test on a real phone.

## Known limits

- Tested automatically in Chromium only. Firefox and Safari may break lines differently, so check the PDF there.
- Accessibility was checked with axe and keyboard tests, not with a full screen reader session.
- In the print window, keep the paper at A4 and margins at Default. Changing them changes the PDF.
- Data does not sync between devices. Clearing site data deletes it, so download backups.
- If two tabs edit the same item at the same moment, the last save wins.
- One resume template, and A4 only.
- Not in version 1: drag and drop, undo, `.tex` export and keyword matching.
