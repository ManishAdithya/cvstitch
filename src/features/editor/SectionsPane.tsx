"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { newId } from "@/domain/factory";
import { SECTION_TITLES, sectionTitle } from "@/domain/resolveResume";
import { GAP } from "@/domain/types";
import type { SectionKind, Version } from "@/domain/types";
import { DeleteVersionDialog, VersionDialog } from "@/features/resumes/ResumeDialogs";
import { linesText } from "@/resume/measureOverflow";
import type { Overflow } from "@/resume/measureOverflow";
import { dispatch } from "@/state/store";
import { MoveButtons, TextButton } from "@/ui/controls";
import { focusLater } from "@/ui/focus";
import { Pencil } from "@/ui/icons";
import { Reorder } from "@/ui/Reorder";
import { useDragOrder } from "@/ui/useDragOrder";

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
  onPlace: (kind: SectionKind, before: SectionKind | undefined) => void;
}

/** The narrow right panel: does it fit, and in what order do the sections come? */
export function SectionsPane({ version, overflow, onOpen, onPlace }: PaneProps) {
  const router = useRouter();
  const { drag, handlers } = useDragOrder(onPlace);
  const [renaming, setRenaming] = useState<SectionKind>();
  const [dialog, setDialog] = useState<"rename" | "delete">();
  const used = (kind: SectionKind) => (kind === "summary" ? (version.showSummary ? "Shown" : "Hidden") : version.lists[kind].length ? `${version.lists[kind].length} chosen` : "Nothing chosen");
  return (
    <>
      <div role="status" className="max-desk:hidden">
        <FitMessage overflow={overflow} />
      </div>
      <h2 className="heading text-[17px] desk:mt-8">Sections</h2>
      <p className="mb-2 mt-1 text-[14px] text-mist">
        Drag to reorder<span className="max-desk:hidden">, here or on the page</span>.
      </p>
      <div className={`relative select-none ${drag ? "arranging" : ""}`} {...handlers}>
        <Reorder order={version.sectionOrder.join()}>
          {version.sectionOrder.map((kind, index) => {
            const title = sectionTitle(version, kind);
            const held = drag?.kind === kind;
            return (
              <li
                key={kind}
                data-flip={kind}
                data-section={kind}
                className={`border-b border-edge py-1.5 ${held ? "relative z-[2] rounded-[4px] bg-mat shadow-[0_8px_0_rgb(0_0_0/0.3)]" : "transition-transform duration-200"}`}
                style={held ? { transform: `translateY(${drag.by}px)` } : undefined}
              >
                <div className="flex cursor-(--cursor-move) items-center">
                  <span aria-hidden="true" data-handle="" className="-ml-2 grid h-11 w-7 flex-none touch-none place-items-center text-mist">
                    <svg width="10" height="16" fill="currentColor">
                      {[2, 8, 14].flatMap((y) => [2, 8].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
                    </svg>
                  </span>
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
                  <MoveButtons id={`section-${kind}`} name={`${title} section`} index={index} count={version.sectionOrder.length} onMove={(direction) => dispatch({ type: "version/moveSection", id: version.id, section: kind, direction })} />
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
        {drag && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-[3] h-1 bg-thread transition-[top] duration-150" style={{ top: drag.line - 2 }} />}
      </div>
      <GapField version={version} />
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

/** Keeps its own copy while typing, so an emptied field stays empty instead of refilling itself. */
function HeadingField({ version, kind, onClose }: { version: Version; kind: SectionKind; onClose: () => void }) {
  const [text, setText] = useState(sectionTitle(version, kind));
  const change = (title: string) => {
    setText(title);
    dispatch({ type: "version/renameSection", id: version.id, section: kind, title: title === SECTION_TITLES[kind] ? "" : title });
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
        <input autoFocus maxLength={60} value={text} placeholder={SECTION_TITLES[kind]} onChange={(event) => change(event.target.value)} className="mt-1 block w-full select-text rounded-[4px] border border-field bg-paper px-2.5 py-2 text-[16px] font-normal text-ink" />
      </label>
      <div className="mt-1 flex flex-wrap gap-x-5">
        <button type="submit" className="link min-h-11 text-[14.5px] font-semibold desk:min-h-8">
          Done
        </button>
        {text !== SECTION_TITLES[kind] && <TextButton onClick={() => change(SECTION_TITLES[kind])}>Use “{SECTION_TITLES[kind]}”</TextButton>}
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
      <input id="section-gap" type="range" min={GAP.min} max={GAP.max} value={gap} aria-valuetext={`${gap} points`} onChange={(event) => change(event.target.valueAsNumber)} className="mt-1 block h-11 w-full cursor-pointer accent-thread desk:h-8" />
      <div className="flex min-h-8 items-center justify-between text-[14px] text-mist">
        <span>Less</span>
        {gap !== GAP.usual && <TextButton onClick={() => change(GAP.usual)}>Reset</TextButton>}
        <span>More</span>
      </div>
    </div>
  );
}
