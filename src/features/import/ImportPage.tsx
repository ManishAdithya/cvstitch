"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { draftToState, isEmptyDraft, parseResume, splitSkills } from "@/domain/importText";
import type { OwnDraft, ResumeDraft } from "@/domain/importText";
import { newId } from "@/domain/factory";
import { sortedVersions } from "@/domain/queries";
import { usualTitle } from "@/domain/sections";
import { LIST_KINDS, PROFILE_ID } from "@/domain/types";
import type { BuiltKind, Id } from "@/domain/types";
import { FileProblem, readResumeFile } from "./readFile";
import { dispatch, store, useApp } from "@/state/store";
import { Button, Field, TextButton } from "@/ui/controls";
import { announce } from "@/ui/focus";
import { Page } from "@/ui/Shell";

const MAX = 60_000;

/** Names and technologies are long, so they get a row of their own. */
const FIELDS: Record<BuiltKind, [key: string, label: string, wide?: boolean][]> = {
  experience: [["organisation", "Company or organisation"], ["role", "Role"], ["start", "Start"], ["end", "End"], ["location", "Location"]],
  project: [["name", "Project name", true], ["tech", "Technologies", true], ["url", "Project link"], ["website", "Website link"], ["date", "Date"]],
  skill: [],
  education: [["qualification", "Qualification"], ["institution", "School or university"], ["start", "Start"], ["end", "End"], ["detail", "Detail"]],
  certification: [["name", "Certification", true], ["issuer", "Issued by"], ["year", "Year"], ["url", "Link", true]],
};
const ONE: Record<BuiltKind, string> = { experience: "Job", project: "Project", skill: "Skill", education: "Education", certification: "Certification" };
const PROFILE: [key: Exclude<keyof ResumeDraft["profile"], "links" | "extra">, label: string][] = [["name", "Full name"], ["headline", "Headline"], ["location", "Location"], ["email", "Email"], ["phone", "Phone"]];

const OWN_FIELDS: [key: "title" | "detail" | "date" | "url", label: string][] = [["title", "Title"], ["detail", "Text"], ["date", "Date"], ["url", "Link"]];

type Entry = Record<string, string | undefined> & { bullets?: never };
type AnyEntry = Entry | (Record<string, string | undefined> & { bullets: string[] });

/** Choose a file or paste, check, save. The library does not change until the last step. */
export function ImportPage() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<ResumeDraft>();
  const [error, setError] = useState<{ text: string; from: "file" | "text" }>();
  const [note, setNote] = useState("");
  const [reading, setReading] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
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
    if (isEmptyDraft(next)) return setError({ from: "text", text: text.trim() ? "Nothing could be recognised. Check that the text has headings such as Experience, Education and Skills." : "Paste your resume first." });
    setError(undefined);
    setDraft(next);
  };
  const readFile = async (file: File) => {
    if (reading) return;
    setError(undefined);
    setReading(true);
    announce(`Reading ${file.name}`);
    try {
      const found = await readResumeFile(file);
      if (found.text.length > MAX) throw new FileProblem("This file has far more text than a resume. Choose another one, or paste only the resume part below.");
      const next = parseResume(found.text);
      setText(found.text);
      setNote(found.note ?? "");
      if (isEmptyDraft(next)) throw new FileProblem("The text was read, but no resume could be recognised in it. It is in the box below, so you can fix it and sort it from there.");
      setDraft(next);
    } catch (problem) {
      setError({ from: "file", text: problem instanceof FileProblem ? problem.message : "This file could not be read. Try copying its text and pasting it below." });
    } finally {
      setReading(false);
    }
  };
  const save = () => {
    if (!draft) return;
    const old = new Set(Object.keys(store.state.versions));
    dispatch({ type: "state/add", state: draftToState(draft, makeResume ? name.trim() || "My resume" : undefined, store.state.items) });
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
          <>
            {note && <p className="on-light mb-6 border-l-4 border-blue p-5 sm:px-8">{note}</p>}
            <Review draft={draft} onChange={setDraft} hasProfile={hasProfile} />
          </>
        ) : (
          <div className="on-light rise rounded-[6px] p-5 sm:p-8">
            <h2 className="heading text-[24px]">Choose your resume file</h2>
            <p className="mb-5 mt-2 max-w-[62ch] text-quiet">Use a PDF, or the .tex file if you made it in LaTeX or Overleaf. The file is read in this browser and is never uploaded. You can check and fix everything before it is saved.</p>
            <input
              ref={input}
              type="file"
              accept=".pdf,.tex,application/pdf"
              aria-label="Resume file"
              className="sr-only"
              tabIndex={-1}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void readFile(file);
              }}
            />
            <div
              className={`flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[4px] border-2 border-dashed p-5 transition-colors duration-150 sm:p-7 ${over ? "border-blue bg-tint" : "border-field"}`}
              onDragOver={(event) => {
                event.preventDefault();
                setOver(true);
              }}
              onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setOver(false)}
              onDrop={(event) => {
                event.preventDefault();
                setOver(false);
                const file = event.dataTransfer.files[0];
                if (file) void readFile(file);
              }}
            >
              <Button aria-disabled={reading} aria-describedby={error?.from === "file" ? "file-error" : undefined} onClick={() => !reading && input.current?.click()}>
                {reading ? "Reading your file" : "Choose a PDF or .tex file"}
              </Button>
              <p className="hidden text-[15px] text-quiet split:block">or drop it here</p>
            </div>
            <div role="alert">{error?.from === "file" && <p id="file-error" className="mt-3 font-semibold text-alert">{error.text}</p>}</div>
            <h2 className="heading mt-10 border-t border-line pt-8 text-[24px]">Or paste the text</h2>
            <p className="mb-5 mt-2 max-w-[62ch] text-quiet">For Word or Google Docs, open your resume, select everything with Ctrl+A, copy it with Ctrl+C, then paste it here.</p>
            <label className="text-[14px] font-semibold">
              Resume text
              <textarea
                rows={14}
                maxLength={MAX}
                value={text}
                aria-describedby={error?.from === "text" ? "import-error" : undefined}
                aria-invalid={error?.from === "text" ? true : undefined}
                onChange={(event) => (setText(event.target.value), setNote(""), setError(undefined))}
                className="mt-1 block max-h-[60dvh] min-h-[300px] w-full rounded-[4px] border border-field bg-paper px-3 py-2.5 text-[16px] font-normal"
              />
            </label>
            <div role="alert">{error?.from === "text" && <p id="import-error" className="mt-3 font-semibold text-alert">{error.text}</p>}</div>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button onClick={read}>Sort it for me</Button>
              <p className="text-[15px] text-quiet">Your text stays in this browser.</p>
            </div>
          </div>
        )}
        {draft && (
          <div className="on-light mt-6 rounded-[6px] p-5 sm:p-8">
            <h2 className="heading text-[24px]">Save it</h2>
            <p className="mt-2 text-quiet">This is added to your library. Nothing you already have is changed.</p>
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
  const setEntry = (kind: BuiltKind, index: number, entry: AnyEntry | undefined) => {
    const list = draft[kind] as unknown as AnyEntry[];
    onChange({ ...draft, [kind]: entry ? list.map((old, i) => (i === index ? entry : old)) : list.filter((_, i) => i !== index) });
  };
  // Kept on the page while its text is being retyped.
  const [hasSkills] = useState(draft.skill.length > 0);
  const setOwn = (index: number, own: OwnDraft | undefined) => onChange({ ...draft, own: own ? draft.own.map((old, i) => (i === index ? own : old)) : draft.own.filter((_, i) => i !== index) });
  const setProfile = (patch: Partial<ResumeDraft["profile"]>) => onChange({ ...draft, profile: { ...draft.profile, ...patch } });
  return (
    <div className="space-y-6">
      {draft.unsorted.length > 0 && (
        <section className="on-light border-l-4 border-blue p-5 sm:p-8">
          <h2 className="heading text-[24px]">Not sorted</h2>
          <p className="mt-2 text-quiet">These lines did not fit anywhere, so they will not be saved. Copy anything you need into a field below.</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 [overflow-wrap:anywhere]">
            {draft.unsorted.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="on-light rounded-[6px] p-5 sm:p-8">
        <h2 className="heading text-[24px]">Your details</h2>
        {hasProfile ? (
          <p className="mt-2 text-quiet">You already have contact details and a profile text in your library, so those are kept.</p>
        ) : (
          <div className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {PROFILE.map(([key, label]) => (
              <Field key={key} label={label} value={draft.profile[key]} onChange={(value) => setProfile({ [key]: value })} />
            ))}
            <Lines label="Website links, one per line" value={draft.profile.links} onChange={(links) => setProfile({ links })} />
            <div className="col-span-full">
              <Field multiline label={usualTitle("summary")} value={draft.profile.summary} onChange={(summary) => setProfile({ summary })} />
            </div>
          </div>
        )}
      </section>
      {LIST_KINDS.filter((kind) => (kind === "skill" ? hasSkills : draft[kind].length)).map((kind) => {
        if (kind === "skill") return <SkillGroups key={kind} skills={draft.skill} onChange={(skill) => onChange({ ...draft, skill })} />;
        const entries = draft[kind] as unknown as AnyEntry[];
        return (
          <section key={kind} className="on-light rounded-[6px] p-5 sm:p-8">
            <h2 className="heading text-[24px]">
              {usualTitle(kind)} <span className="font-medium text-quiet">{entries.length}</span>
            </h2>
            <ul>
              {entries.map((entry, index) => (
                <li key={index} className="border-b border-line py-5 last:border-0">
                  <fieldset>
                    <legend className="sr-only">
                      {ONE[kind]} {index + 1}
                    </legend>
                    <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                      {FIELDS[kind].map(([key, label, wide]) => (
                        <div key={key} className={wide ? "col-span-full" : ""}>
                          <Field label={label} value={String(entry[key] ?? "")} onChange={(value) => setEntry(kind, index, { ...entry, [key]: value } as AnyEntry)} />
                        </div>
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
      {draft.own.map((own, index) => (
        <OwnSection key={own.kind} own={own} onChange={(next) => setOwn(index, next)} />
      ))}
    </div>
  );
}

/** One line per group, because editing dozens of skills one at a time takes far too long. */
function SkillGroups({ skills, onChange }: { skills: ResumeDraft["skill"]; onChange: (skills: ResumeDraft["skill"]) => void }) {
  const [groups, setGroups] = useState(() => {
    const names = new Map<string, string[]>();
    for (const { group, name } of skills) names.set(group, [...(names.get(group) ?? []), name]);
    return [...names].map(([group, list]) => ({ id: newId(), group, text: list.join(", ") }));
  });
  const [added, setAdded] = useState<Id>();
  // What was typed stays as it is. Only the draft gets the separate skills.
  const save = (next: typeof groups) => {
    setGroups(next);
    onChange(next.flatMap(({ group, text }) => splitSkills(text).map((name) => ({ name, group: group.trim() }))));
  };
  const change = (id: Id, patch: { group?: string; text?: string }) => save(groups.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  return (
    <section className="on-light rounded-[6px] p-5 sm:p-8">
      <h2 className="heading text-[24px]">
        {usualTitle("skill")} <span className="font-medium text-quiet">{skills.length}</span>
      </h2>
      <p className="mt-2 text-quiet">Put a comma between skills. Each group is one line on your resume.</p>
      <ul className="mt-2">
        {groups.map((row, index) => (
          <li key={row.id} className="border-b border-line py-4 last:border-0">
            <fieldset className="grid items-start gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,3fr)_auto]">
              <legend className="sr-only">Skill group {index + 1}</legend>
              <Field autoFocus={added === row.id} label="Group" value={row.group} onChange={(group) => change(row.id, { group })} />
              <Lines label="Skills" rows={Math.max(1, Math.ceil(row.text.length / 58))} value={[row.text]} onChange={(lines) => change(row.id, { text: lines.join(" ") })} />
              <TextButton className="justify-self-start sm:mt-7" aria-label={`Leave out: ${row.group || `skill group ${index + 1}`}`} onClick={() => save(groups.filter((other) => other.id !== row.id))}>
                Leave out
              </TextButton>
            </fieldset>
          </li>
        ))}
      </ul>
      <TextButton
        onClick={() => {
          const id = newId();
          setAdded(id);
          save([...groups, { id, group: "", text: "" }]);
        }}
      >
        Add a group
      </TextButton>
    </section>
  );
}

/** A section the library does not have yet. Only the fields that were filled are shown. */
function OwnSection({ own, onChange }: { own: OwnDraft; onChange: (own: OwnDraft | undefined) => void }) {
  const [shown] = useState(() => own.entries.map((entry) => OWN_FIELDS.filter(([key]) => entry[key])));
  const setEntry = (index: number, patch: Partial<OwnDraft["entries"][number]>) => onChange({ ...own, entries: own.entries.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)) });
  return (
    <section aria-label={own.title || "Another section"} className="on-light rounded-[6px] p-5 sm:p-8">
      <h2 className="heading text-[24px]">{own.title || "Another section"}</h2>
      <p className="mb-4 mt-2 text-quiet">This is added to your library as a section of its own.</p>
      <div className="max-w-[360px]">
        <Field label="Section name" value={own.title} onChange={(title) => onChange({ ...own, title })} />
      </div>
      <ul>
        {own.entries.map((entry, index) => (
          <li key={index} className="border-b border-line py-5 last:border-0 last:pb-2">
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {(shown[index] ?? []).map(([key, label]) => (
                <div key={key} className={key === "detail" ? "col-span-full" : ""}>
                  <Field label={label} value={entry[key]} onChange={(value) => setEntry(index, { [key]: value })} />
                </div>
              ))}
              {entry.bullets.length > 0 && <Lines label="Bullets, one per line" value={entry.bullets} onChange={(bullets) => setEntry(index, { bullets })} />}
            </div>
          </li>
        ))}
      </ul>
      <TextButton onClick={() => onChange(undefined)}>Leave this section out</TextButton>
    </section>
  );
}

/** A list edited as text. Empty lines are kept while typing and dropped when saving. */
function Lines({ label, value, rows, onChange }: { label: string; value: string[]; rows?: number; onChange: (value: string[]) => void }) {
  const id = useId();
  return (
    <div className={rows ? "" : "col-span-full"}>
      <label htmlFor={id} className="text-[14px] font-semibold">
        {label}
      </label>
      <textarea id={id} rows={rows ?? Math.min(12, Math.max(2, value.length + value.filter((line) => line.length > 90).length))} value={value.join("\n")} onChange={(event) => onChange(event.target.value.split("\n"))} className="mt-1 block w-full rounded-[4px] border border-field bg-paper px-3 py-2.5 text-[16px]" />
    </div>
  );
}
