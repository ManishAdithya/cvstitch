"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

/** The native dialog element traps focus and closes on Escape. React removes it from the page, so focus is returned by hand. */
export function Dialog({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(event) => (event.preventDefault(), onClose())} className="w-[min(560px,calc(100vw-32px))] max-w-none bg-paper p-6 text-ink sm:p-10">
      <h2 id={id} className="display-small text-[30px]">
        {title}
      </h2>
      <div className="mt-4 space-y-5 text-[16px]">{children}</div>
      <div className="mt-8 flex flex-wrap gap-3">{actions}</div>
    </dialog>
  );
}
