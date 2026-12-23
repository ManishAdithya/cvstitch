import Link from "next/link";

/** A paper plane. */
export const Mark = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 44 34" fill="currentColor" aria-hidden="true" className={`flex-none ${className}`}>
    <path d="M42 1L1 17l12 5z" />
    <path d="M42 1L17 24l12 6z" />
    <path d="M13.500 24.500l.5 8.500 4.500-6z" className="fill-accent" />
  </svg>
);

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`logo flex min-h-11 flex-none items-center gap-2 ${className}`}>
      <Mark className="w-[30px]" />
      <span className="text-[19px] font-extrabold tracking-[-0.045em] [font-stretch:118%] md:text-[21px]">CVStitch</span>
    </Link>
  );
}
