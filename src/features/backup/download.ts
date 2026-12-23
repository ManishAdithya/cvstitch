import { toBackup } from "@/domain/backup";
import type { AppState } from "@/domain/types";
import { noteBackup } from "@/state/safety";
import { downloadFile } from "@/ui/download";

export function downloadBackup(state: AppState) {
  downloadFile(`cvstitch-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(toBackup(state), null, 2), "application/json");
  noteBackup();
}
