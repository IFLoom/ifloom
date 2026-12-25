import type { StatView, View } from '@ifloom/engine'

/** How far a stat is from its `min` to its `max`, from 0 to 1. */
export function shareOf({ value, min, max }: StatView): number {
  return max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0
}

/**
 * The colour an entity is told apart by, as a hue from 0 to 360: its `ui.hue`, else one of its own, spread round the
 * wheel by its place among its kind so that neighbours differ.
 */
export function hueOf(view: View, ref: string): number {
  for (const kind of view.entities) {
    const at = kind.entries.findIndex((entry) => entry.ref === ref)
    if (at < 0) continue
    const hue = kind.entries[at]!.ui?.hue
    return typeof hue === 'number' && Number.isFinite(hue) ? hue : Math.round(at * 137.5) % 360
  }
  return 0
}
