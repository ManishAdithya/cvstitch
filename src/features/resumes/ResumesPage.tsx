"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { newId } from "@/domain/factory";
import { chosenBullets, sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import type { Version } from "@/domain/types";
import { dispatch, useApp } from "@/state/store";
import { Button, ButtonLink } from "@/ui/controls";
import { announce } from "@/ui/focus";
import { Mark } from "@/ui/Logo";
import { Plus } from "@/ui/icons";
import { Reorder } from "@/ui/Reorder";
import { Page } from "@/ui/Shell";
import { Tilt } from "@/ui/motion";
import { ScaledPage } from "@/resume/ScaledPage";
import { DeleteVersionDialog, VersionDialog } from "./ResumeDialogs";

export function ResumesPage() {
  const router = useRouter();
  const wantsNew = useSearchParams().has("new");
  const versions = useApp((s) => sortedVersions(s.versions));
  const libraryEmpty = useApp((s) => Object.keys(s.items).length === 0);
  const [creating, setCreating] = useState(wantsNew);
  const [deleting, setDeleting] = useState<Version>();
  const closeNew = () => {
    setCreating(false);
    if (wantsNew) router.replace("/resumes");
  };

  return (
    <Page>
      <div className="mx-auto max-w-[1360px] px-5 pb-20 split:px-10">
        <div className="flex flex-wrap items-end justify-between gap-5 pb-9 pt-9">
          <h1 className="display rise text-[clamp(48px,8vw,88px)]">My resumes</h1>
          {versions.length > 0 && (
            <div className="flex flex-wrap gap-3">
              <ButtonLink tone="line" href="/import">
                Import a resume
              </ButtonLink>
              <Button onClick={() => setCreating(true)}>
                <Plus /> New resume
              </Button>
            </div>
          )}
        </div>
        {versions.length === 0 ? (
          <Empty libraryEmpty={libraryEmpty} onCreate={() => setCreating(true)} />
        ) : (
          <Reorder order={versions.map((version) => version.id).join()} className="grid gap-6 split:grid-cols-2">
            {versions.map((version, index) => (
              <Card key={version.id} version={version} index={index} onDelete={() => setDeleting(version)} />
            ))}
          </Reorder>
        )}
      </div>
      {creating && <VersionDialog onClose={closeNew} />}
      {deleting && <DeleteVersionDialog version={deleting} onClose={() => setDeleting(undefined)} />}
    </Page>
  );
}

const editedOn = (time: number) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Card({ version, index, onDelete }: { version: Version; index: number; onDelete: () => void }) {
  const items = useApp((s) => s.items);
  const doc = useMemo(() => resolveResume({ items, versions: {} }, version), [items, version]);
  const action = "min-h-11 rounded-[4px] px-3 text-[15px] font-bold transition-colors hover:bg-current/10";
  const facts = [`${chosenBullets(version)} bullets`, `${doc.sections.length} sections`, `Edited ${editedOn(version.updatedAt)}`];
  return (
    <li data-flip={version.id}>
      <Tilt className="group h-full">
        <div className="rise h-full" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
          <div className="resume-card on-light relative grid h-full grid-cols-[minmax(0,1fr)_minmax(118px,40%)] grid-rows-[auto_1fr_auto] gap-x-5 overflow-hidden rounded-[14px] p-5 sm:p-8">
            <Link href={`/edit?v=${version.id}`} className="rounded-[3px] after:absolute after:inset-0 max-sm:col-span-2 max-sm:mb-4">
              <span className="display block text-[clamp(34px,3.6vw,52px)] leading-[1]">{version.name}</span>
              <span className="mt-2.5 block text-[18px] font-semibold [overflow-wrap:anywhere]">{version.role}</span>
            </Link>
            <ul className="space-y-0.5 self-end text-[15px] sm:row-start-2">
              {facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
            {/* The whole page, leaning back. It stands up to face the reader when the card is pointed at. */}
            <div className="col-start-2 row-span-2 self-center [perspective:1100px] max-sm:row-start-2 sm:row-span-3 sm:row-start-1">
              <div className="card-page">
                <ScaledPage doc={doc} start={0.26} />
              </div>
            </div>
            <div className="relative z-[1] -ml-3 mt-4 flex self-end">
              <button
                type="button"
                className={action}
                aria-label={`Duplicate ${version.name}`}
                onClick={() => {
                  dispatch({ type: "version/duplicate", id: version.id, newId: newId(), name: `${version.name} copy` });
                  announce(`${version.name} copy created`);
                }}
              >
                Duplicate
              </button>
              <button type="button" className={action} aria-label={`Delete ${version.name}`} onClick={onDelete}>
                Delete
              </button>
            </div>
          </div>
        </div>
      </Tilt>
    </li>
  );
}

function Empty({ libraryEmpty, onCreate }: { libraryEmpty: boolean; onCreate: () => void }) {
  return (
    <div className="on-light rise max-w-[760px] rounded-[14px] p-6 sm:p-10">
      <Mark className="float mb-8 w-[132px]" />
      <h2 className="heading text-[26px]">No resumes yet</h2>
      <p className="mb-6 mt-2 max-w-[54ch] text-quiet">
        {libraryEmpty
          ? "Create one and add your jobs, projects and bullets as you go. They are kept in your library, so the next resume can reuse them."
          : "Your library is ready. Create a resume and choose what goes on it."}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={onCreate}>New resume</Button>
        <ButtonLink tone="line" href="/import">
          Import a resume
        </ButtonLink>
      </div>
    </div>
  );
}
