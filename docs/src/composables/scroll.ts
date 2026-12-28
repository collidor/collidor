/** Offset that clears the sticky 60px header. */
export const HEADER_OFFSET = 76;

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/** Scroll to `#hash` (if the element exists yet). Returns whether it was found. */
export function scrollToHash(hash: string): boolean {
  if (!hash || hash === "#") return false;
  const id = decodeURIComponent(hash.slice(1));
  const el = document.getElementById(id);
  if (!el) return false;
  const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  return true;
}
