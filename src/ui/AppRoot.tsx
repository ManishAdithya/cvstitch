"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { downloadBackup } from "@/features/backup/download";
import { SafetyNotice } from "@/features/backup/SafetyNotice";
import { store, useSaveStatus } from "@/state/store";
import { UndoNote, useUndoKeys } from "./Undo";
import { ANNOUNCER_ID } from "./focus";

export function AppRoot({ children }: { children: ReactNode }) {
  const status = useSaveStatus();
  // The landing page needs no data, so it never waits for storage.
  const landing = usePathname() === "/";
  useEffect(() => void store.start(), []);
  useUndoKeys(!landing);
  const failed = status === "failed" || status === "unavailable";
  return (
    <div className="group/app flex min-h-dvh flex-col has-data-editor:h-dvh">
      <a href="#main" className="absolute left-4 top-0 z-50 -translate-y-full bg-paper px-4 py-3 font-semibold text-ink focus:translate-y-4">
        Skip to content
      </a>
      <div role="alert">
        {failed && !landing && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-alert px-5 py-3 text-[15px] text-paper split:px-10">
            <p className="max-w-[80ch] flex-1">
              {status === "failed"
                ? "Your last change could not be saved. The browser's storage may be full. Your work is still open here, so download a backup before closing this tab."
                : "This browser is not letting CVStitch store data, so nothing will be saved when you close this tab. Private windows and strict settings can cause this."}
            </p>
            <span className="flex gap-5">
              {status === "failed" && (
                <button type="button" className="link min-h-11 font-semibold" onClick={() => void store.save()}>
                  Try again
                </button>
              )}
              <button type="button" className="link min-h-11 font-semibold" onClick={() => downloadBackup(store.state)}>
                Download backup
              </button>
            </span>
          </div>
        )}
      </div>
      <SafetyNotice ready={status !== "loading" && !failed} />
      {status === "loading" && !landing ? (
        <div className="bg-ground flex-1">
          <p className="p-10 text-quiet">Opening your library…</p>
        </div>
      ) : (
        children
      )}
      {!landing && <UndoNote />}
      <div id={ANNOUNCER_ID} aria-live="polite" className="sr-only" />
    </div>
  );
}
