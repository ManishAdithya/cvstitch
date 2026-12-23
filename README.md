# CVStitch

Keep one library of your experience and build a tailored, one-page resume from it for every job.

**Live site:** [cvstitch.vercel.app](https://cvstitch.vercel.app)

**The problem.** Each application needs a slightly different resume. Copying files means every correction has to be repeated in every copy. In CVStitch, resumes point to shared library items, so one fix reaches all of them, and any resume can still use its own wording.

There is no backend, account or AI service. Data stays in the browser's IndexedDB. The sample person and work history are made up. Company names on the sample resumes are only examples.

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
src/features/   Landing, resumes, editor (with the thread), preview, library, backup
src/ui/         Shared controls, animated lists and motion helpers
tests/          unit, e2e, performance
```

1. A screen dispatches an action. `applyAction` returns new state and leaves unchanged records untouched.
2. Components subscribe to the slice they show, so a keystroke re-renders only what it affects.
3. Clicks are saved at once and typing after a 250 ms pause, each in one transaction. Closing the page saves whatever is waiting.
4. `resolveResume` combines a version with the library into plain content, which the template draws.

## Key decisions

| Chosen | Alternative | Why |
|---|---|---|
| Versions store item IDs and overrides | Copy items into each version | An edit reaches every resume, and a reset only removes the override |
| Deleted items stay restorable while a version uses them | Delete everywhere at once | A resume never loses content without an explanation |
| Browser print | A PDF library | Real text, real links and a single template. The user goes through the print window |
| Preview scaled with a CSS transform | Smaller font sizes on screen | A transform cannot change line breaks |
| Measure rendered lines | Estimate from character counts | Correct for wrapping, fonts and long words |
| Fixed-weight Source Serif 4 files, kept in the repo | The variable font from Google Fonts | Chromium embeds a variable font as Type 3, which some parsers read badly |
| One SVG thread whose ends are read from the page | Calculating positions, or redrawing on every frame | Always matches the real layout, and works only when something scrolls, resizes or changes |
| CSS animations and the browser's own animation API | Framer Motion | Everything here fits in a few small files, without another library |
| Tabs below 1200px | Squeezing three columns | The page stays readable. The hidden page keeps its layout, so the fit message is still right |
| Small custom store and IndexedDB code | Zustand and Dexie | Few dependencies, at the cost of maintaining and testing that code |
| Hand-written import validation | A schema library | One file format, clear messages, and unknown fields are dropped |
| `@axe-core/playwright` (tests only) | Manual checks alone | Catches missing labels and poor contrast on every run |

**Preview and PDF.** Both render the same component with the same CSS. Blocks marked `data-block` never split across pages, and headings marked `data-keep` stay with their content. The overflow warning reads those same markers. Tests compare every line break on screen and in print layout, and check the PDF's page count, page size, links and fonts.

**The thread.** The selected library bullet and its line on the page carry the same ID. One SVG layer looks both up, reads their positions and draws between them. It hides if either end is scrolled out of its panel or missing from the page. It is decorative, so the same link is announced to screen readers and the line is highlighted.

**Motion.** Lines on the resume slide to their new places when something is added, removed or reordered. Overflow is measured from the real layout, so `Morph` wraps the preview: React runs the preview's measurement first, after any running movement is cancelled, and only then starts the animation. Typing never triggers it. Reduced motion turns every animation off.

**Landing page.** Its demos run the app's own reducer, template and overflow check on sample data held in memory. Nothing typed there is saved.

**Dragging sections.** `useDragOrder` serves both the section list and the page. It uses pointer events and only shows where the section would land, so nothing is reordered or measured until the drop. The up and down buttons do the same from the keyboard. On a touch screen, dragging works from the handles in the list.

**Backup reminder.** It appears after 20 saves or three days without a backup, and only when a page opens or a PDF has been exported, so the page never jumps while someone is typing. The rules are one pure function, `chooseNotice`.

**Headings and spacing.** Both are optional fields on a resume, so data and backups saved before they existed still load.

**Later features.** All changes pass through one pure function, which suits undo. `.tex` export and keyword matching can read the output of `resolveResume`.

## Measured performance

50 projects and 300 bullets, 100 key presses per run, production build, headless Chromium, Intel Core i5-12500H. Times run from the key press to the end of the frame that shows it, and exclude keyboard and monitor delay.

| Typing in | Speed | Key press: median | 95% within | Slowest | Preview updated: median | 95% within |
|---|---|---|---|---|---|---|
| Library bullet | Normal | 2 ms | 4 ms | 5 ms | not shown there | |
| Resume with 5 projects, 30 bullets | Normal | 13 ms | 19 ms | 28 ms | 14 ms | 78 ms |
| Resume with all 50 projects, 300 bullets | Normal | 15 ms | 21 ms | 22 ms | 16 ms | 81 ms |
| Library bullet | 4x slower | 11 ms | 17 ms | 20 ms | not shown there | |
| Resume with 5 projects, 30 bullets | 4x slower | 22 ms | 28 ms | 46 ms | 24 ms | 90 ms |
| Resume with all 50 projects, 300 bullets | 4x slower | 35 ms | 55 ms | 76 ms | 38 ms | 118 ms |

"4x slower" uses Chromium's processor throttling to imitate a weaker device. It is not a test on a real phone.

## Known limits

- Tested automatically in Chromium only. Firefox and Safari may break lines differently, so check the PDF there.
- The scissors on the landing page move only in browsers with scroll-driven animations. Elsewhere they stay still.
- Accessibility was checked with axe and keyboard tests, not with a full screen reader session.
- In the print window, keep the paper at A4 and margins at Default. Changing them changes the PDF.
- Browsers can delete saved data: Safari after about a week of use without a visit, others when the device is nearly full. The app asks for permanent storage, reminds people to back up, and warns inside Safari and in-app browsers, but it cannot prevent the loss.
- In-app browsers and Safari are recognised by their user agent, so a new one can be missed.
- Data does not sync between devices. Clearing site data deletes it, so download backups.
- If two tabs edit the same item at the same moment, the last save wins.
- One resume template, and A4 only.
- A resume card's fabric follows its position in the list, so deleting a resume can change the colour of later ones.
- Not in version 1: dragging items inside a section, undo, `.tex` export and keyword matching.
