"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { newId } from "@/domain/factory";
import { SECTION_TITLES } from "@/domain/resolveResume";
import type { SectionKind, Version } from "@/domain/types";
import { DeleteVersionDialog, VersionDialog } from "@/features/resumes/ResumeDialogs";
import { linesText } from "@/resume/measureOverflow";
import type { Overflow } from "@/resume/measureOverflow";
import { dispatch } from "@/state/store";
import { MoveButtons, TextButton } from "@/ui/controls";
import { Reorder } from "@/ui/Reorder";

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

/** The narrow right panel: does it fit, and in what order do the sections come? */
export function SectionsPane({ version, overflow, onOpen }: { version: Version; overflow?: Overflow; onOpen: (kind: SectionKind) => void }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"rename" | "delete">();
  const used = (kind: SectionKind) => (kind === "summary" ? (version.showSummary ? "Shown" : "Hidden") : `${version.lists[kind].length} on this resume`);
  return (
    <>
      <div role="status" className="max-desk:hidden">
        <FitMessage overflow={overflow} />
      </div>
      <h2 className="heading mb-1 text-[17px] desk:mt-8">Section order</h2>
      <Reorder order={version.sectionOrder.join()}>
        {version.sectionOrder.map((kind, index) => (
          <li key={kind} data-flip={kind} className="flex items-center justify-between gap-1 border-b border-edge py-1.5">
            <button type="button" onClick={() => onOpen(kind)} className="group min-h-11 min-w-0 flex-1 rounded-[4px] text-left">
              <span className="block text-[15px] font-semibold underline-offset-4 group-hover:underline">{SECTION_TITLES[kind]}</span>
              <span className="block text-[14px] text-mist">{used(kind)}</span>
            </button>
            <MoveButtons id={`section-${kind}`} name={`${SECTION_TITLES[kind]} section`} index={index} count={version.sectionOrder.length} onMove={(direction) => dispatch({ type: "version/moveSection", id: version.id, section: kind, direction })} />
          </li>
        ))}
      </Reorder>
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
