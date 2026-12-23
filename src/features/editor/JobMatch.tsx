"use client";

import { useId, useMemo } from "react";
import { MAX_TEXT } from "@/domain/backup";
import { newItem } from "@/domain/factory";
import { matchJob } from "@/domain/keywords";
import type { Match, Suggestion } from "@/domain/keywords";
import type { ResumeDocument } from "@/domain/resolveResume";
import type { AppState, Id, Version } from "@/domain/types";
import { dispatch } from "@/state/store";
import { TextButton } from "@/ui/controls";
import { announce } from "@/ui/focus";
import { DrawnTick } from "@/ui/icons";

interface Props {
  version: Version;
  /** What the page shows now. It can be a moment behind the typing. */
  state: AppState;
  doc: ResumeDocument;
  onEdit: (id: Id) => void;
}

/** Compares a pasted job post with this resume, word by word. Nothing leaves the browser. */
export function JobMatch({ version, state, doc, onEdit }: Props) {
  const id = useId();
  const shown = state.versions[version.id];
  const matches = useMemo(() => (shown ? matchJob(state, shown, doc) : []), [state, shown, doc]);
  const found = matches.filter((match) => match.found);
  const ready = matches.filter((match) => !match.found && match.suggestions.length);
  const missing = matches.filter((match) => !match.found && !match.suggestions.length);
  const job = version.job ?? "";

  const include = (suggestion: Suggestion) => {
    dispatch({ type: "version/include", id: version.id, itemId: suggestion.id });
    announce("Added to this resume");
    document.getElementById(id)?.focus();
  };
  const addSkill = (name: string) => {
    const skill = { ...newItem("skill"), name };
    dispatch({ type: "item/add", item: skill });
    dispatch({ type: "version/toggleItem", id: version.id, itemId: skill.id, on: true });
    onEdit(skill.id);
  };

  return (
    <div className="px-1 py-4">
      <label htmlFor={`${id}-job`} className="heading text-[20px]">
        Paste the job post
      </label>
      <p className="mb-3 mt-1 text-[15px] text-quiet">See which of its keywords are on this resume, and what you could add from your library.</p>
      <textarea
        id={`${id}-job`}
        rows={job ? 5 : 9}
        maxLength={MAX_TEXT}
        value={job}
        placeholder="Copy the whole job description and paste it here."
        onChange={(event) => dispatch({ type: "version/setJob", id: version.id, text: event.target.value })}
        className="block max-h-[220px] min-h-[140px] w-full rounded-[4px] border border-field bg-paper px-3 py-2.5 text-[16px]"
      />
      {job.trim() && !matches.length && <p className="mt-4 text-[15px]">No keywords found yet. Paste the full post, including the requirements.</p>}
      {matches.length > 0 && (
        <>
          <h2 id={id} tabIndex={-1} className="heading mt-6 text-[20px] outline-none">
            {found.length} of {matches.length} keywords are on this resume
          </h2>
          <div aria-hidden="true" className="mt-2 h-2.5 overflow-hidden rounded-[2px] bg-line">
            <div className="h-full origin-left bg-blue transition-transform duration-500 ease-settle" style={{ transform: `scaleX(${found.length / matches.length})` }} />
          </div>
          <p className="mt-2 text-[14px] text-quiet">This only compares words. It is not a score from the company.</p>
          {ready.length > 0 && (
            <Group title="In your library, not on this resume">
              {ready.map((match) => (
                <Ready key={match.name} match={match} onInclude={include} />
              ))}
            </Group>
          )}
          {missing.length > 0 && (
            <Group title="Not in your library" note="Add one only if you really have it.">
              {missing.map(({ name }) => (
                <li key={name} className="flex items-center justify-between gap-3 border-b border-line py-0.5">
                  <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{name}</span>
                  <TextButton className="flex-none" aria-label={`Add as a skill: ${name}`} onClick={() => addSkill(name)}>
                    Add as a skill
                  </TextButton>
                </li>
              ))}
            </Group>
          )}
          {found.length > 0 && (
            <Group title="Already on this resume">
              <li>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                  {found.map(({ name }) => (
                    <li key={name} className="flex items-center gap-1.5 text-[15px]">
                      <DrawnTick size={14} />
                      {name}
                    </li>
                  ))}
                </ul>
              </li>
            </Group>
          )}
        </>
      )}
    </div>
  );
}

function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="text-[16px] font-bold">{title}</h3>
      {note && <p className="text-[14px] text-quiet">{note}</p>}
      <ul className="mt-1">{children}</ul>
    </section>
  );
}

function Ready({ match, onInclude }: { match: Match; onInclude: (suggestion: Suggestion) => void }) {
  return (
    <li className="border-b border-line py-2.5">
      <p className="font-semibold">{match.name}</p>
      <ul>
        {match.suggestions.map((suggestion) => (
          <li key={suggestion.id} className="flex items-start gap-3 py-1">
            <p className="min-w-0 flex-1 text-[15px] leading-snug [overflow-wrap:anywhere]">
              {suggestion.text}
              {suggestion.from && <span className="block text-[14px] text-quiet">{suggestion.from}</span>}
            </p>
            <TextButton className="flex-none" aria-label={`Add to resume: ${suggestion.text}`} onClick={() => onInclude(suggestion)}>
              Add
            </TextButton>
          </li>
        ))}
      </ul>
    </li>
  );
}
