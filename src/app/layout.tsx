import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Carlito, Hanken_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { AppRoot } from "@/ui/AppRoot";
import "./globals.css";
import "@/resume/resume.css";

// next/font downloads these at build time and serves them from our own domain.
const display = Bodoni_Moda({ subsets: ["latin", "latin-ext"], axes: ["opsz"], variable: "--font-bodoni" });
const body = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-hanken" });
// A static font, not a variable one: Chromium embeds it as ordinary TrueType, which resume parsers read reliably.
const resume = Carlito({ subsets: ["latin", "latin-ext"], weight: ["400", "700"], variable: "--font-resume" });

export const metadata: Metadata = {
  title: { default: "CVStitch", template: "%s · CVStitch" },
  description: "Keep one library of your experience and build a one-page resume for each job. Everything stays in your browser.",
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${resume.variable}`}>
      <body>
        <AppRoot>{children}</AppRoot>
      </body>
    </html>
  );
}
