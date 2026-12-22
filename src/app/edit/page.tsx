import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorPage } from "@/features/editor/EditorPage";

export const metadata: Metadata = { title: "Edit resume" };

export default function Page() {
  return (
    <Suspense>
      <EditorPage />
    </Suspense>
  );
}
