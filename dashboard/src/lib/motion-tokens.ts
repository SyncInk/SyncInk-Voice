/**
 * SyncInk Motion Design System — Centralized Tokens
 *
 * Every animation references these calibrated constants for consistent,
 * zero-bounce tactile responsiveness across desktop and mobile.
 */

export const duration = {
  /** Button press, checkbox toggle */
  micro: 0.12,
  /** Hover states, focus rings, icon transitions */
  fast: 0.18,
  /** Dropdowns, tooltips, small panels */
  normal: 0.25,
  /** Modal entrance, meaningful section reveals */
  emphasis: 0.35,
  /** Page-level transitions */
  slow: 0.5,
} as const;

export const ease = {
  /** Standard deceleration — entrances and state changes */
  out: [0.32, 0.72, 0, 1] as [number, number, number, number],
  /** Standard acceleration — exits */
  in: [0.4, 0, 1, 0.6] as [number, number, number, number],
  /** Symmetric — reversible transitions (expand/collapse) */
  inOut: [0.4, 0, 0.2, 1] as [number, number, number, number],
} as const;

export const spring = {
  /** Snappy, no overshoot — buttons, interactive controls */
  snappy: { type: 'spring' as const, stiffness: 400, damping: 30 },
  /** Damped fluid rebound — capsules, tabs, drawers */
  liquid: { type: 'spring' as const, stiffness: 280, damping: 30, mass: 0.95 },
  /** Fluid settle — cards, morphing containers */
  fluid: { type: 'spring' as const, stiffness: 230, damping: 29, mass: 1.05 },
  /** Gentle settle — dropdowns, panels */
  gentle: { type: 'spring' as const, stiffness: 300, damping: 26 },
  /** Soft — modals, dialogs */
  soft: { type: 'spring' as const, stiffness: 210, damping: 23 },
} as const;

export const transition = {
  press: { duration: duration.micro, ease: ease.out },
  hover: { duration: duration.fast, ease: ease.out },
  enter: { duration: duration.normal, ease: ease.out },
  exit: { duration: duration.fast, ease: ease.in },
  expand: { duration: 0.2, ease: ease.out },
  section: { duration: duration.emphasis, ease: ease.out },
} as const;

export const viewport = {
  once: { once: true, margin: '-40px' } as const,
} as const;
