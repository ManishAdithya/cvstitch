import { memo } from "react";

const WIDTH = 34;

/** A measuring tape in real page millimetres. Decorative: the fit message says the same in words. */
export const Tape = memo(function Tape({ mm, pixelsPerMm, className = "" }: { mm: number; pixelsPerMm: number; className?: string }) {
  const height = mm * pixelsPerMm;
  const marks = Array.from({ length: Math.floor(mm) }, (_, i) => i + 1);
  const ticks = marks.map((at) => `M0 ${(at * pixelsPerMm).toFixed(2)}h${at % 10 === 0 ? 11 : at % 5 === 0 ? 8 : 4}`).join("");
  return (
    <svg aria-hidden="true" width={WIDTH} height={height} className={`flex-none bg-tape text-onthread ${className}`}>
      <path d={ticks} stroke="currentColor" strokeWidth="0.8" />
      {marks
        .filter((at) => at % 10 === 0 && at < mm - 2)
        .map((at) => (
          <text key={at} x={WIDTH - 3} y={at * pixelsPerMm + 3.5} textAnchor="end" fontSize="10" fontWeight="600" fill="currentColor">
            {at}
          </text>
        ))}
    </svg>
  );
});
