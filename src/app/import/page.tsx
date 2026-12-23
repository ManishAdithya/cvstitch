import type { Metadata } from "next";
import { ImportPage } from "@/features/import/ImportPage";

export const metadata: Metadata = { title: "Import a resume" };

export default function Page() {
  return <ImportPage />;
}
