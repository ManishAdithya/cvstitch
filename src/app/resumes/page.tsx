import type { Metadata } from "next";
import { Suspense } from "react";
import { ResumesPage } from "@/features/resumes/ResumesPage";

export const metadata: Metadata = { title: "My resumes" };

export default function Page() {
  return (
    <Suspense>
      <ResumesPage />
    </Suspense>
  );
}
