"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { newId } from "@/domain/factory";
import { chosenBullets, sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";
import type { Version } from "@/domain/types";
import { dispatch, useApp } from "@/state/store";
import { Button, ButtonLink } from "@/ui/controls";
import { announce } from "@/ui/focus";
import { Plus } from "@/ui/icons";
import { Reorder } from "@/ui/Reorder";
import { Page } from "@/ui/Shell";
import { Tilt } from "@/ui/motion";
import { ScaledPage } from "@/resume/ScaledPage";
import { fabricFor } from "./fabrics";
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
            <div className="on-dark flex flex-wrap gap-3">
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
        <p className="mt-12 text-[14px] text-mist">Company names are only for reference. CVStitch is not connected to these companies.</p>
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
  const fabric = fabricFor(index);
  const action = "min-h-11 rounded-[4px] px-3 text-[15px] font-bold transition-colors hover:bg-current/15";
  const facts = [`${chosenBullets(version)} bullets`, `${doc.sections.length} sections`, `Edited ${editedOn(version.updatedAt)}`];
  return (
    <li data-flip={version.id}>
      <Tilt className="group h-full">
        {/* The pale edge keeps the green fabric visible on the green mat. */}
        <div className="swatch-edge rise h-full" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
          <div
            className={`swatch relative grid h-full grid-cols-[minmax(0,1fr)_minmax(118px,36%)] grid-rows-[auto_1fr_auto] gap-x-5 p-5 pb-8 sm:p-7 sm:pb-9 ${fabric.dark ? "text-onthread" : "text-paper"}`}
            style={{ backgroundColor: fabric.color, backgroundImage: fabric.image, "--focus": fabric.dark ? "#1d0a05" : "#ffffff" } as React.CSSProperties}
          >
            <Link href={`/edit?v=${version.id}`} className="rounded-[3px] after:absolute after:inset-0 max-sm:col-span-2 max-sm:mb-4">
              <span className="display block text-[clamp(34px,3.6vw,52px)] leading-[1]">{version.name}</span>
              <span className="mt-2.5 block text-[18px] font-semibold [overflow-wrap:anywhere]">{version.role}</span>
            </Link>
            <ul className="space-y-0.5 self-end text-[15px] sm:row-start-2">
              {facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
            {/* The whole page, so each resume can be recognised at a glance. */}
            <div className="col-start-2 row-span-2 self-center transition-transform duration-500 ease-settle group-hover:-translate-y-1.5 group-hover:rotate-2 group-hover:scale-[1.04] max-sm:row-start-2 sm:row-span-3 sm:row-start-1">
              <ScaledPage doc={doc} className="shadow-[7px_7px_0_rgb(0_0_0/0.28)]" start={0.26} />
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
    <div className="on-light rise max-w-[640px] p-6 sm:p-9">
      <h2 className="heading text-[26px]">No resumes yet</h2>
      <p className="mb-6 mt-2 max-w-[54ch] text-sage">
        {libraryEmpty
          ? "Create one and add your jobs, projects and bullets as you go. They are kept in your library, so the next resume can reuse them."
          : "Your library is ready. Create a resume and choose what goes on it."}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={onCreate}>New resume</Button>
        <ButtonLink tone="line" href="/import">
          Import a resume
        </ButtonLink>
        {libraryEmpty && (
          <Button tone="line" onClick={() => dispatch({ type: "state/replace", state: sampleState() })}>
            Try it with sample data
          </Button>
        )}
      </div>
    </div>
  );
}
