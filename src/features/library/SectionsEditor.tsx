"use client";

import { useState } from "react";
import { move } from "@/domain/actions";
import { newId } from "@/domain/factory";
import { liveItems } from "@/domain/queries";
import { allSections, isOwn, libraryTitle, usualTitle } from "@/domain/sections";
import type { AppState, OwnKind, SectionKind, SectionSetting } from "@/domain/types";
import { dispatch, store } from "@/state/store";
import { Button, MoveButtons, TextButton } from "@/ui/controls";
import { announce, focusLater } from "@/ui/focus";
import { Reorder } from "@/ui/Reorder";

const IDEAS = ["Achievements", "Languages", "Volunteering", "Publications", "Interests"];

const save = (sections: SectionSetting[], did: string) => dispatch({ type: "library/sections", sections, did });

/** Adds a section, or brings back a removed one with the same name. */
function addSection(name: string): SectionKind | undefined {
  const title = name.trim().slice(0, 60);
  if (!title) return undefined;
  const all = allSections(store.state.items);
  const same = all.find((section) => libraryTitle(store.state.items, section.kind).toLowerCase() === title.toLowerCase());
  if (same) {
    if (same.hidden) save(all.map((section) => (section === same ? { ...section, hidden: false } : section)), `brought back ${title}`);
    return same.kind;
  }
  const kind: OwnKind = `own-${newId()}`;
  save([...all, { kind, title }], `added the ${title} section`);
  return kind;
}

/** Everything about the sections themselves: their names, their order, and which ones there are. */
export function SectionsEditor({ items, onOpen }: { items: AppState["items"]; onOpen: (kind: SectionKind) => void }) {
  const [name, setName] = useState("");
  const all = allSections(items);
  const shown = all.filter((section) => !section.hidden);
  const removed = all.filter((section) => section.hidden);
  const titles = new Set(all.map(({ kind }) => libraryTitle(items, kind).toLowerCase()));
  const ideas = IDEAS.filter((idea) => !titles.has(idea.toLowerCase()));

  const add = (title: string) => {
    const kind = addSection(title);
    if (!kind) return;
    announce(`${title.trim()} is in your library`);
    onOpen(kind);
  };
  const change = (kind: SectionKind, patch: Partial<SectionSetting>, did: string) => save(all.map((section) => (section.kind === kind ? { ...section, ...patch } : section)), did);
  const remove = ({ kind }: SectionSetting) => {
    const title = libraryTitle(items, kind);
    // An added section that was never used has nothing worth keeping.
    if (isOwn(kind) && !liveItems(items, kind).length) save(all.filter((section) => section.kind !== kind), `removed the ${title} section`);
    else change(kind, { hidden: true }, `removed the ${title} section`);
    announce(`${title} removed`);
    focusLater("new-section");
  };

  return (
    <div>
      <h2 className="heading text-[24px]">Your sections</h2>
      <p className="mt-1 max-w-[56ch] text-quiet">Rename them, change their order, or remove the ones you don&rsquo;t need. This changes all your resumes, except where you gave a resume its own heading.</p>
      <Reorder order={shown.map((section) => section.kind).join()} className="mt-5 border-t border-line">
        {shown.map((section, index) => {
          const title = libraryTitle(items, section.kind);
          return (
            <li key={section.kind} data-flip={section.kind} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2.5">
              <input
                aria-label={`Name of the ${title} section`}
                value={section.title}
                placeholder={usualTitle(section.kind)}
                maxLength={60}
                onChange={(event) => change(section.kind, { title: event.target.value }, "renamed a section")}
                className="name-field min-w-0 flex-1 basis-[180px] rounded-[4px] border border-field bg-paper px-3 py-2 text-[16px] font-semibold transition-colors hover:border-ink"
              />
              <span className="min-w-[70px] text-[14px] text-quiet">{section.kind === "summary" ? "" : countOf(liveItems(items, section.kind).length)}</span>
              <MoveButtons
                id={`library-${section.kind}`}
                name={title}
                index={index}
                count={shown.length}
                onMove={(direction) => save([...move(shown, section, direction), ...removed], `moved ${title}`)}
              />
              {section.kind === "summary" ? (
                <span className="w-[58px]" />
              ) : (
                <TextButton className="w-[58px] text-left" aria-label={`Remove the ${title} section`} onClick={() => remove(section)}>
                  Remove
                </TextButton>
              )}
            </li>
          );
        })}
      </Reorder>

      <form
        className="mt-8"
        onSubmit={(event) => {
          event.preventDefault();
          add(name);
        }}
      >
        <label htmlFor="new-section" className="heading text-[19px]">
          Add a section
        </label>
        <div className="mt-2 flex flex-wrap gap-3">
          <input id="new-section" value={name} maxLength={60} onChange={(event) => setName(event.target.value)} className="min-w-0 flex-1 basis-[200px] rounded-[4px] border border-field bg-paper px-3 py-2 text-[16px]" />
          <Button type="submit">Add section</Button>
        </div>
        {ideas.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[15px]">
            <span className="mr-1 text-quiet">Ideas:</span>
            {ideas.map((idea) => (
              <button key={idea} type="button" className="chip" aria-label={`Add ${idea}`} onClick={() => add(idea)}>
                {idea}
              </button>
            ))}
          </div>
        )}
      </form>

      {removed.length > 0 && (
        <section className="mt-8 border-t border-line pt-5">
          <h3 className="text-[16px] font-bold">Removed sections</h3>
          <p className="text-[15px] text-quiet">What you wrote in them is kept, in case you want them back.</p>
          <ul className="mt-2">
            {removed.map((section) => {
              const title = libraryTitle(items, section.kind);
              return (
                <li key={section.kind} className="flex items-center justify-between gap-4 border-b border-line">
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {title} <span className="text-[14px] text-quiet">{section.kind !== "summary" && countOf(liveItems(items, section.kind).length)}</span>
                  </span>
                  <TextButton aria-label={`Bring back ${title}`} onClick={() => change(section.kind, { hidden: false }, `brought back ${title}`)}>
                    Bring back
                  </TextButton>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

const countOf = (count: number) => (count ? `${count} ${count === 1 ? "entry" : "entries"}` : "Empty");
