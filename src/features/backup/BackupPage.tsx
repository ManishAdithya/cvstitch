"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_BACKUP_BYTES, parseBackup } from "@/domain/backup";
import { bulletCount, sortedVersions } from "@/domain/queries";
import type { AppState } from "@/domain/types";
import { dispatch, store, useApp } from "@/state/store";
import { Button } from "@/ui/controls";
import { Dialog } from "@/ui/Dialog";
import { announce } from "@/ui/focus";
import { CountUp } from "@/ui/motion";
import { Page } from "@/ui/Shell";
import { downloadBackup } from "./download";

interface Pending {
  fileName: string;
  state: AppState;
  warnings: string[];
}

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const describe = (state: AppState) => `${plural(Object.keys(state.versions).length, "resume")} and ${plural(Object.values(state.items).filter((item) => !item.deletedAt && item.kind !== "settings").length, "library item")}`;

export function BackupPage() {
  const state = useApp((s) => s);
  const input = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState<Pending>();
  const [done, setDone] = useState("");
  const isEmpty = !Object.keys(state.items).length && !Object.keys(state.versions).length;

  const read = async (file: File) => {
    setErrors([]);
    setDone("");
    if (file.size > MAX_BACKUP_BYTES) return setErrors(["This file is larger than 10 MB, so it is not a CVStitch backup."]);
    const result = parseBackup(await file.text().catch(() => ""));
    if (result.ok) setPending({ fileName: file.name, state: result.state, warnings: result.warnings });
    else setErrors(result.errors);
  };
  const finish = (action: "state/add" | "state/replace") => {
    if (!pending) return;
    dispatch({ type: action, state: pending.state });
    setPending(undefined);
    setDone(action === "state/add" ? "Added. Nothing you already had was changed." : "Your library and resumes now match the backup.");
    announce("Import finished");
  };

  return (
    <Page>
      <div className="mx-auto max-w-[1360px] px-5 pb-16 split:px-10">
      <h1 className="display rise pb-8 pt-9 text-[clamp(48px,8vw,88px)]">Backup</h1>
      <div className="grid items-start gap-8 split:grid-cols-[minmax(0,1fr)_minmax(300px,400px)]">
      <div className="on-light rise rounded-[6px] px-5 sm:px-8">
      <section className="py-8">
        <h2 className="heading text-[24px]">Download a copy</h2>
        <p className="mb-5 mt-2 max-w-[58ch] text-quiet">Your data lives only in this browser. Clearing site data or losing this device would remove it, so keep a copy somewhere safe.</p>
        <Button onClick={() => downloadBackup(store.state)} disabled={isEmpty} className="disabled:cursor-not-allowed disabled:bg-line disabled:shadow-none disabled:text-quiet">
          Download backup
        </Button>
      </section>
      <section className="border-t border-line py-8">
        <h2 className="heading text-[24px]">Bring in a backup</h2>
        <p className="mb-5 mt-2 max-w-[58ch] text-quiet">The file is checked first. Nothing changes until you choose what to do with it.</p>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          aria-label="Backup file"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void read(file);
          }}
        />
        <Button tone="line" onClick={() => input.current?.click()}>
          Choose a file
        </Button>
        <div role="alert">
          {errors.length > 0 && (
            <div className="mt-6 max-w-[64ch] border-l-2 border-alert pl-4">
              <p className="font-semibold text-alert">This file was not imported. Your data has not changed.</p>
              <ul className="mt-1">
                {errors.map((error) => (
                  <li key={error} className="[overflow-wrap:anywhere]">
                    {error}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {done && <p className="mt-6 font-semibold">{done}</p>}
      </section>
      </div>
      <Stored state={state} />
      </div>
      </div>
      {pending && (
        <Dialog
          title="Import this backup?"
          onClose={() => setPending(undefined)}
          actions={
            <>
              <Button onClick={() => finish("state/add")}>{isEmpty ? "Import" : "Add to what I have"}</Button>
              {!isEmpty && (
                <Button
                  tone="danger"
                  onClick={() => {
                    downloadBackup(store.state);
                    finish("state/replace");
                  }}
                >
                  Replace everything
                </Button>
              )}
              <Button tone="line" onClick={() => setPending(undefined)}>
                Cancel
              </Button>
            </>
          }
        >
          <p className="[overflow-wrap:anywhere]">
            <strong>{pending.fileName}</strong> holds {describe(pending.state)}.
          </p>
          {pending.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
          {!isEmpty && (
            <>
              <p>
                <strong>Add</strong> keeps everything you have, including your profile, and may create duplicates.
              </p>
              <p>
                <strong>Replace</strong> removes your current {describe(state)}. A backup of them is downloaded first.
              </p>
            </>
          )}
        </Dialog>
      )}
    </Page>
  );
}

function Stored({ state }: { state: AppState }) {
  const rows = [
    [sortedVersions(state.versions).length, "resume", "resumes"],
    [Object.values(state.items).filter((item) => item.kind !== "bullet" && item.kind !== "profile" && item.kind !== "settings" && !item.deletedAt).length, "library item", "library items"],
    [bulletCount(state.items), "bullet", "bullets"],
  ] as const;
  const [kept, setKept] = useState<boolean>();
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setKept, () => undefined);
  }, []);
  return (
    <aside aria-label="What is stored">
      <dl>
        {rows.map(([count, one, many]) => (
          <div key={many} className="flex flex-row-reverse items-baseline justify-between border-b border-line-strong py-3">
            <dt className="text-[17px] text-quiet">{count === 1 ? one : many}</dt>
            <dd className="display text-[72px]">
              <CountUp value={count} />
            </dd>
          </div>
        ))}
      </dl>
      {kept !== undefined && <p className="mt-4 text-[15px] text-quiet">{kept ? "This browser has agreed to keep your data, even if the device runs low on space." : "This browser may delete saved data if the device runs low on space, so keep a backup."}</p>}
    </aside>
  );
}
