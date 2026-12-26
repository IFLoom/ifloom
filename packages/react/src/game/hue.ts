import type { Game, StatView, View } from '@ifloom/engine'

/** How far a stat is from its `min` to its `max`, from 0 to 1. */
export function shareOf({ value, min, max }: StatView): number {
  return max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0
}

const isHue = (hue: unknown): hue is number => typeof hue === 'number' && Number.isFinite(hue)

/** The colour content gives an entity on show, its `ui.hue` from 0 to 360, which every part that colours it uses. Undefined with none. */
export function hueGiven(view: View, ref: string): number | undefined {
  for (const kind of view.entities) {
    const hue = kind.entries.find((entry) => entry.ref === ref)?.ui?.hue
    if (isHue(hue)) return hue
  }
  return undefined
}

/** How near two hues are before they look like one. */
const ALIKE = 15

/** An entity's place among all its kind the game could have: declared ones in order, then those made in play. */
function placeOf(game: Game, ref: string): number {
  const [kind, id = ''] = ref.split(/:(.*)/s)
  const declared = (game.entities ?? []).filter((entity) => entity.of === kind)
  const at = declared.findIndex((entity) => entity.id === id)
  if (at >= 0) return at
  // One made in play is `#1`, `#2` and so on, or has an id content gave it.
  const made = /^#(\d+)$/.exec(id)
  return declared.length + (made ? Number(made[1]) - 1 : Array.from(id).reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 97, 0))
}

/**
 * The colour an entity is told apart by where it has to have one: its `ui.hue`, else a hue of its own, away from those
 * content gives its kind. It comes from the entity's place in content, so it stays the same as others come and go.
 */
export function hueOf(view: View, game: Game, ref: string): number {
  const given = hueGiven(view, ref)
  if (given !== undefined) return given
  const kind = ref.split(':')[0]
  const taken = (game.entities ?? []).flatMap((entity) => (entity.of === kind && isHue(entity.ui?.hue) ? [entity.ui.hue] : []))
  const free = (hue: number) => !taken.some((one) => Math.min(Math.abs(one - hue), 360 - Math.abs(one - hue)) < ALIKE)
  let left = placeOf(game, ref)
  let hue = 0
  // Round the wheel by the golden angle, so neighbours differ. With most of the wheel taken, near enough has to do.
  for (let step = 0; step < 1000; step += 1) {
    hue = Math.round(step * 137.5) % 360
    if (free(hue) && left-- === 0) return hue
  }
  return hue
}
