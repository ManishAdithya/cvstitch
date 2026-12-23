"use client";

import { useRef, useState } from "react";
import { Backdrop } from "@/ui/Backdrop";
import { Reveal } from "@/ui/motion";

/** The demo video. Nothing is downloaded but its first picture until someone presses play. */
export function DemoVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  return (
    <section id="demo" aria-labelledby="demo-title" className="sheet sheet-left under on-light scroll-mt-20">
      <Backdrop art="drift" />
      <div className="mx-auto max-w-[1440px] px-5 py-14 split:px-10 split:py-20">
        <Reveal className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <h2 id="demo-title" className="display text-[clamp(42px,6.6vw,96px)]">
            See how it works
          </h2>
          <p className="max-w-[36ch] text-[19px]">From an empty library to a finished resume, in 45 seconds. With sound.</p>
        </Reveal>
        <div className="film mt-8 split:mt-10" data-started={started ? "" : undefined}>
          <video
            ref={video}
            controls={started}
            playsInline
            preload="none"
            poster="/demo.jpg"
            width={1920}
            height={1080}
            tabIndex={started ? 0 : -1}
            aria-label="Demo: write your work down once, add any section, name the job, untick until it fits, then save it and send it"
            onEnded={() => {
              // Back to the first picture, with the button to watch it again.
              video.current?.load();
              setStarted(false);
            }}
          >
            <source src="/demo.mp4" type="video/mp4" />
            <track kind="captions" src="/demo.vtt" srcLang="en" label="English" />
          </video>
          {!started && (
            <button
              type="button"
              aria-label="Play the demo video"
              onClick={() => {
                setStarted(true);
                video.current?.play().catch(() => {});
                video.current?.focus();
              }}
            >
              <svg viewBox="0 0 44 34" aria-hidden="true">
                <path d="M42 1L1 17l12 5z" />
                <path d="M42 1L17 24l12 6z" />
                <path d="M13.500 24.500l.5 8.500 4.500-6z" />
              </svg>
              <span>Play</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
