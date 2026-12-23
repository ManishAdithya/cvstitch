"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { draftToState, isEmptyDraft, parseResume } from "@/domain/importText";
import type { ResumeDraft } from "@/domain/importText";
import { sortedVersions } from "@/domain/queries";
import { SECTION_TITLES } from "@/domain/resolveResume";
import { LIST_KINDS, PROFILE_ID } from "@/domain/types";
import type { ListKind } from "@/domain/types";
import { dispatch, store, useApp } from "@/state/store";
import { Button, Field, TextButton } from "@/ui/controls";
import { announce } from "@/ui/focus";
import { Page } from "@/ui/Shell";

const MAX = 60_000;

const FIELDS: Record<ListKind, [key: string, label: string][]> = {
  experience: [["organisation", "Company or organisation"], ["role", "Role"], ["start", "Start"], ["end", "End"]],
  project: [["name", "Project name"], ["tech", "Technologies"], ["url", "Project link"], ["website", "Website link"]],
  skill: [["name", "Skill"], ["group", "Group"]],
  education: [["qualification", "Qualification"], ["institution", "School or university"], ["start", "Start"], ["end", "End"], ["detail", "Detail"]],
  certification: [["name", "Certification"], ["issuer", "Issued by"], ["year", "Year"], ["url", "Link"]],
};
const ONE: Record<ListKind, string> = { experience: "Job", project: "Project", skill: "Skill", education: "Education", certification: "Certification" };
const PROFILE: [key: Exclude<keyof ResumeDraft["profile"], "links">, label: string][] = [["name", "Full name"], ["headline", "Headline"], ["location", "Location"], ["email", "Email"], ["phone", "Phone"]];

type Entry = Record<string, string | undefined> & { bullets?: never };
type AnyEntry = Entry | (Record<string, string | undefined> & { bullets: string[] });

/** Paste, check, save. The library does not change until the last step. */
export function ImportPage() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<ResumeDraft>();
  const [error, setError] = useState("");
  const [name, setName] = useState("My resume");
  const [makeResume, setMakeResume] = useState(true);
  const hasProfile = useApp((s) => !!s.items[PROFILE_ID]);
  const heading = useRef<HTMLHeadingElement>(null);
  const checking = !!draft;
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) {
      window.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
    }
    first.current = false;
  }, [checking]);

  const read = () => {
    const next = parseResume(text);
    if (isEmptyDraft(next)) return setError(text.trim() ? "Nothing could be recognised. Check that the text has headings such as Experience, Education and Skills." : "Paste your resume first.");
    setError("");
    setDraft(next);
  };
  const save = () => {
    if (!draft) return;
    const old = new Set(Object.keys(store.state.versions));
    dispatch({ type: "state/add", state: draftToState(draft, makeResume ? name.trim() || "My resume" : undefined) });
    announce("Added to your library");
    const made = sortedVersions(store.state.versions).find((version) => !old.has(version.id));
    router.push(made ? `/edit?v=${made.id}` : "/library?kind=experience");
  };

  return (
    <Page>
      <div data-own-undo="" className="mx-auto max-w-[920px] px-5 pb-20 split:px-10">
        <h1 ref={heading} tabIndex={-1} className="display rise pb-8 pt-9 text-[clamp(44px,7vw,80px)] outline-none">
          {draft ? "Check what we found" : "Import a resume"}
        </h1>
        {draft ? (
          <Review draft={draft} onChange={setDraft} hasProfile={hasProfile} />
        ) : (
          <div className="on-light rise p-5 sm:p-8">
            <h2 className="heading text-[24px]">Paste your current resume</h2>
            <p className="mb-5 mt-2 max-w-[62ch] text-sage">Open it in Word, Google Docs or a PDF reader. Select everything with Ctrl+A, copy it with Ctrl+C, then paste it here. You can check and fix everything before it is saved.</p>
            <label className="text-[14px] font-semibold">
              Resume text
              <textarea
                rows={14}
                maxLength={MAX}
                value={text}
                aria-describedby={error ? "import-error" : undefined}
                aria-invalid={error ? true : undefined}
                onChange={(event) => (setText(event.target.value), setError(""))}
                className="mt-1 block max-h-[60dvh] min-h-[300px] w-full rounded-[4px] border border-field bg-paper px-3 py-2.5 text-[16px] font-normal"
              />
            </label>
            <div role="alert">{error && <p id="import-error" className="mt-3 font-semibold text-alert">{error}</p>}</div>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button onClick={read}>Sort it for me</Button>
              <p className="text-[15px] text-sage">Your text stays in this browser.</p>
            </div>
          </div>
        )}
        {draft && (
          <div className="on-light mt-6 p-5 sm:p-8">
            <h2 className="heading text-[24px]">Save it</h2>
            <p className="mt-2 text-sage">This is added to your library. Nothing you already have is changed.</p>
            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" className="check" checked={makeResume} onChange={(event) => setMakeResume(event.target.checked)} />
              Also make a resume with all of it
            </label>
            {makeResume && (
              <div className="mt-2 max-w-[360px]">
                <Field label="Resume name" value={name} onChange={setName} />
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              <Button onClick={save}>Add to my library</Button>
              <Button tone="line" onClick={() => setDraft(undefined)}>
                Back to the text
              </Button>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}

function Review({ draft, onChange, hasProfile }: { draft: ResumeDraft; onChange: (draft: ResumeDraft) => void; hasProfile: boolean }) {
  const setEntry = (kind: ListKind, index: number, entry: AnyEntry | undefined) => {
    const list = draft[kind] as unknown as AnyEntry[];
    onChange({ ...draft, [kind]: entry ? list.map((old, i) => (i === index ? entry : old)) : list.filter((_, i) => i !== index) });
  };
  const setProfile = (patch: Partial<ResumeDraft["profile"]>) => onChange({ ...draft, profile: { ...draft.profile, ...patch } });
  return (
    <div className="space-y-6">
      {draft.unsorted.length > 0 && (
        <section className="on-light border-l-4 border-thread p-5 sm:p-8">
          <h2 className="heading text-[24px]">Not sorted</h2>
          <p className="mt-2 text-sage">These lines did not fit anywhere, so they will not be saved. Copy anything you need into a field below.</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 [overflow-wrap:anywhere]">
            {draft.unsorted.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="on-light p-5 sm:p-8">
        <h2 className="heading text-[24px]">Your details</h2>
        {hasProfile ? (
          <p className="mt-2 text-sage">You already have contact details and a profile text in your library, so those are kept.</p>
        ) : (
          <div className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {PROFILE.map(([key, label]) => (
              <Field key={key} label={label} value={draft.profile[key]} onChange={(value) => setProfile({ [key]: value })} />
            ))}
            <Lines label="Website links, one per line" value={draft.profile.links} onChange={(links) => setProfile({ links })} />
            <div className="col-span-full">
              <Field multiline label={SECTION_TITLES.summary} value={draft.profile.summary} onChange={(summary) => setProfile({ summary })} />
            </div>
          </div>
        )}
      </section>
      {LIST_KINDS.filter((kind) => draft[kind].length).map((kind) => {
        const entries = draft[kind] as unknown as AnyEntry[];
        return (
          <section key={kind} className="on-light p-5 sm:p-8">
            <h2 className="heading text-[24px]">
              {SECTION_TITLES[kind]} <span className="font-medium text-sage">{entries.length}</span>
            </h2>
            <ul>
              {entries.map((entry, index) => (
                <li key={index} className={`border-b border-line last:border-0 ${kind === "skill" ? "py-2" : "py-5"}`}>
                  <fieldset>
                    <legend className="sr-only">
                      {ONE[kind]} {index + 1}
                    </legend>
                    <div className={`grid gap-x-6 gap-y-4 ${kind === "skill" ? "grid-cols-2" : "sm:grid-cols-2"}`}>
                      {FIELDS[kind].map(([key, label]) => (
                        <Field key={key} label={label} value={String(entry[key] ?? "")} onChange={(value) => setEntry(kind, index, { ...entry, [key]: value } as AnyEntry)} />
                      ))}
                      {entry.bullets && <Lines label="Bullets, one per line" value={entry.bullets} onChange={(bullets) => setEntry(kind, index, { ...entry, bullets } as AnyEntry)} />}
                    </div>
                    <TextButton className="mt-1" aria-label={`Leave this out: ${ONE[kind].toLowerCase()} ${index + 1}`} onClick={() => setEntry(kind, index, undefined)}>
                      Leave this out
                    </TextButton>
                  </fieldset>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** A list edited as text. Empty lines are kept while typing and dropped when saving. */
function Lines({ label, value, onChange }: { label: string; value: string[]; onChange: (value: string[]) => void }) {
  const id = useId();
  return (
    <div className="col-span-full">
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
      </label>
      <textarea id={id} rows={Math.min(12, Math.max(2, value.length + value.filter((line) => line.length > 90).length))} value={value.join("\n")} onChange={(event) => onChange(event.target.value.split("\n"))} className="mt-1 block w-full rounded-[4px] border border-field bg-paper px-3 py-2.5 text-[16px]" />
    </div>
  );
}
