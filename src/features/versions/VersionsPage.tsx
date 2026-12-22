"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { newId } from "@/domain/factory";
import { sortedVersions } from "@/domain/queries";
import { resolveResume } from "@/domain/resolveResume";
import { sampleState } from "@/domain/sample";
import { LIST_KINDS } from "@/domain/types";
import type { AppState, Version } from "@/domain/types";
import { Preview } from "@/features/preview/Preview";
import { dispatch, useApp } from "@/state/store";
import { Button, ButtonLink, TextButton } from "@/ui/controls";
import { announce } from "@/ui/focus";
import { SaveNote, Shell } from "@/ui/Shell";
import { DeleteVersionDialog, VersionDialog } from "./VersionDialogs";

const countBullets = (version: Version) => LIST_KINDS.flatMap((kind) => version.lists[kind]).reduce((sum, id) => sum + (version.bullets[id]?.length ?? 0), 0);

export function VersionsPage() {
  const state = useApp((s) => s);
  const versions = sortedVersions(state.versions);
  const [activeId, setActiveId] = useState<string>();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Version>();
  const active = versions.find((v) => v.id === activeId) ?? versions[0];
  const libraryEmpty = Object.keys(state.items).length === 0;

  return (
    <>
      <Shell show="main" asideLabel="Resume preview" aside={<SelectedPreview state={state} version={active} />}>
        {versions.length === 0 ? (
          <Welcome libraryEmpty={libraryEmpty} onCreate={() => setCreating(true)} />
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-5 pb-8 pt-3">
              <h1 className="display text-[clamp(52px,16cqw,112px)]">Versions</h1>
              <span className="mb-2">
                <Button onClick={() => setCreating(true)}>New resume</Button>
              </span>
            </div>
            <ul className="border-t border-ink">
              {versions.map((version) => (
                <li key={version.id} onPointerEnter={() => setActiveId(version.id)} onFocus={() => setActiveId(version.id)} className="group border-b border-line py-5">
                  <Link href={`/edit?v=${version.id}`} className="block">
                    <span className="display-small block text-[clamp(28px,6cqw,40px)] underline-offset-[6px] group-hover:underline group-hover:decoration-1">{version.name}</span>
                    <span className="mt-1 block text-mute">
                      {[version.role, `${countBullets(version)} bullets`].filter(Boolean).join(", ")}
                    </span>
                  </Link>
                  <div className="mt-1 flex gap-6">
                    <TextButton
                      aria-label={`Duplicate ${version.name}`}
                      onClick={() => {
                        dispatch({ type: "version/duplicate", id: version.id, newId: newId(), name: `${version.name} copy` });
                        announce(`${version.name} copy created`);
                      }}
                    >
                      Duplicate
                    </TextButton>
                    <TextButton aria-label={`Delete ${version.name}`} onClick={() => setDeleting(version)}>
                      Delete
                    </TextButton>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Shell>
      {creating && <VersionDialog onClose={() => setCreating(false)} />}
      {deleting && <DeleteVersionDialog version={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}

function Welcome({ libraryEmpty, onCreate }: { libraryEmpty: boolean; onCreate: () => void }) {
  return (
    <div className="pt-3 split:pt-10">
      <h1 className="display text-[clamp(48px,13.5cqw,98px)]">Write it once. Tailor it for every job.</h1>
      <p className="mt-8 max-w-[56ch] text-[18px]">
        {libraryEmpty
          ? "Keep your jobs, projects and bullets in one library, then build a one-page resume from it for each application. Fix a bullet once and every resume gets the fix."
          : "Your library is ready. Create a resume and choose what goes on it."}
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
        {libraryEmpty ? (
          <>
            <ButtonLink href="/library">Start your library</ButtonLink>
            <Button tone="line" onClick={() => dispatch({ type: "state/replace", state: sampleState() })}>
              Try it with sample data
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onCreate}>New resume</Button>
            <ButtonLink href="/library" tone="line">
              Open library
            </ButtonLink>
          </>
        )}
      </div>
      {libraryEmpty && (
        <p className="mt-9 max-w-[56ch] border-t border-line pt-5 text-mute">
          There is no account and nothing is uploaded. Your data stays in this browser, so download a backup now and then.
        </p>
      )}
    </div>
  );
}

function SelectedPreview({ state, version }: { state: AppState; version?: Version }) {
  const [sample] = useState(sampleState);
  const source = version ? state : sample;
  const shown = version ?? sortedVersions(sample.versions)[1];
  const doc = useMemo(() => shown && resolveResume(source, shown), [source, shown]);
  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-[76px] items-center justify-between gap-4 px-10">
        <span className="truncate text-[15px]">{version ? version.name : "Example resume with made-up details"}</span>
        <SaveNote />
      </div>
      <div className="min-h-0 flex-1 px-10 pb-10">{doc && <Preview doc={doc} />}</div>
    </div>
  );
}
