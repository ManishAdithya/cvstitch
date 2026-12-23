"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { Direction } from "@/domain/actions";
import { announce, focusLater } from "./focus";
import { ArrowDown, ArrowUp } from "./icons";

const BASE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[5px] px-5 text-[15px] font-bold transition-[background-color,transform] duration-150 active:translate-y-px";
const TONES = {
  solid: "bg-thread text-onthread hover:bg-[#ff7759]",
  light: "bg-paper text-ink hover:bg-[#dbe7e3]",
  line: "border border-current hover:bg-current/10",
  danger: "bg-alert text-paper hover:bg-[#861a14]",
};
type Tone = keyof typeof TONES;

const Stitch = () => (
  <svg className="stitch-line" aria-hidden="true">
    <rect width="100%" height="100%" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="8 6" />
  </svg>
);

export function Button({ tone = "solid", className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button type="button" className={`${BASE} ${TONES[tone]} ${tone === "solid" ? "stitch" : ""} ${className}`} {...props}>
      {props.children}
      {tone === "solid" && <Stitch />}
    </button>
  );
}

export function ButtonLink({ href, tone = "solid", children }: { href: string; tone?: Tone; children: ReactNode }) {
  return (
    <Link href={href} className={`${BASE} ${TONES[tone]} ${tone === "solid" ? "stitch" : ""}`}>
      {children}
      {tone === "solid" && <Stitch />}
    </Link>
  );
}

export function TextButton({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`link min-h-11 text-[14.5px] font-semibold split:min-h-8 ${className}`} {...props} />;
}

interface MoveProps {
  id: string;
  name: string;
  index: number;
  count: number;
  onMove: (direction: Direction) => void;
}

/** Stays focusable at either end (aria-disabled), so keyboard users never lose their place. */
export function MoveButtons({ id, name, index, count, onMove }: MoveProps) {
  const button = (direction: Direction) => {
    const atEnd = direction === "up" ? index <= 0 : index >= count - 1;
    const Arrow = direction === "up" ? ArrowUp : ArrowDown;
    const buttonId = `move-${id}-${direction}`;
    return (
      <button
        type="button"
        id={buttonId}
        aria-label={`Move ${name.slice(0, 80)} ${direction}`}
        aria-disabled={atEnd}
        className={`grid size-11 place-items-center rounded-[4px] transition-colors desk:size-8 ${atEnd ? "cursor-default opacity-35" : "hover:bg-current/12 [&>svg]:transition-transform [&>svg]:duration-150 active:[&>svg]:scale-75"}`}
        onClick={() => {
          if (atEnd) return;
          onMove(direction);
          announce(`Moved to position ${index + (direction === "up" ? 0 : 2)} of ${count}`);
          focusLater(buttonId);
        }}
      >
        <Arrow />
      </button>
    );
  };
  return (
    <span className="flex flex-none">
      {button("up")}
      {button("down")}
    </span>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  multiline?: boolean;
  large?: boolean;
  autoFocus?: boolean;
  type?: string;
  autoComplete?: string;
}

export function Field({ label, value, onChange, hint, error, multiline, large, autoFocus, type = "text", autoComplete = "off" }: FieldProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  const note = error ?? hint;
  const shared = {
    id,
    ref,
    value,
    autoComplete,
    "aria-describedby": note ? `${id}-note` : undefined,
    "aria-invalid": error ? true : undefined,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    className: `mt-1 block w-full rounded-[4px] border border-field bg-paper px-3 py-2.5 transition-colors hover:border-ink ${large ? "text-[18px] font-medium leading-[1.4]" : "text-[16px]"}`,
  };
  return (
    <div>
      <label htmlFor={id} className={"text-[14px] font-semibold"}>
        {label}
      </label>
      {multiline ? <textarea rows={large ? 3 : 4} {...shared} /> : <input type={type} {...shared} />}
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-[14px] ${error ? "text-alert" : "text-sage"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

/** The dots that show something can be dragged. On a touch screen it is the only place that starts a drag. */
export const Grip = ({ className = "" }: { className?: string }) => (
  <span aria-hidden="true" data-handle="" className={`grid h-11 flex-none cursor-(--cursor-move) touch-none place-items-center ${className}`}>
    <svg width="10" height="16" fill="currentColor">
      {[2, 8, 14].flatMap((y) => [2, 8].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
    </svg>
  </span>
);

/** Where a dragged thing would land. */
export const DropLine = ({ at }: { at: number }) => <div aria-hidden="true" data-testid="drop-line" className="pointer-events-none absolute inset-x-0 z-[3] h-1 bg-thread transition-[top] duration-150" style={{ top: at - 2 }} />;
