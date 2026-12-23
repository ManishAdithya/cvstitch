"use client";

import { useEffect, useRef, useState } from "react";
import { prefersStill } from "@/ui/motion";
import { painter } from "./paint";
import type { Sheet } from "./paint";
import { between, foldedPage, placer, smooth } from "./plane";
import type { Place } from "./plane";

const FLYING: Place = { x: 0.06, y: 0.05, z: 0, size: 1.02, roll: -20, heading: -56, tilt: -50 };
const FACING: Place = { x: 0, y: 0, z: 0, size: 1, roll: 0, heading: 0, tilt: 0 };
const LEAVING: Place = { x: 2.6, y: 1.5, z: -0.6, size: 1, roll: 24, heading: -62, tilt: -56 };
/** The planes around the main one. The third is the coloured one. */
const OTHERS: Place[] = [
  { x: -0.36, y: 0.47, z: -0.75, size: 0.62, roll: -26, heading: -60, tilt: -56 },
  { x: 0.36, y: 0.56, z: -0.7, size: 0.56, roll: 6, heading: -64, tilt: -52 },
  { x: -0.4, y: -0.42, z: 0.12, size: 0.6, roll: -14, heading: -70, tilt: -50 },
  { x: 0.52, y: -0.4, z: -0.35, size: 0.6, roll: -30, heading: -58, tilt: -54 },
  { x: 0.02, y: -0.62, z: -1, size: 0.5, roll: 4, heading: -66, tilt: -56 },
];
const SPIN = 1000;

interface Props {
  /** Pictures of the example resumes, and which one is chosen. */
  prints: string[];
  chosen: number;
}

/**
 * A resume that is a paper plane, unfolds to be read, and folds up again to be sent. Inside its
 * data-story parent there is one data-step per part of the story; where those are on the screen
 * decides how far it has got. With reduced motion it holds its first picture.
 */
export function Planes({ prints, chosen }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pick = useRef<(index: number) => void>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const box = stage.current;
    const sheet = canvas.current;
    const story = box?.closest("[data-story]");
    if (!box || !sheet || !story) return;
    const paint = painter(sheet);
    if (!paint) {
      setFailed(true);
      return;
    }
    const still = prefersStill();
    const steps = Array.from(story.querySelectorAll("[data-step]"));
    let size = { w: 1, h: 1, unit: 1, x: 0, fly: 1 };
    let progress = 0;
    let shown = 0;
    let next = 0;
    let turned = -Infinity;
    let frame = 0;
    let last = 0;
    let open = true;
    let visible = true;
    let ready = false;
    const lean = { x: 0, y: 0, toX: 0, toY: 0 };

    const measure = () => {
      const [w, h] = [box.clientWidth, box.clientHeight];
      // Beside the text the page gets the right-hand side. On a phone it gets the whole box.
      const beside = w >= 1024;
      const room = beside ? w * 0.46 : w;
      const unit = Math.min(h * (beside ? 0.84 : 0.9), (room * 0.92) / 0.7071);
      size = { w, h, unit, x: beside ? (w * 0.75 - w / 2) / unit : 0, fly: beside ? 1 : Math.min(1, w / unit / 1.2) };
      paint.resize(w, h, Math.min(2, devicePixelRatio));
    };
    /** 0 at the opening, 1 to 3 at the steps, more once the last one leaves. */
    const wanted = () => {
      if (still) return 0;
      const area = box.getBoundingClientRect();
      const eye = area.width >= 1024 ? innerHeight / 2 : (area.bottom + innerHeight) / 2;
      const middles = steps.map((node) => {
        const { top, height } = node.getBoundingClientRect();
        return top + height / 2 - eye;
      });
      const after = middles.findIndex((middle) => middle > 0);
      // At the very top of the page it is always a plane, however tall the window is.
      if (after === 0 || after === 1) return scrollY / Math.max(1, scrollY + middles[1]!);
      if (after < 0) return steps.length - 1 + Math.min(1, -middles[middles.length - 1]! / (innerHeight * 0.75));
      const from = middles[after - 1]!;
      return after - 1 - from / (middles[after]! - from);
    };
    const draw = (time: number) => {
      const p = progress;
      const wave = (speed: number, shift: number) => (still ? 0 : Math.sin((time / 1000) * speed + shift));
      // Unfolds on the way to the first step and folds on the way to the last.
      const fold = 1 - smooth(0.1, 0.92, p) + smooth(2.12, 2.9, p);
      const facing = smooth(0.12, 0.9, p) - smooth(2.3, 2.92, p);
      const away = smooth(3.08, 4, p);
      const hero = between(between({ ...FLYING, x: FLYING.x * size.fly, size: FLYING.size * size.fly }, FACING, facing), LEAVING, away);
      const live = 1 - facing;
      const spin = Math.min(1, (time - turned) / SPIN);
      hero.size *= 1 - Math.sin(spin * Math.PI) * 0.16;
      if (spin > 0.25) shown = next;
      hero.x += size.x;
      hero.y += wave(0.9, 0) * 0.014 * live;
      hero.roll += wave(0.7, 1) * 3 * live + lean.x * (live ? 10 : 6) + (spin < 1 ? 360 * (1 - (1 - spin) ** 3) : 0);
      hero.tilt += lean.y * 6;
      const sheets: Sheet[] = [{ corners: [], print: shown }];
      foldedPage(fold, placer(hero), sheets[0]!.corners);
      const gone = smooth(0.02, 0.75, p) - smooth(2.45, 3, p);
      if (gone < 1)
        OTHERS.forEach((place, i) => {
          // A phone has no room for the last one.
          if (i === 4 && !size.x) return;
          const way = gone * (2.2 + i * 0.25) + away * (2.4 + i * 0.2);
          const corners: number[] = [];
          foldedPage(1, placer({ ...place, size: place.size * size.fly, x: place.x * size.fly + (i === 2 && !size.x ? 0.18 : 0) + size.x + way, y: place.y + way * 0.55 + wave(0.8 + i * 0.13, i * 2) * 0.02, roll: place.roll + wave(0.6 + i * 0.1, i) * 5 + lean.x * 8 }), corners);
          sheets.push({ corners, print: i % 3, accent: i === 2 });
        });
      paint.draw(sheets, size.w / size.unit, size.h / size.unit);
      box.dataset.fold = fold.toFixed(2);
      box.dataset.print = String(shown);
    };
    const tick = (time: number) => {
      // The same speed on every screen, whatever its refresh rate.
      const pull = 1 - Math.exp(-Math.min(50, time - last) / 190);
      last = time;
      const goal = wanted();
      progress += (goal - progress) * pull;
      if (Math.abs(goal - progress) < 0.0005) progress = goal;
      lean.x += (lean.toX - lean.x) * pull;
      lean.y += (lean.toY - lean.y) * pull;
      draw(time);
      frame = visible && open ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (frame || !ready || !open) return;
      if (still) return draw(performance.now());
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    pick.current = (index) => {
      if (index === next) return;
      next = index;
      if (still) shown = index;
      else turned = performance.now();
      wake();
    };
    const point = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      lean.toX = event.clientX / innerWidth - 0.5;
      lean.toY = 0.5 - event.clientY / innerHeight;
    };
    const resized = new ResizeObserver(() => {
      measure();
      if (ready) draw(performance.now());
    });
    // Drawing stops completely when the planes are out of sight.
    const seen = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible) wake();
    });

    void Promise.all(
      prints.map(async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return image;
      }),
    ).then((images) => {
      if (!open) return;
      images.forEach((image) => paint.addPrint(image));
      ready = true;
      progress = wanted();
      measure();
      wake();
      box.dataset.ready = "";
    }, () => open && setFailed(true));
    resized.observe(box);
    seen.observe(box);
    addEventListener("pointermove", point, { passive: true });
    return () => {
      open = false;
      cancelAnimationFrame(frame);
      resized.disconnect();
      seen.disconnect();
      removeEventListener("pointermove", point);
    };
  }, [prints]);

  useEffect(() => pick.current?.(chosen), [chosen]);

  return (
    <div ref={stage} aria-hidden="true" data-testid="planes" className="planes">
      {failed ? <span style={{ backgroundImage: `url(${prints[chosen]})` }} /> : <canvas ref={canvas} />}
    </div>
  );
}
