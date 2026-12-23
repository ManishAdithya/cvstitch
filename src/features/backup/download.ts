import { toBackup } from "@/domain/backup";
import type { AppState } from "@/domain/types";
import { noteBackup } from "@/state/safety";

export function downloadBackup(state: AppState) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(toBackup(state), null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `cvstitch-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  noteBackup();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
