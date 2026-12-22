import type { Metadata } from "next";
import { Suspense } from "react";
import { BackupPage } from "@/features/backup/BackupPage";

export const metadata: Metadata = { title: "Backup" };

export default function Page() {
  return (
    <Suspense>
      <BackupPage />
    </Suspense>
  );
}
