"use client";

import { memo, useEffect, useId, useRef, useState } from "react";
import { usedIn } from "@/domain/queries";
import type { Id } from "@/domain/types";
import { dispatch, useApp } from "@/state/store";
import { Button, MoveButtons, TextButton } from "@/ui/controls";
import { announce, focusLater } from "@/ui/focus";

interface Props {
  versionId: Id;
  parentId: Id;
  bulletId: Id;
  /** Position in this version, or -1 when the bullet is not included. */
  index: number;
  count: number;
  startOpen?: boolean;
}

export const BulletRow = memo(function BulletRow({ versionId, parentId, bulletId, index, count, startOpen = false }: Props) {
  const bullet = useApp((s) => s.items[bulletId]);
  const override = useApp((s) => s.versions[versionId]?.overrides[bulletId]);
  const [open, setOpen] = useState(startOpen);
  const original = bullet?.kind === "bullet" ? bullet.text : "";
  const text = override ?? original;
  const on = index >= 0;
  const checkId = `bullet-${bulletId}`;

  if (on && (!bullet || bullet.deletedAt)) return <DeletedRow versionId={versionId} itemId={bulletId} title={text || "This bullet"} canRestore={!!bullet} />;
  if (on && open)
    return (
      <BulletEditor
        versionId={versionId}
        bulletId={bulletId}
        original={original}
        override={override}
        isNew={startOpen}
        onClose={() => {
          setOpen(false);
          if (!text.trim() && !original.trim()) {
            dispatch({ type: "item/delete", id: bulletId });
            dispatch({ type: "version/removeReference", id: versionId, itemId: bulletId });
          } else focusLater(`edit-${bulletId}`);
        }}
      />
    );
  return (
    <li className="flex items-start gap-3 py-1">
      <span className="grid h-11 place-items-center split:h-9">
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
      {on ? (
        <button type="button" id={`edit-${bulletId}`} onClick={() => setOpen(true)} aria-label={`Edit: ${text || "empty bullet"}`} className="min-w-0 flex-1 py-2.5 text-left underline-offset-4 [overflow-wrap:anywhere] hover:underline split:py-1.5">
          {text || <em className="text-mute">Empty bullet</em>}
          {override !== undefined && <span className="mt-0.5 block text-[14px] font-medium text-mute">Reworded here</span>}
        </button>
      ) : (
        <label htmlFor={checkId} className="min-w-0 flex-1 py-2.5 text-[#666] [overflow-wrap:anywhere] split:py-1.5">
          {text || "Empty bullet"}
        </label>
      )}
      {on && <MoveButtons id={bulletId} name={text || "bullet"} index={index} count={count} onMove={(direction) => dispatch({ type: "version/moveBullet", id: versionId, parentId, bulletId, direction })} />}
    </li>
  );
});

interface EditorProps {
  versionId: Id;
  bulletId: Id;
  original: string;
  override?: string;
  isNew: boolean;
  onClose: () => void;
}

function BulletEditor({ versionId, bulletId, original, override, isNew, onClose }: EditorProps) {
  const versionName = useApp((s) => s.versions[versionId]?.name ?? "");
  const uses = useApp((s) => usedIn(s.versions, bulletId).length);
  const [everywhere, setEverywhere] = useState(isNew);
  const area = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const overridden = override !== undefined;

  useEffect(() => {
    const node = area.current;
    node?.focus();
    node?.setSelectionRange(node.value.length, node.value.length);
  }, []);

  const change = (text: string) =>
    dispatch(everywhere && !overridden ? { type: "item/update", id: bulletId, patch: { text } } : { type: "version/override", id: versionId, bulletId, text });

  return (
    <li className="pb-6 pt-2" onKeyDown={(event) => event.key === "Escape" && onClose()}>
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
        className="block w-full border-b-2 border-[#767676] bg-transparent focus:border-ink focus:shadow-[0_1px_0_currentColor] pb-3 text-[clamp(20px,3.4cqw,25px)] font-medium leading-[1.32] tracking-[-0.018em] outline-transparent"
      />
      {overridden ? (
        <div className="mt-3 text-[15px]">
          <p className="font-semibold">Original in your library</p>
          <p className="mt-1 text-mute [overflow-wrap:anywhere]">{original || "Empty bullet"}</p>
          <div className="mt-2 flex flex-wrap gap-x-6">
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
      ) : (
        <fieldset className="mt-2 flex flex-wrap gap-x-6 text-[15px]">
          <legend className="sr-only">Where should this edit apply?</legend>
          {[
            { value: false, label: `Edit only in ${versionName || "this resume"}` },
            { value: true, label: uses > 1 ? `Edit in all ${uses} resumes that use it` : "Edit in the library" },
          ].map((option) => (
            <label key={String(option.value)} className="flex min-h-11 cursor-pointer items-center gap-2.5">
              <input type="radio" name={`${id}-scope`} className="size-[18px] accent-ink" checked={everywhere === option.value} onChange={() => setEverywhere(option.value)} />
              {option.label}
            </label>
          ))}
        </fieldset>
      )}
      <Button className="mt-3" onClick={onClose}>
        Done
      </Button>
    </li>
  );
}

export function DeletedRow({ versionId, itemId, title, canRestore }: { versionId: Id; itemId: Id; title: string; canRestore: boolean }) {
  return (
    <li className="my-2 list-none border-l-2 border-alert pl-4">
      <p className="text-mute line-through [overflow-wrap:anywhere]">{title}</p>
      <p className="text-[15px] font-medium text-alert">Deleted from your library, so it no longer appears on this resume.</p>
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
    </li>
  );
}
