"use client";

import { memo, useEffect, useId, useRef, useState } from "react";
import { usedIn } from "@/domain/queries";
import type { Id } from "@/domain/types";
import { dispatch, useApp } from "@/state/store";
import { Button, Grip, MoveButtons, TextButton } from "@/ui/controls";
import { announce, focusLater } from "@/ui/focus";

interface Props {
  versionId: Id;
  parentId: Id;
  bulletId: Id;
  /** Position on this resume, or -1 when the bullet is not included. */
  index: number;
  count: number;
  /** How far it has been dragged, while it is. */
  by?: number;
  open: boolean;
  isNew: boolean;
  onSelect: (id: Id | undefined) => void;
}

export const HELD = "relative z-[2] rounded-[4px] bg-paper shadow-[0_8px_0_rgb(0_0_0/0.18)]";
const usage = (uses: number) => (uses ? `Used in ${uses} ${uses === 1 ? "resume" : "resumes"}` : "Not used yet");

export const BulletRow = memo(function BulletRow({ versionId, parentId, bulletId, index, count, by, open, isNew, onSelect }: Props) {
  const bullet = useApp((s) => s.items[bulletId]);
  const override = useApp((s) => s.versions[versionId]?.overrides[bulletId]);
  const uses = useApp((s) => usedIn(s.versions, bulletId).length);
  const original = bullet?.kind === "bullet" ? bullet.text : "";
  const text = override ?? original;
  const on = index >= 0;
  const checkId = `bullet-${bulletId}`;

  if (!bullet || bullet.deletedAt)
    return (
      <li data-flip={bulletId}>
        <DeletedRow versionId={versionId} itemId={bulletId} title={text || "This bullet"} canRestore={!!bullet} />
      </li>
    );
  const lift = {
    "data-flip": bulletId,
    ...(on ? { "data-drag": "bullet", "data-drag-id": bulletId } : {}),
    style: by === undefined ? undefined : { transform: `translateY(${by}px)` },
  };
  const held = by === undefined ? "" : HELD;
  const grip = on && count > 1 && <Grip className="absolute -left-4 top-0 w-4 text-quiet desk:h-9" />;
  const check = (
    <span className="grid h-11 place-items-center desk:h-9">
      <input
        id={checkId}
        type="checkbox"
        className="check"
        checked={on}
        aria-label={text || "Empty bullet"}
        onChange={(event) => {
          dispatch({ type: "version/toggleBullet", id: versionId, bulletId, on: event.target.checked });
          focusLater(checkId);
        }}
      />
    </span>
  );
  if (open)
    return (
      <li {...lift} data-thread-from={bulletId} className={`relative my-1.5 flex gap-3 rounded-[5px] bg-paper py-2 pl-2 pr-3 shadow-[inset_0_0_0_2px_var(--color-blue)] ${by === undefined ? "" : "z-[2]"}`}>
        {grip}
        {check}
        <BulletEditor versionId={versionId} bulletId={bulletId} original={original} override={override} on={on} uses={uses} isNew={isNew} onClose={() => onSelect(undefined)}>
          {on && <MoveButtons id={bulletId} name={text || "bullet"} index={index} count={count} onMove={(direction) => dispatch({ type: "version/moveBullet", id: versionId, parentId, bulletId, direction })} />}
        </BulletEditor>
      </li>
    );
  return (
    <li {...lift} className={`relative flex items-start gap-3 pl-2 ${held}`}>
      {grip}
      {check}
      <button type="button" id={`edit-${bulletId}`} onClick={() => onSelect(bulletId)} className="min-w-0 flex-1 rounded-[4px] px-1.5 py-2 text-left text-[15px] leading-snug transition-colors [overflow-wrap:anywhere] hover:bg-tint">
        <span className="sr-only">Edit: </span>
        <span className={on ? "" : "text-quiet"}>{text || <em>Empty bullet</em>}</span>
        <span className={`mt-0.5 block text-[14px] ${override !== undefined ? "font-semibold" : "text-quiet"}`}>{override !== undefined ? "Reworded for this resume" : usage(uses)}</span>
      </button>
    </li>
  );
});

interface EditorProps {
  versionId: Id;
  bulletId: Id;
  original: string;
  override?: string;
  on: boolean;
  uses: number;
  isNew: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

function BulletEditor({ versionId, bulletId, original, override, on, uses, isNew, onClose, children }: EditorProps) {
  const versionName = useApp((s) => s.versions[versionId]?.name ?? "");
  const [shared, setShared] = useState(isNew);
  const area = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const overridden = override !== undefined;
  // A bullet that is not on this resume can only be edited in the library.
  const everywhere = shared || !on;

  useEffect(() => {
    const node = area.current;
    node?.focus();
    node?.setSelectionRange(node.value.length, node.value.length);
  }, []);

  const change = (text: string) =>
    dispatch(everywhere && !overridden ? { type: "item/update", id: bulletId, patch: { text } } : { type: "version/override", id: versionId, bulletId, text });

  return (
    <div
      className="min-w-0 flex-1"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <label htmlFor={id} className="sr-only">
        Bullet wording
      </label>
      <textarea
        id={id}
        ref={area}
        rows={2}
        value={override ?? original}
        onChange={(event) => change(event.target.value.replace(/\n/g, " "))}
        placeholder="What did you do, and what changed because of it?"
        className="block w-full select-text rounded-[3px] px-1.5 py-1.5 text-[16px] font-medium leading-snug"
      />
      {overridden ? (
        <div className="mt-2 border-t border-line px-1.5 pt-2 text-[14px]">
          <p className="font-semibold">Reworded for this resume. In your library:</p>
          <p className="mt-0.5 text-quiet [overflow-wrap:anywhere]">{original || "Empty bullet"}</p>
          <div className="mt-1 flex flex-wrap gap-x-5">
            <TextButton
              onClick={() => {
                dispatch({ type: "version/resetOverride", id: versionId, bulletId });
                announce("Wording reset to the library version");
                area.current?.focus();
              }}
            >
              Reset wording
            </TextButton>
            <TextButton
              onClick={() => {
                dispatch({ type: "item/update", id: bulletId, patch: { text: override } });
                dispatch({ type: "version/resetOverride", id: versionId, bulletId });
                announce("Library updated with this wording");
                area.current?.focus();
              }}
            >
              Use this wording everywhere
            </TextButton>
          </div>
        </div>
      ) : on ? (
        <fieldset className="mt-1 px-1.5 text-[14px]">
          <legend className="sr-only">Where should this edit apply?</legend>
          {[
            { value: false, label: `Edit only in ${versionName || "this resume"}` },
            { value: true, label: uses > 1 ? `Edit in all ${uses} resumes that use it` : "Edit in the library" },
          ].map((option) => (
            <label key={String(option.value)} className="flex min-h-11 cursor-pointer items-center gap-2.5 [overflow-wrap:anywhere] desk:min-h-8">
              <input type="radio" name={`${id}-scope`} className="size-[18px] flex-none accent-blue" checked={shared === option.value} onChange={() => setShared(option.value)} />
              {option.label}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="px-1.5 text-[14px] text-quiet">Not on this resume. Edits change the library.</p>
      )}
      <div className="mt-2 flex items-center justify-between gap-3">
        <Button className="desk:min-h-9" onClick={onClose}>
          Done
        </Button>
        {children}
      </div>
    </div>
  );
}

export function DeletedRow({ versionId, itemId, title, canRestore }: { versionId: Id; itemId: Id; title: string; canRestore: boolean }) {
  return (
    <div className="my-2 border-l-4 border-alert bg-paper px-3 py-2">
      <p className="text-quiet line-through [overflow-wrap:anywhere]">{title}</p>
      <p className="text-[14px] font-semibold text-alert">Deleted from your library, so it no longer appears on this resume.</p>
      <div className="flex gap-6">
        {canRestore && (
          <TextButton onClick={() => (dispatch({ type: "item/restore", id: itemId }), announce("Restored to your library"))} aria-label={`Restore ${title}`}>
            Restore
          </TextButton>
        )}
        <TextButton onClick={() => (dispatch({ type: "version/removeReference", id: versionId, itemId }), announce("Removed from this resume"))} aria-label={`Remove ${title} from this resume`}>
          Remove
        </TextButton>
      </div>
    </div>
  );
}
