"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { newId } from "@/domain/factory";
import { bulletCount, liveBullets } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { LIST_KINDS } from "@/domain/types";
import type { AppState, Id, Version } from "@/domain/types";
import { Preview } from "@/features/preview/Preview";
import { linesText } from "@/resume/measureOverflow";
import type { Overflow } from "@/resume/measureOverflow";
import { Resume } from "@/resume/Resume";
import { dispatch, store, useApp } from "@/state/store";
import { Button, ButtonLink, TextButton } from "@/ui/controls";
import { Dialog } from "@/ui/Dialog";
import { SaveNote, Shell } from "@/ui/Shell";
import { SectionBlock } from "./SectionBlock";
import { DeleteVersionDialog, VersionDialog } from "./VersionDialogs";

type View = "edit" | "preview";

function bulletsInUse(state: AppState, versionId: Id): number {
  const version = state.versions[versionId];
  if (!version) return 0;
  let total = 0;
  for (const kind of LIST_KINDS)
    for (const id of version.lists[kind]) {
      const live = liveBullets(state.items, id);
      total += (version.bullets[id] ?? []).filter((bulletId) => live.some((b) => b.id === bulletId)).length;
    }
  return total;
}

export function EditorPage() {
  const id = useSearchParams().get("v") ?? "";
  const exists = useApp((s) => Object.hasOwn(s.versions, id));
  if (exists) return <Editor key={id} versionId={id} />;
  return (
    <Shell asideLabel="Resume preview" aside={null}>
      <h1 className="display pt-6 text-[clamp(44px,12cqw,84px)]">This resume isn&rsquo;t here</h1>
      <p className="mb-8 mt-6 text-[18px]">It may have been deleted, or created in another browser.</p>
      <ButtonLink href="/">See all versions</ButtonLink>
    </Shell>
  );
}

function Editor({ versionId }: { versionId: Id }) {
  const router = useRouter();
  const version = useApp((s) => s.versions[versionId]);
  const inUse = useApp((s) => bulletsInUse(s, versionId));
  const total = useApp((s) => bulletCount(s.items));
  const [view, setView] = useState<View>("edit");
  const [overflow, setOverflow] = useState<Overflow>();
  const [dialog, setDialog] = useState<"rename" | "delete" | "export">();
  const name = version?.name ?? "";
  useEffect(() => {
    document.title = `${name} · CVStitch`;
  }, [name]);
  if (!version) return null;

  const over = overflow?.lines ?? 0;
  const print = () => {
    setDialog(undefined);
    void store.save();
    // Lets a closing dialog leave the page first: the print window blocks everything.
    setTimeout(() => window.print(), 50);
  };

  return (
    <>
      <Shell show={view === "edit" ? "main" : "aside"} asideLabel="Resume preview" aside={<PreviewPane versionId={versionId} overflow={over} onOverflow={setOverflow} onExport={() => (over ? setDialog("export") : print())} />}>
        <h1 className="display" style={{ fontSize: titleSize(name) }}>
          {name}
        </h1>
        <div className="mb-7 mt-5 flex flex-wrap items-center gap-x-7 gap-y-1">
          {version.role && <p className="font-semibold">{version.role}</p>}
          <p className="text-mute">
            {inUse} of {total} bullets in use
          </p>
          <div className="flex gap-6 @2xl:ml-auto">
            <TextButton onClick={() => setDialog("rename")}>Rename</TextButton>
            <TextButton
              onClick={() => {
                const copyId = newId();
                dispatch({ type: "version/duplicate", id: versionId, newId: copyId, name: `${name} copy` });
                router.push(`/edit?v=${copyId}`);
              }}
            >
              Duplicate
            </TextButton>
            <TextButton onClick={() => setDialog("delete")}>Delete</TextButton>
          </div>
        </div>
        {version.sectionOrder.map((kind, index) => (
          <SectionBlock key={kind} versionId={versionId} kind={kind} index={index} count={version.sectionOrder.length} />
        ))}
      </Shell>
      <ViewSwitch view={view} onChange={setView} overflow={over} />
      {dialog === "rename" && <VersionDialog version={version} onClose={() => setDialog(undefined)} />}
      {dialog === "delete" && <DeleteVersionDialog version={version} onClose={() => setDialog(undefined)} onDeleted={() => router.push("/")} />}
      {dialog === "export" && (
        <Dialog
          title="This runs past one page"
          onClose={() => setDialog(undefined)}
          actions={
            <>
              <Button onClick={() => setDialog(undefined)}>Keep editing</Button>
              <Button tone="line" onClick={print}>
                Export anyway
              </Button>
            </>
          }
        >
          <p>{linesText(over)}. The PDF will have more than one page.</p>
        </Dialog>
      )}
    </>
  );
}

/** Long names get smaller type so they stay readable instead of filling the screen. */
function titleSize(name: string): string {
  const longestWord = Math.max(1, ...name.split(/\s+/).map((word) => word.length));
  const cap = name.length > 40 ? 44 : name.length > 22 ? 64 : name.length > 12 ? 88 : 126;
  return `clamp(30px, ${(168 / longestWord).toFixed(1)}cqw, ${cap}px)`;
}

function ViewSwitch({ view, onChange, overflow }: { view: View; onChange: (view: View) => void; overflow: number }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-edge bg-night text-paper split:hidden" role="group" aria-label="View">
      {overflow > 0 && view === "edit" && <p className="bg-[#f6dedb] px-5 py-2 text-[15px] font-semibold text-[#7d1812]">{linesText(overflow)}</p>}
      <div className="grid grid-cols-2">
        {(["edit", "preview"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            className={`min-h-14 text-[16px] font-semibold outline-offset-[-6px] ${view === option ? "bg-paper text-ink" : "text-fog"}`}
            onClick={() => {
              onChange(option);
              window.scrollTo(0, 0);
            }}
          >
            {option === "edit" ? "Edit" : "Preview"}
          </button>
        ))}
      </div>
    </div>
  );
}

interface PaneProps {
  versionId: Id;
  overflow: number;
  onOverflow: (overflow: Overflow) => void;
  onExport: () => void;
}

function PreviewPane({ versionId, overflow, onOverflow, onExport }: PaneProps) {
  const current = useApp((s) => s);
  // Typing is drawn first. The page follows as soon as the browser has time, usually the next frame.
  const state = useDeferredValue(current);
  const version: Version | undefined = state.versions[versionId];
  const doc = useMemo(() => version && resolveResume(state, version), [state, version]);
  const fileName = [doc?.name, version?.name].filter(Boolean).join(" - ") || "Resume";

  useEffect(() => {
    // Browsers suggest the page title as the PDF file name.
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

  if (!doc) return null;
  const empty = !doc.name && !doc.contact.length && !doc.sections.length;
  return (
    <div className="flex h-full flex-col max-split:pb-20">
      <div className="flex min-h-[76px] items-center justify-between gap-4 px-5 split:px-10">
        <SaveNote />
        <Button tone="light" onClick={onExport}>
          Export PDF
        </Button>
      </div>
      <div className="relative min-h-0 flex-1 px-5 split:px-10">
        <Preview doc={doc} onOverflow={onOverflow} />
        {empty && <p className="absolute inset-x-0 top-1/4 px-16 text-center text-[17px] text-mute">Add your name in the library, then choose what to include.</p>}
      </div>
      <div className="flex min-h-[76px] items-center px-5 split:px-10" role="status">
        {overflow > 0 ? (
          <p>
            <span className="display-small block text-[22px]">{linesText(overflow)}</span>
            <span className="text-[15px] text-fog">Shorten or switch off a bullet to fit.</span>
          </p>
        ) : (
          <p className="text-[15px] text-fog">Fits on one page</p>
        )}
      </div>
      {createPortal(
        <div className="print-root">
          <Resume doc={doc} />
        </div>,
        document.body,
      )}
    </div>
  );
}
