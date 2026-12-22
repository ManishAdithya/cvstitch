/** Moves focus after React has updated the page. */
export function focusLater(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

export const ANNOUNCER_ID = "announcer";

/** Reads a short message to screen reader users. */
export function announce(message: string) {
  const region = document.getElementById(ANNOUNCER_ID);
  if (!region) return;
  region.textContent = "";
  setTimeout(() => (region.textContent = message), 50);
}
