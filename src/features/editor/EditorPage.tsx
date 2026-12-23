"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isBlank, itemTitle, liveItems } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { chosenIds, idsOf, listSections, sectionTitle } from "@/domain/sections";
import { DOCX_TYPE, toDocx } from "@/domain/toDocx";
import { toLatex } from "@/domain/toLatex";
import { PROFILE_ID } from "@/domain/types";
import type { AppState, Id, SectionKind, Version } from "@/domain/types";
import { Preview } from "@/features/preview/Preview";
import { linesText } from "@/resume/measureOverflow";
import type { Overflow } from "@/resume/measureOverflow";
import { Morph } from "@/resume/Morph";
import { Resume } from "@/resume/Resume";
import { dispatch, store, useApp } from "@/state/store";
import { Button, ButtonLink, Roll } from "@/ui/controls";
import { Dialog } from "@/ui/Dialog";
import { downloadFile, fileName } from "@/ui/download";
import { announce, focusLater } from "@/ui/focus";
import { Glide } from "@/ui/Glide";
import { Home } from "@/ui/icons";
import { Logo } from "@/ui/Logo";
import { Page, SaveNote } from "@/ui/Shell";
import type { DragType } from "@/ui/useDragOrder";
import { UndoButtons } from "@/ui/Undo";
import { LibraryPane } from "./LibraryPane";
import type { Tab } from "./LibraryPane";
import { SectionsPane } from "./SectionsPane";
import { Thread } from "./Thread";

const VIEWS = { library: "Library", preview: "Preview", sections: "Sections" } as const;
type View = keyof typeof VIEWS;

export function EditorPage() {
  const id = useSearchParams().get("v") ?? "";
  const exists = useApp((s) => Object.hasOwn(s.versions, id));
  if (exists) return <Editor key={id} versionId={id} />;
  return (
    <Page>
      <div className="px-5 pt-10 split:px-10">
        <h1 className="display text-[clamp(44px,8vw,80px)]">This resume isn&rsquo;t here</h1>
        <p className="mb-8 mt-6 text-[18px]">It may have been deleted, or created in another browser.</p>
        <ButtonLink href="/resumes">See my resumes</ButtonLink>
      </div>
    </Page>
  );
}

/** Opens the library where there is something to work on. */
function firstTab(state: AppState, versionId: Id): Tab {
  if (!state.items[PROFILE_ID]) return "profile";
  const version = state.versions[versionId];
  const kinds = listSections(state.items);
  return kinds.find((kind) => version && idsOf(version, kind).length) ?? kinds.find((kind) => liveItems(state.items, kind).length) ?? kinds[0] ?? "profile";
}

/** Tells screen reader users what the thread shows. */
function announceLink(version: Version, bulletId: Id) {
  const bullet = store.state.items[bulletId];
  if (bullet?.kind !== "bullet") return;
  const parent = store.state.items[bullet.parentId];
  const shown = version.bullets[bullet.parentId]?.includes(bulletId) && chosenIds(version).includes(bullet.parentId);
  announce(shown ? `Linked to its line on the page, under ${parent ? itemTitle(parent) : "its heading"}` : "This bullet is not on this resume");
}

function Editor({ versionId }: { versionId: Id }) {
  const version = useApp((s) => s.versions[versionId]);
  const [view, setView] = useState<View>("library");
  const [tab, setTab] = useState<Tab>(() => firstTab(store.state, versionId));
  const [selected, setSelected] = useState<Id>();
  const selectedNow = useRef<Id>(undefined);
  const [overflow, setOverflow] = useState<Overflow>();
  const [confirming, setConfirming] = useState(false);

  // Typing is drawn first. The page follows as soon as the browser has time, usually the next frame.
  const state = useDeferredValue(useApp((s) => s));
  const shown = state.versions[versionId];
  const doc = useMemo(() => shown && resolveResume(state, shown), [state, shown]);

  const name = version?.name ?? "";
  useEffect(() => {
    document.title = `${name} · CVStitch`;
  }, [name]);
  const file = fileName([doc?.name, name].filter(Boolean).join(" - "));
  usePdfName(file);

  const select = useCallback(
    (next: Id | undefined) => {
      const previous = selectedNow.current;
      selectedNow.current = next;
      setSelected(next);
      if (previous && previous !== next) {
        const old = store.state.items[previous];
        // An added bullet that was never written is not worth keeping.
        if (old?.kind === "bullet" && isBlank(old) && !store.state.versions[versionId]?.overrides[previous]) {
          if (!store.takeBack(previous)) {
            dispatch({ type: "version/removeReference", id: versionId, itemId: previous });
            dispatch({ type: "item/delete", id: previous });
          }
        } else if (!next) focusLater(`edit-${previous}`);
      }
      const latest = store.state.versions[versionId];
      if (next && latest) announceLink(latest, next);
    },
    [versionId],
  );
  const openTab = useCallback(
    (next: Tab) => {
      select(undefined);
      setTab(next);
    },
    [select],
  );

  if (!version || !doc) return null;
  const over = overflow?.lines ?? 0;
  const empty = !doc.name && !doc.contact.length && !doc.links.length && !doc.sections.length;
  const print = () => {
    setConfirming(false);
    void store.save();
    // Lets a closing dialog leave the page first: the print window blocks everything.
    setTimeout(() => window.print(), 50);
  };
  const download = (format: "docx" | "tex") => {
    const now = store.state.versions[versionId];
    if (!now) return;
    const latest = resolveResume(store.state, now);
    if (format === "docx") downloadFile(`${file}.docx`, toDocx(latest), DOCX_TYPE);
    else downloadFile(`${file}.tex`, toLatex(latest), "application/x-tex");
    announce(format === "docx" ? "Word file downloaded" : "LaTeX file downloaded");
  };
  /** Drag and drop, wherever it happened. */
  const place = (type: DragType, itemId: string, before: string | undefined) => {
    const item = state.items[itemId];
    if (type === "section") dispatch({ type: "version/placeSection", id: versionId, section: itemId as SectionKind, before: before as SectionKind | undefined });
    else if (item?.kind === "bullet") dispatch({ type: "version/placeBullet", id: versionId, parentId: item.parentId, bulletId: itemId, before });
    else dispatch({ type: "version/placeItem", id: versionId, itemId, before });
    announce(`${type === "section" ? sectionTitle(state.items, version, itemId as SectionKind) : item ? itemTitle(item).slice(0, 60) : "Item"} moved`);
  };
  const openSection = (kind: SectionKind) => {
    openTab(kind === "summary" ? "profile" : kind);
    setView("library");
  };
  const pane = (name: View) => (view === name ? "max-desk:appear" : "max-desk:hidden");

  return (
    <div data-editor="" className="bg-ground workbench flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="on-blue z-20 flex min-h-16 flex-none items-center gap-x-3 px-4 sm:gap-x-6 sm:px-6">
        <Logo className="max-sm:hidden" />
        <nav aria-label="Main" className="max-sm:-ml-3">
          <Glide className="flex items-center whitespace-nowrap text-[15px] font-semibold">
          <Link href="/" className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full sm:px-3.5" data-glide="">
            <Home size={17} />
            <span className="max-sm:sr-only"><Roll>Home</Roll></span>
          </Link>
          <Link href="/resumes" data-glide="" className="flex min-h-11 items-center rounded-full px-2 sm:px-3.5">
            <Roll>My resumes</Roll>
          </Link>
          </Glide>
        </nav>
        <div className="flex min-w-0 flex-1 items-baseline gap-3 sm:border-l sm:border-white/25 sm:pl-6">
          <h1 className="heading truncate text-[17px] sm:text-[19px]" title={name}>
            {name}
          </h1>
          <p className="truncate text-[15px] text-mist max-sm:hidden">{version.role}</p>
        </div>
        <span className="flex items-center gap-4 max-desk:hidden">
          <UndoButtons />
          <SaveNote />
        </span>
        <Button tone="light" className="whitespace-nowrap max-sm:px-3.5" onClick={() => (over ? setConfirming(true) : print())}>
          Export PDF
        </Button>
      </header>

      <main id="main" tabIndex={-1} className="relative min-h-0 flex-1 outline-none desk:grid desk:grid-cols-[400px_minmax(0,1fr)_260px]">
        <section aria-label="Library" data-thread-scroll="" className={`on-light scroll relative h-full overflow-y-auto desk:enter-left ${pane("library")}`}>
          <LibraryPane version={version} state={state} doc={doc} tab={tab} onTab={openTab} selected={selected} onSelect={select} onPlace={place} />
        </section>
        {/* Hidden on a phone, the page keeps its layout, so overflow is still measured while editing. */}
        <aside aria-label="Resume preview" className={`relative h-full min-h-0 ${view === "preview" ? "max-desk:appear" : "max-desk:invisible max-desk:absolute max-desk:inset-0 max-desk:-z-10"}`}>
          <Morph doc={doc} className="h-full desk:enter-page">
            <Preview doc={doc} active={selected} onOverflow={setOverflow} onPlace={place} />
          </Morph>
          {empty && <p className="absolute inset-x-0 top-1/4 mx-auto max-w-[24ch] text-center text-[17px] text-ink">Add your name in the library, then choose what to include.</p>}
        </aside>
        <section aria-label="Sections" className={`on-dark scroll h-full overflow-y-auto p-5 desk:enter-right ${pane("sections")}`}>
          <SectionsPane version={version} overflow={overflow} onOpen={openSection} onPlace={place} onDownload={download} />
        </section>
      </main>

      <div className="on-dark z-20 flex-none desk:hidden">
        <div className={`flex min-h-11 items-center justify-between gap-4 px-4 ${over ? "on-light" : ""}`}>
          <p role="status" className="text-[16px] font-bold">
            {over ? linesText(over) : "Fits on one page"}
          </p>
          <span className="flex items-center gap-2">
            <SaveNote />
            <UndoButtons />
          </span>
        </div>
        <div className="relative grid grid-cols-3" role="group" aria-label="View">
          <span aria-hidden="true" className="absolute left-0 top-0 h-[3px] w-1/3 bg-paper transition-transform duration-300 ease-settle" style={{ transform: `translateX(${Object.keys(VIEWS).indexOf(view) * 100}%)` }} />
          {(Object.keys(VIEWS) as View[]).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              className={`min-h-14 text-[15px] font-semibold outline-offset-[-6px] transition-colors ${view === option ? "text-paper" : "text-mist"}`}
              onClick={() => setView(option)}
            >
              {VIEWS[option]}
            </button>
          ))}
        </div>
      </div>

      {selected && <Thread key={selected} bulletId={selected} revision={doc} />}
      {confirming && (
        <Dialog
          title="This runs past one page"
          onClose={() => setConfirming(false)}
          actions={
            <>
              <Button onClick={() => setConfirming(false)}>Keep editing</Button>
              <Button tone="line" onClick={print}>
                Export anyway
              </Button>
            </>
          }
        >
          <p>It is {linesText(over)}, so the PDF will have more than one page.</p>
        </Dialog>
      )}
      {createPortal(
        <div className="print-root">
          <Resume doc={doc} />
        </div>,
        document.body,
      )}
    </div>
  );
}

/** Browsers suggest the page title as the PDF file name. */
function usePdfName(fileName: string) {
  useEffect(() => {
    let title = "";
    const before = () => {
      title = document.title;
      document.title = fileName;
    };
    const after = () => {
      if (title) document.title = title;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [fileName]);
}
