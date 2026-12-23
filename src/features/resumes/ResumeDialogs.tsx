"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { newId } from "@/domain/factory";
import type { Version } from "@/domain/types";
import { dispatch } from "@/state/store";
import { Button, Field } from "@/ui/controls";
import { Dialog } from "@/ui/Dialog";
import { announce } from "@/ui/focus";

export function VersionDialog({ version, onClose }: { version?: Version; onClose: () => void }) {
  const router = useRouter();
  const formId = useId();
  const [name, setName] = useState(version?.name ?? "");
  const [role, setRole] = useState(version?.role ?? "");
  const [include, setInclude] = useState<"everything" | "nothing">("everything");
  const [error, setError] = useState<string>();

  const submit = () => {
    if (!name.trim()) return setError("Give this resume a name, such as the company.");
    if (version) {
      dispatch({ type: "version/rename", id: version.id, name: name.trim(), role: role.trim() });
      announce("Renamed");
      return onClose();
    }
    const id = newId();
    dispatch({ type: "version/create", id, name: name.trim(), role: role.trim(), include });
    router.push(`/edit?v=${id}`);
  };

  return (
    <Dialog
      title={version ? "Rename resume" : "New resume"}
      onClose={onClose}
      actions={
        <>
          <Button type="submit" form={formId}>
            {version ? "Save name" : "Create resume"}
          </Button>
          <Button tone="line" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <form id={formId} noValidate className="space-y-5" onSubmit={(event) => (event.preventDefault(), submit())}>
        <Field autoFocus label="Company or name" value={name} error={error} onChange={(value) => (setName(value), setError(undefined))} />
        <Field label="Role" value={role} onChange={setRole} />
        {!version && (
          <fieldset>
            <legend className="text-[14px] font-semibold">Start with</legend>
            {(
              [
                ["everything", "Everything in your library, then remove what you don't need"],
                ["nothing", "An empty page, then add what you need"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="radio" name="include" className="size-5 flex-none accent-blue" checked={include === value} onChange={() => setInclude(value)} />
                {label}
              </label>
            ))}
          </fieldset>
        )}
      </form>
    </Dialog>
  );
}

export function DeleteVersionDialog({ version, onClose, onDeleted }: { version: Version; onClose: () => void; onDeleted?: () => void }) {
  return (
    <Dialog
      title={`Delete ${version.name}?`}
      onClose={onClose}
      actions={
        <>
          <Button
            tone="danger"
            onClick={() => {
              onClose();
              onDeleted?.();
              dispatch({ type: "version/delete", id: version.id });
              announce("Resume deleted");
            }}
          >
            Delete resume
          </Button>
          <Button tone="line" onClick={onClose}>
            Keep it
          </Button>
        </>
      }
    >
      <p>This removes the resume and any wording written only for it. Your library stays as it is.</p>
    </Dialog>
  );
}
