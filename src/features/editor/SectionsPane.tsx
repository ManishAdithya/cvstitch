"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { newId } from "@/domain/factory";
import { idsOf, libraryTitle, sectionOrder, sectionTitle } from "@/domain/sections";
import { GAP } from "@/domain/types";
import type { SectionKind, Version } from "@/domain/types";
import { DeleteVersionDialog, VersionDialog } from "@/features/resumes/ResumeDialogs";
import { linesText } from "@/resume/measureOverflow";
import type { Overflow } from "@/resume/measureOverflow";
import { dispatch, useApp } from "@/state/store";
import { DropLine, Grip, MoveButtons, TextButton } from "@/ui/controls";
import { focusLater } from "@/ui/focus";
import { Pencil } from "@/ui/icons";
import { Reorder } from "@/ui/Reorder";
import { useDragOrder } from "@/ui/useDragOrder";
import type { DragType } from "@/ui/useDragOrder";

export function FitMessage({ overflow }: { overflow?: Overflow }) {
  if (!overflow) return <p className="text-mist">Measuring</p>;
  if (!overflow.lines)
    return (
      <>
        <p key="fits" className="display pop w-fit text-[52px]">
          Fits
        </p>
        <p className="mt-2 text-[15px] text-mist">On one page, with {overflow.spare} mm to spare.</p>
      </>
    );
  return (
    <div key="over" className="on-light pop -mx-2 rounded-[5px] p-4">
      <p className="display text-[36px]">{linesText(overflow.lines)}</p>
      <p className="mt-2 text-[15px]">Shorten or untick something to fit one page.</p>
    </div>
  );
}

interface PaneProps {
  version: Version;
  overflow?: Overflow;
  onOpen: (kind: SectionKind) => void;
  onPlace: (type: DragType, id: string, before: string | undefined) => void;
  onDownload: (format: "docx" | "tex") => void;
}

/** The narrow right panel: does it fit, and in what order do the sections come? */
export function SectionsPane({ version, overflow, onOpen, onPlace, onDownload }: PaneProps) {
  const router = useRouter();
  const items = useApp((s) => s.items);
  const order = sectionOrder(items, version);
  const { drag, handlers } = useDragOrder(onPlace);
  const [renaming, setRenaming] = useState<SectionKind>();
  const [dialog, setDialog] = useState<"rename" | "delete">();
  const used = (kind: SectionKind) => (kind === "summary" ? (version.showSummary ? "Shown" : "Hidden") : idsOf(version, kind).length ? `${idsOf(version, kind).length} chosen` : "Nothing chosen");
  return (
    <>
      <div role="status" className="max-desk:hidden">
        <FitMessage overflow={overflow} />
      </div>
      <h2 className="heading text-[17px] desk:mt-8">Sections</h2>
      <p className="mb-2 mt-1 text-[14px] text-mist">
        Drag to reorder<span className="max-desk:hidden">. On the page you can also drag jobs, projects and bullets</span>.
      </p>
      <div className={`relative select-none ${drag ? "arranging" : ""}`} {...handlers}>
        <Reorder order={order.join()}>
          {order.map((kind, index) => {
            const title = sectionTitle(items, version, kind);
            const held = drag?.id === kind;
            return (
              <li
                key={kind}
                data-flip={kind}
                data-section={kind}
                data-drag="section"
                data-drag-id={kind}
                className={`border-b border-edge py-1.5 ${held ? "relative z-[2] rounded-[4px] bg-edge shadow-[0_10px_24px_rgb(0_0_0/0.5)]" : "transition-transform duration-200"}`}
                style={held ? { transform: `translateY(${drag.by}px)` } : undefined}
              >
                <div className="flex cursor-(--cursor-move) items-center">
                  <Grip className="-ml-2 w-7 text-mist" />
                  <button type="button" onClick={() => onOpen(kind)} className="group min-h-11 min-w-0 flex-1 rounded-[4px] text-left">
                    <span className="block text-[15px] font-semibold leading-tight underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{title}</span>
                    <span className="block text-[14px] text-mist">{used(kind)}</span>
                  </button>
                  <button
                    type="button"
                    id={`rename-${kind}`}
                    aria-label={`Edit ${title} heading`}
                    title="Edit heading"
                    aria-expanded={renaming === kind}
                    className="grid size-11 flex-none place-items-center rounded-[4px] transition-colors hover:bg-current/12 desk:size-7"
                    onClick={() => setRenaming(renaming === kind ? undefined : kind)}
                  >
                    <Pencil />
                  </button>
                  <MoveButtons id={`section-${kind}`} name={`${title} section`} index={index} count={order.length} onMove={(direction) => dispatch({ type: "version/moveSection", id: version.id, section: kind, direction })} />
                </div>
                {renaming === kind && (
                  <HeadingField
                    version={version}
                    kind={kind}
                    onClose={() => {
                      setRenaming(undefined);
                      focusLater(`rename-${kind}`);
                    }}
                  />
                )}
              </li>
            );
          })}
        </Reorder>
        {drag && <DropLine at={drag.line} />}
      </div>
      <GapField version={version} />
      <h2 className="heading mt-6 text-[17px]">Other formats</h2>
      <p className="mt-1 text-[14px] text-mist">To edit it somewhere else. Lines may break differently there.</p>
      <div className="flex flex-wrap gap-x-5">
        <TextButton onClick={() => onDownload("docx")}>Word (.docx)</TextButton>
        <TextButton onClick={() => onDownload("tex")}>LaTeX (.tex)</TextButton>
      </div>
      <div className="mt-6 flex flex-wrap gap-x-5">
        <TextButton onClick={() => setDialog("rename")}>Rename</TextButton>
        <TextButton
          onClick={() => {
            const copyId = newId();
            dispatch({ type: "version/duplicate", id: version.id, newId: copyId, name: `${version.name} copy` });
            router.push(`/edit?v=${copyId}`);
          }}
        >
          Duplicate
        </TextButton>
        <TextButton onClick={() => setDialog("delete")}>Delete</TextButton>
      </div>
      {dialog === "rename" && <VersionDialog version={version} onClose={() => setDialog(undefined)} />}
      {dialog === "delete" && <DeleteVersionDialog version={version} onClose={() => setDialog(undefined)} onDeleted={() => router.push("/resumes")} />}
    </>
  );
}

/** Keeps its own copy while typing, so an emptied field stays empty instead of refilling itself. An undo elsewhere wins over it. */
function HeadingField({ version, kind, onClose }: { version: Version; kind: SectionKind; onClose: () => void }) {
  const items = useApp((s) => s.items);
  const usual = libraryTitle(items, kind);
  const saved = sectionTitle(items, version, kind);
  const [typed, setText] = useState(saved);
  const text = (typed.trim() || usual) === saved ? typed : saved;
  const change = (title: string) => {
    setText(title);
    dispatch({ type: "version/renameSection", id: version.id, section: kind, title: title === usual ? "" : title });
  };
  return (
    <form
      className="appear pb-2 pt-1"
      onSubmit={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
    >
      <label className="text-[14px] font-semibold">
        Heading on this resume
        <input autoFocus maxLength={60} value={text} placeholder={usual} onChange={(event) => change(event.target.value)} className="mt-1 block w-full select-text rounded-[4px] border border-field bg-paper px-2.5 py-2 text-[16px] font-normal text-ink" />
      </label>
      <div className="mt-1 flex flex-wrap gap-x-5">
        <button type="submit" className="link min-h-11 text-[14.5px] font-semibold desk:min-h-8">
          Done
        </button>
        {text !== usual && <TextButton onClick={() => change(usual)}>Use “{usual}”</TextButton>}
      </div>
    </form>
  );
}

function GapField({ version }: { version: Version }) {
  const gap = version.gap ?? GAP.usual;
  const change = (next: number) => dispatch({ type: "version/setGap", id: version.id, gap: next });
  return (
    <div className="mt-6">
      <label htmlFor="section-gap" className="heading text-[17px]">
        Space between sections
      </label>
      <input id="section-gap" type="range" min={GAP.min} max={GAP.max} value={gap} aria-valuetext={`${gap} points`} onChange={(event) => change(event.target.valueAsNumber)} className="mt-1 block h-11 w-full cursor-pointer accent-paper desk:h-8" />
      <div className="flex min-h-8 items-center justify-between text-[14px] text-mist">
        <span>Less</span>
        {gap !== GAP.usual && <TextButton onClick={() => change(GAP.usual)}>Reset</TextButton>}
        <span>More</span>
      </div>
    </div>
  );
}
