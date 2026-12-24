# CVStitch

Keep one library of your experience and build a tailored, one-page resume from it for every job.

**Live site:** [cvstitch.vercel.app](https://cvstitch.vercel.app)

**The problem.** Each application needs a slightly different resume. Copying files means every correction has to be repeated in every copy. In CVStitch, resumes point to shared library items, so one fix reaches all of them, and any resume can still use its own wording.

**What it does**
- Builds each resume from one library, with a live A4 preview that says whether it fits on one page
- Imports an existing resume from a PDF, a `.tex` file or pasted text, with a check before anything is saved
- Compares a resume with a job post and points to library items that cover missing keywords
- Reorders sections, jobs, projects and bullets by dragging, in the lists or on the page
- Undoes and redoes every change
- Exports PDF, Word and LaTeX

There is no backend, account or AI service. Data stays in the browser's IndexedDB. The example person and work history are made up. Company names on the example resumes are only examples.

[![The demo video: a resume that fits on one page, in a world made of paper](public/demo.jpg)](https://cvstitch.vercel.app/#demo)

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
npm test               # data model, undo, keywords, imports, exports
npx playwright install chromium
npm run build          # browser tests use the production build
npm run test:e2e       # desktop, phone and accessibility
npm run test:perf      # typing speed, about one minute
```

## Architecture

```
src/domain/     Types, changes, undo history, resolved resume, keywords, import, exports. No React or browser storage.
src/storage/    IndexedDB reads and writes
src/state/      In-memory store and autosave
src/resume/     A4 template, its print styles, overflow measurement
src/features/   Landing, resumes, import, editor (with the link line), preview, library, backup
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
| One SVG line whose ends are read from the page | Calculating positions, or redrawing on every frame | Always matches the real layout, and works only when something scrolls, resizes or changes |
| About 150 lines of WebGL for the paper planes | three.js | It only has to draw a few folded sheets with one light and a shadow. A 3D library would be a much larger download |
| CSS animations and the browser's own animation API | Framer Motion | Everything here fits in a few small files, without another library |
| Tabs below 1200px | Squeezing three columns | The page stays readable. The hidden page keeps its layout, so the fit message is still right |
| Small custom store and IndexedDB code | Zustand and Dexie | Few dependencies, at the cost of maintaining and testing that code |
| Word files written by hand: a few XML files in an uncompressed zip | A docx library | About 150 lines for one layout, and nothing extra to download |
| Undo keeps earlier states | An inverse for every action | States share unchanged records, so 100 steps are cheap, and a new action gets undo for free |
| Keywords come from a word list, the person's own skills and capital-letter names | An AI service | Private, free and explainable. It misses skills it does not know |
| `pdfjs-dist` to read PDFs, loaded only when someone picks one | Writing a PDF reader, or uploading the file to a server | PDFs compress and re-encode their text, so a home-made reader would be unreliable. The file never leaves the browser |
| Hand-written import validation | A schema library | One file format, clear messages, and unknown fields are dropped |
| `@axe-core/playwright` (tests only) | Manual checks alone | Catches missing labels and poor contrast on every run |

**Preview and PDF.** Both render the same component with the same CSS. Blocks marked `data-block` never split across pages, and headings marked `data-keep` stay with their content. The overflow warning reads those same markers. Tests compare every line break on screen and in print layout, and check the PDF's page count, page size, links and fonts.

**The link line.** The selected library bullet and its line on the page carry the same ID. One SVG layer looks both up, reads their positions and draws between them. It hides if either end is scrolled out of its panel or missing from the page. It is decorative, so the same link is announced to screen readers and the line is highlighted.

**Motion.** Lines on the resume slide to their new places when something is added, removed or reordered. Overflow is measured from the real layout, so `Morph` wraps the preview: React runs the preview's measurement first, after any running movement is cancelled, and only then starts the animation. Typing never triggers it. Reduced motion turns every animation off.

**The paper plane.** Every crease of a classic paper plane passes through its nose. So `plane.ts` cuts the page into wedges around that point and turns them around the creases, which makes it a real folded sheet and not a separate model. The scroll position decides how far it is folded, and each frame moves part of the way there, so it feels smooth with any mouse or touchpad. Drawing stops while it is out of sight. With reduced motion it stays a plane and does not move. Without WebGL a plain picture of the resume is shown. The printed pages are pictures in `public/prints`; after changing the sample data or the template, make them again with `scripts/prints.mjs`.

**Library sections.** People can rename, reorder and remove every section, add their own (such as Achievements), and add their own fields to the profile and to entries. The list of sections is one record saved beside the items, so saving, undo, other tabs and backups treat it like everything else. Removing a section hides it and keeps its entries. An added section comes last on resumes that already exist. Backups now use format 2, and format 1 files still open.

**Backgrounds.** `Backdrop.tsx` draws the dots, the creases of an unfolded paper plane and its flight path as one SVG behind each section. It is not drawn while off screen, and stands still with reduced motion.

**No example data.** The app starts empty. The made-up person appears only on the landing page and in the tests. Earlier versions could load that person into the library, so the first visit after an update takes them out once, keeps anything the visitor wrote, and offers an undo.

**Demo video.** `scripts/film` makes it from code, with no video editor and no extra library. `capture.mjs` clicks through the real app and takes a picture after every step. `film.ts` describes a paper world as a function of time, `paper.ts` draws it with WebGL2 (every picture is ten moments blended together, which gives motion blur and soft shadows), `render.mjs` saves the pictures and `sound.py` makes the sound. It needs ffmpeg and Python with NumPy.

**Moving between sections.** On the landing page each section is laid over the last one in its own way, driven by scrolling with CSS alone. Browsers without scroll-driven animations, and people who ask for less motion, get plain sections.

**Landing page.** Its demos run the app's own reducer, template and overflow check on sample data held in memory. Nothing typed there is saved.

**Undo.** `history.ts` is pure. Quick typing in one field is one step, and so are changes made by one click. When another tab saves, the history is cleared, because going back would also remove that tab's work. Deleting something shows a message with Undo.

**Matching a job post.** `matchJob` reads the output of `resolveResume`, so it compares what is really on the page. Words that are also ordinary English, such as Go, React and Excel, only count with the right capitals or in a list. It shows a count of words, not a score, and says so.

**Importing a resume.** `parseResume` finds headings, then uses dates, bullet marks and common role and school words to sort the lines. It guesses, so every field can be corrected first, and lines it cannot place are listed instead of dropped. When both the entries and the points inside them have bullet marks, it tells them apart by the kind of mark or by the date at the end of the line. Sections the app does not know, such as Languages, become sections of their own. Skills are checked one group at a time, as text with commas.

**Importing a file.** Every file becomes plain text first, then goes through `parseResume`. A PDF only stores pieces of text at positions, so `pdfToText` rebuilds lines, joins wrapped ones, reads two columns one after the other (only when both have a section heading) and turns drawn dots into bullets. `latexToText` follows the file's own `\newcommand` definitions, knows the commands of common resume classes and keeps the text inside any other command. It has step and depth limits, so a broken file cannot hang the page.

**Dragging.** `useDragOrder` serves the library, the section list and the page. It moves the innermost thing under the pointer that has somewhere to go. It uses pointer events and only shows where that would land, so nothing is reordered or measured until the drop. The up and down buttons do the same from the keyboard. On a touch screen, dragging works from the handles in the list.

**Backup reminder.** It appears after 20 saves or three days without a backup, and only when a page opens or a PDF has been exported, so the page never jumps while someone is typing. The rules are one pure function, `chooseNotice`.

**Headings and spacing.** Both are optional fields on a resume, so data and backups saved before they existed still load.

## Measured performance

50 projects and 300 bullets, 100 key presses per run, production build, headless Chromium, Intel Core i5-12500H. Times run from the key press to the end of the frame that shows it, and exclude keyboard and monitor delay.

| Typing in | Speed | Key press: median | 95% within | Slowest | Preview updated: median | 95% within |
|---|---|---|---|---|---|---|
| Library bullet | Normal | 3 ms | 5 ms | 13 ms | not shown there | |
| Resume with 5 projects, 30 bullets | Normal | 18 ms | 21 ms | 22 ms | 18 ms | 85 ms |
| Resume with all 50 projects, 300 bullets | Normal | 21 ms | 28 ms | 32 ms | 22 ms | 90 ms |
| Library bullet | 4x slower | 15 ms | 28 ms | 59 ms | not shown there | |
| Resume with 5 projects, 30 bullets | 4x slower | 30 ms | 49 ms | 106 ms | 34 ms | 117 ms |
| Resume with all 50 projects, 300 bullets | 4x slower | 56 ms | 93 ms | 167 ms | 93 ms | 211 ms |

"4x slower" uses Chromium's processor throttling to imitate a weaker device. It is not a test on a real phone.

## Known limits

- Tested automatically in Chromium only. Firefox and Safari may break lines differently, so check the PDF there.
- The pages at the end of the landing page turn only in browsers with scroll-driven animations. Elsewhere they stay still.
- Accessibility was checked with axe and keyboard tests, not with a full screen reader session.
- In the print window, keep the paper at A4 and margins at Default. Changing them changes the PDF.
- Browsers can delete saved data: Safari after about a week of use without a visit, others when the device is nearly full. The app asks for permanent storage, reminds people to back up, and warns inside Safari and in-app browsers, but it cannot prevent the loss.
- In-app browsers and Safari are recognised by their user agent, so a new one can be missed.
- Data does not sync between devices. Clearing site data deletes it, so download backups.
- If two tabs edit the same item at the same moment, the last save wins.
- One resume template, and A4 only.
- Word and LaTeX files use other fonts and break lines differently, so check the length there. The Word file was checked in Word. The LaTeX file has not been compiled as part of the tests.
- Import reads PDF, `.tex` and pasted text, and works best with English headings. Unusual layouts need more correcting. Scanned PDFs have no text to read, and Word files have to be saved as PDF first.
- PDF import was tested with files made by Chromium and Word and with one made by LaTeX, not with ones made by design tools. Links inside bullets are not kept. A `.tex` file that is split into several files is read one file at a time.
- Undo lasts until the page is reloaded.
