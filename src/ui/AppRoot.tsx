"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { downloadBackup } from "@/features/backup/download";
import { store, useSaveStatus } from "@/state/store";
import { ANNOUNCER_ID } from "./focus";

export function AppRoot({ children }: { children: ReactNode }) {
  const status = useSaveStatus();
  useEffect(() => void store.start(), []);
  const failed = status === "failed" || status === "unavailable";
  return (
    <div className="min-h-dvh">
      <a href="#main" className="absolute left-4 top-0 z-50 -translate-y-full bg-ink px-4 py-3 text-paper focus:translate-y-4">
        Skip to content
      </a>
      <div role="alert">
        {failed && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-alert px-5 py-3 text-[15px] text-paper split:px-12">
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
      {status === "loading" ? <p className="p-12 text-mute">Opening your library…</p> : children}
      <div id={ANNOUNCER_ID} aria-live="polite" className="sr-only" />
    </div>
  );
}
