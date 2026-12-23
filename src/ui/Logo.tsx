import Link from "next/link";

const V = "M30.3 12h11.2l5.5 18.3L52.5 12h11.2L51.7 52h-9.4Z";
/** Every letter but the V, cut at the same slant as the V's sides. */
const LETTERS =
  "M26.13 12.43A20 20 0 1 0 36.22 46.06L34.4 40H29A10 10 0 1 1 27.36 23H29.3ZM97 12L94.1 21.6H76.6a2.8 2.8 0 0 0 0 5.6H84.4a12.4 12.4 0 0 1 0 24.8H55.9L58.8 42.4H84.4a2.8 2.8 0 0 0 0-5.6H76.6a12.4 12.4 0 0 1 0-24.8ZM104.5 15.5l10-3v11h6V32h-6v7.5q0 4 4 4h2V52h-5q-11 0-11-11V32h-5v-8.500h5ZM125 23.5h10V52h-10ZM130 10a5.3 5.3 0 1 1 0 10.6a5.3 5.3 0 1 1 0-10.6ZM144.5 15.5l10-3v11h6V32h-6v7.5q0 4 4 4h2V52h-5q-11 0-11-11V32h-5v-8.500h5ZM180.89 24.3A14.2 14.2 0 1 0 187.6 46.66L186.08 41.6H180.55A5.2 5.2 0 1 1 180.93 34.4H183.92ZM192 12h10v14.2q3-3.2 7.5-3.2q10.5 0 10.5 11.5V52h-10V36q0-4.5-4-4.5t-4 4.5v16h-10Z";

/** The name, drawn as one piece. The letters take the text colour around them. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`flex min-h-11 flex-none items-center ${className}`}>
      <svg viewBox="2 10 218 42.3" fill="currentColor" aria-hidden="true" className="h-auto w-[104px] md:w-[122px]">
        <path d={LETTERS} />
        <path d={V} className="fill-thread" />
      </svg>
      <span className="sr-only">CVStitch</span>
    </Link>
  );
}
