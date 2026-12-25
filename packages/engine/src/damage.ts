import { find, misfitOf, wordsOf, type Inside, type Misfit, type Named, type Shape } from './fits.ts'
import type { Game } from './game.ts'
import type { Pack } from './loader.ts'
import { pluginsOf, type Plugin } from './plugin.ts'
import { SHAPES } from './shapes.ts'
import type { GameState } from './types.ts'

/** The shapes a plugin's own are read with: its named ones, then the engine's. */
const namedIn = (plugin: Plugin): Named => ({ types: plugin.shapes?.types ?? {}, shared: SHAPES.types })

/**
 * Where a state doesn't have the shape its types say, for a developer to read, such as `state.stats.coins needs a
 * number`: the engine's own fields, then each plugin's state at the plugin's version now. Undefined when it fits, so
 * everything after can trust it.
 */
export function damageIn(state: unknown, game?: Game): string | undefined {
  const own = misfitOf(SHAPES, state, 'state', SHAPES.state!)
  if (own || !game) return own
  for (const plugin of pluginsOf(game)) {
    const slice = (state as GameState).plugins[plugin.id]
    const found = plugin.shapes?.state && slice && misfitOf(namedIn(plugin), slice.state, `state.plugins.${plugin.id}.state`, plugin.shapes.state)
    if (found) return found
  }
  return undefined
}

/**
 * Where an upgraded pack doesn't have the shape its types say, such as `scenes[garden].body needs a list`: the engine's
 * own fields, and the data and traits of each plugin that has `shapes`. Undefined when it fits.
 *
 * A trait can leave out a field its kind's default gives, so one missing is `traitDamage`'s to find.
 */
export function packDamage(pack: Pack, plugins: readonly Plugin[]): string | undefined {
  const inside: Inside = (type, value, at, depth) => {
    if (type !== 'PluginContent' && type !== 'Traits') return undefined
    for (const plugin of plugins) {
      const { data = {}, traits = {} } = plugin.shapes ?? {}
      const found =
        type === 'Traits'
          ? fieldsIn(plugin, traits, value, at, depth, true)
          : fieldsIn(plugin, lists(data), held(value, plugin.id), `${at}.${plugin.id}`, depth + 1)
      if (found) return found
    }
    return undefined
  }
  /** The first misfit among the fields of a value that a plugin has shapes for. */
  const fieldsIn = (plugin: Plugin, shapes: Record<string, Shape>, value: unknown, at: string, depth: number, partial = false): Misfit | undefined => {
    for (const [key, shape] of Object.entries(shapes)) {
      const one = held(value, key)
      const found = one === undefined ? undefined : find(shape, namedIn(plugin), one, `${at}.${key}`, depth + 1, inside, partial)
      if (found) return found
    }
    return undefined
  }
  return wordsOf(find({ type: 'Pack' }, SHAPES, pack, '', 0, inside))
}

/**
 * Every trait that lacks something its plugin's shape says it must have, once each entity's data is laid over its kind's
 * default, such as `traits.places/location.location:park.exits needs a list`.
 */
export function traitDamage(traits: Record<string, Record<string, unknown>>, plugins: readonly Plugin[]): string[] {
  return plugins.flatMap((plugin) =>
    Object.entries(plugin.shapes?.traits ?? {}).flatMap(([id, shape]) =>
      Object.entries(traits[id] ?? {}).flatMap(([ref, data]) => misfitOf(namedIn(plugin), data, `traits.${id}.${ref}`, shape) ?? []),
    ),
  )
}

const lists = (data: Record<string, Shape>): Record<string, Shape> => Object.fromEntries(Object.entries(data).map(([list, shape]) => [list, { list: shape }]))

/** One field of a value that may not be an object. */
const held = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null && Object.hasOwn(value, key) ? (value as Record<string, unknown>)[key] : undefined
