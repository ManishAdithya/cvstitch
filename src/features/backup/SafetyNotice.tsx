"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Notice } from "@/domain/safety";
import { dismissNotice, refreshNotice, useNotice } from "@/state/safety";
import { store } from "@/state/store";
import { Button } from "@/ui/controls";
import { announce } from "@/ui/focus";
import { downloadBackup } from "./download";

const TEXT: Record<Notice, { title: string; text: string; dismiss: string }> = {
  "in-app": {
    title: "Open this page in Chrome or Safari first",
    text: "You are in an app’s built-in browser. Resumes you make here may be missing when you come back.",
    dismiss: "Continue here",
  },
  backup: {
    title: "Keep a copy of your resumes",
    text: "You have changes that are not in a backup. Your resumes are stored only in this browser, so download a copy to be safe.",
    dismiss: "Not now",
  },
  safari: {
    title: "Safari may delete your resumes",
    text: "It can clear them if you don’t open this site for about a week. Download a backup when you finish.",
    dismiss: "Got it",
  },
};

/** One message at a time, above the page. */
export function SafetyNotice({ ready }: { ready: boolean }) {
  const path = usePathname();
  const notice = useNotice();
  const [copy, setCopy] = useState("Copy link");
  useEffect(() => {
    if (!ready) return;
    const refresh = () => refreshNotice(store.state, path === "/");
    refresh();
    window.addEventListener("afterprint", refresh);
    return () => window.removeEventListener("afterprint", refresh);
  }, [path, ready]);
  useEffect(() => {
    if (notice) announce(`${TEXT[notice].title}. ${TEXT[notice].text}`);
  }, [notice]);

  if (!notice || !ready) return null;
  const { title, text, dismiss } = TEXT[notice];
  const copyLink = () =>
    navigator.clipboard.writeText(location.origin).then(
      () => (setCopy("Link copied"), announce("Link copied")),
      () => setCopy("Use the app’s menu"),
    );
  return (
    <aside aria-label="Keep your resumes safe" className="on-light appear relative z-30 flex flex-none flex-wrap items-center gap-x-8 gap-y-2 border-b-4 border-ink px-5 py-3 split:px-10">
      <div className="min-w-0 flex-1 basis-[320px]">
        <h2 className="heading text-[17px]">{title}</h2>
        <p className="max-w-[90ch] text-[15px]">{text}</p>
      </div>
      <span className="flex items-center gap-5">
        {notice === "in-app" ? (
          <Button onClick={() => void copyLink()}>{copy}</Button>
        ) : (
          <Button
            onClick={() => {
              downloadBackup(store.state);
              announce("Backup downloaded");
            }}
          >
            Download backup
          </Button>
        )}
        <button type="button" className="link min-h-11 text-[15px] font-semibold" onClick={dismissNotice}>
          {dismiss}
        </button>
      </span>
    </aside>
  );
}
