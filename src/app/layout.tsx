import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AppRoot } from "@/ui/AppRoot";
import "./globals.css";
import "@/resume/resume.css";

const body = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-schibsted" });

// Fixed-weight Source Serif 4 files. Google serves it as a variable font, which Chromium
// embeds in PDFs as Type 3, a format that some resume parsers read badly.
const resume = localFont({
  src: [
    { path: "../resume/fonts/source-serif-4-latin-400-normal.woff2", weight: "400" },
    { path: "../resume/fonts/source-serif-4-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-resume",
  adjustFontFallback: false,
});
const resumeExtended = localFont({
  src: [
    { path: "../resume/fonts/source-serif-4-latin-ext-400-normal.woff2", weight: "400" },
    { path: "../resume/fonts/source-serif-4-latin-ext-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-resume-extended",
  adjustFontFallback: false,
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "CVStitch", template: "%s · CVStitch" },
  description: "Write your experience once, pick what suits each job, and save a clean one-page resume as a PDF. Free, with no sign-up.",
};
export const viewport: Viewport = { themeColor: "#0a3633" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${resume.variable} ${resumeExtended.variable}`}>
      <body>
        <AppRoot>{children}</AppRoot>
      </body>
    </html>
  );
}
