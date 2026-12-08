/**
 * Kept out of awe.ts on purpose: awe.ts pulls in GSAP, and App used to import
 * this check from there, which put GSAP in the entry graph and made the
 * dynamic import of the awe system a no-op.
 */
export const checkReducedMotion = () => {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};
