/**
 * Pools of values, and the fields a `create` effect draws from them (ADR 0017).
 *
 * A pool is a named list of values, each with a weight. A field of a new entity is a fixed value or a draw: from a
 * pool, a whole number between two others, or several of these joined into one string. An entity's picture draws from
 * `media.pools` instead, whose entries are files.
 *
 * A value is drawn once, as the entity is made, and its record keeps it as a plain value. The draw is seeded by the
 * save, the turn, the entity's reference and the field, so a replay makes the same entity.
 */
import type { CreatedFields, EntityRef } from '../entities.ts'
import type { Game } from '../game.ts'
import type { Reference } from '../references.ts'
import type { Amount, GameState, KvValue } from '../types.ts'
import { byKey, defineFeature, mergedByKey, type FeatureContext } from './feature.ts'
import type { CreatedEntity } from './entities.ts'
import { drawBetween } from './kv.ts'
import { poolCandidates } from './media.ts'

/** An entry of a pool of values, a value or a value with a weight. A bare value, or a weight left out, weighs 1. */
export type PoolEntry = KvValue | { value: KvValue; weight?: number }

/** A draw of one value from a pool in the game's `pools`, by weight. */
export type PoolDraw = {
  /** The pool's id. */
  pool: string
}

/** A draw of a whole number between two amounts, both included. */
export type RandomDraw = {
  /** The lowest and the highest number. */
  random: [Amount, Amount]
}

/** Several parts, each fixed or drawn, joined into one string. */
export type JoinDraw = {
  /** The parts, in order. */
  join: DrawnValue[]
  /** The text between the parts. A space if left out. */
  with?: string
}

/** A draw of one file from a pool in the game's `media.pools`, by weight, among those that best fit the tags. */
export type FileDraw = {
  /** The pool's id. */
  pool: string
  /** The tags the file should have, most important first. */
  tags?: string[]
}

/** A value a `create` effect gives a new entity, fixed or drawn as the entity is made. */
export type DrawnValue = KvValue | PoolDraw | RandomDraw | JoinDraw

/** The pools feature's content key and reference, as types. */
export type PoolsShape = {
  game: {
    /** The game's pools of values, by id, which a `create` effect draws from. Pools of files are in `media.pools`. */
    pools?: Record<string, PoolEntry[]>
  }
  pack: {
    /** The pack's pools of values, by id. A later pack's pool replaces an earlier one with the same id, entries and all. */
    pools?: Record<string, PoolEntry[]>
  }
  lists: 'pools'
  references: {
    /** A reference to a pool of values something draws from. With `numbers`, every value in it must be a number. */
    drawsFrom: { drawsFrom: string; numbers?: boolean }
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)

const valueOf = (entry: PoolEntry): KvValue => (isRecord(entry) ? (entry.value as KvValue) : (entry as KvValue))
const weightOf = (entry: PoolEntry): number | undefined => (isRecord(entry) ? (entry.weight as number | undefined) : undefined)

/** A pool's entries, or undefined when the game has no such pool. */
function entriesOf(game: Game, pool: string): PoolEntry[] | undefined {
  const entries = game.pools && Object.hasOwn(game.pools, pool) ? game.pools[pool] : undefined
  return Array.isArray(entries) ? entries : undefined
}

/** One value, fixed or drawn from `seed`. Undefined when its pool has nothing to give. */
function drawValue(value: DrawnValue, state: GameState, game: Game, cx: FeatureContext, seed: (string | number)[]): KvValue | undefined {
  if (!isRecord(value)) return value as KvValue
  if ('pool' in value) {
    const picked = cx.weighted(entriesOf(game, value.pool) ?? [], weightOf, ...seed)
    return picked === undefined ? undefined : valueOf(picked)
  }
  if ('random' in value) {
    const [low, high] = value.random.map((end) => cx.amount(state, game, end))
    return drawBetween([low, high], cx, ...seed)
  }
  if ('join' in value) return value.join.map((part, n) => String(drawValue(part, state, game, cx, [...seed, n]) ?? '')).join(value.with ?? ' ')
  return undefined
}

/**
 * Returns the fields a `create` gives the entity `ref`, each drawn one worked out. A field whose pool has nothing to
 * give is left out, so the entity reads it from its `like` or its kind.
 *
 * Every drawn stat is kept, even one equal to what the `like` reads now: the `like` can change later, and what was
 * drawn doesn't.
 */
export function drawnFields(given: CreatedEntity, ref: EntityRef, state: GameState, game: Game, cx: FeatureContext): CreatedFields {
  // The turn is in the seed so an entity made again under a fixed id, once the last has gone, isn't dealt the same values.
  const seed = (field: string) => ['create', state.seed, state.turn, ref, field]
  const text = (field: 'name' | 'description') => {
    const value = given[field]
    const drawn = value === undefined ? undefined : drawValue(value, state, game, cx, seed(field))
    return drawn === undefined ? {} : { [field]: String(drawn) }
  }
  const { image } = given
  const src = isRecord(image) ? cx.weighted(poolCandidates(game, image.pool, image.tags), (file) => file.weight, ...seed('image'))?.src : image
  const stats: Record<string, number> = {}
  for (const [id, value] of Object.entries(given.stats ?? {})) {
    const drawn = drawValue(value, state, game, cx, seed(`stats.${id}`))
    if (typeof drawn === 'number') stats[id] = drawn
  }
  const kv: Record<string, KvValue> = {}
  for (const [key, value] of Object.entries(given.kv ?? {})) {
    const drawn = drawValue(value, state, game, cx, seed(`kv.${key}`))
    if (drawn !== undefined) kv[key] = drawn
  }
  return { ...text('name'), ...text('description'), ...(src !== undefined ? { image: src } : {}), tags: given.tags, traits: given.traits, stats, kv }
}

/** The ways to draw a value, by the key that tells each apart. */
const FORMS = ['pool', 'random', 'join'] as const
type Form = (typeof FORMS)[number]

/** The references one drawn value makes, with a problem for one written in a form its field doesn't take. */
function drawReferences(value: unknown, takes: readonly Form[], numbers = false): Reference[] {
  if (!isRecord(value)) return []
  const form = FORMS.find((key) => key in value)
  if (form === undefined || !takes.includes(form))
    return [{ problem: `takes a fixed value or ${takes.map((key) => `{ ${key} }`).join(' or ')}, not ${JSON.stringify(value)}` }]
  if (form === 'pool') return [{ drawsFrom: value.pool as string, ...(numbers ? { numbers } : {}) }]
  if (form === 'join')
    return Array.isArray(value.join) ? value.join.flatMap((part) => drawReferences(part, FORMS)) : [{ problem: 'join needs a list of parts' }]
  if (!Array.isArray(value.random) || value.random.length !== 2) return [{ problem: 'random needs two amounts, the lowest and the highest' }]
  const [low, high] = value.random as unknown[]
  if (typeof low === 'number' && typeof high === 'number' && low > high) return [{ problem: `random [${low}, ${high}] runs backwards` }]
  return [{ amount: low }, { amount: high }]
}

/** Returns the references the drawn fields of a `create`'s `with` make, each problem named by its field. */
export function drawnReferences(given: CreatedEntity | undefined): Reference[] {
  if (!given) return []
  const field = (within: string, refs: Reference[]): Reference[] => (refs.length ? [{ within, refs }] : [])
  const { image } = given
  return [
    ...field('name', drawReferences(given.name, ['pool', 'join'])),
    ...field('description', drawReferences(given.description, ['pool', 'join'])),
    ...(isRecord(image)
      ? field('image', typeof image.pool === 'string' ? [{ pool: image.pool, tags: image.tags }] : drawReferences(image, ['pool']))
      : image !== undefined
        ? [{ picture: image }]
        : []),
    ...Object.entries(given.stats ?? {}).flatMap(([id, value]) => field(`stat ${id}`, drawReferences(value, ['pool', 'random'], true))),
    ...Object.entries(given.kv ?? {}).flatMap(([key, value]) => field(`kv ${key}`, drawReferences(value, FORMS))),
  ]
}

/** The pools feature, which merges and checks the pools of values a `create` effect draws from. */
export const pools = defineFeature<PoolsShape>({
  name: 'pools',
  // A later pack's pool replaces an earlier one's whole, entries and all.
  pack: mergedByKey<PoolsShape['game'], PoolsShape['pack'], PoolEntry[]>(
    'pools',
    (pack) => pack.pools,
    (game, merged) => {
      game.pools = merged
    },
  ),
  // A pool's values aren't in the words table, as a condition can read one: a translation gives its own pools in its pack.
  content: { pools: { declares: byKey('pool of values'), words: null } },
  lists: ['pools'],
  check: (game, tools) => {
    for (const [id, entries] of Object.entries(game.pools ?? {})) {
      const problem = (what: string) => tools.problem({ list: 'pools', id }, `pool ${id}`, what)
      const live = (Array.isArray(entries) ? entries : []).filter((entry) => {
        const weight = weightOf(entry) ?? 1
        return Number.isFinite(weight) && weight > 0
      })
      if (!live.length) problem('has nothing to pick: no values, or every weight is 0')
      if (Object.hasOwn(game.media?.pools ?? {}, id)) problem('shares its id with a pool of files in media.pools: rename one')
    }
  },
  resolve: (game) => ({
    drawsFrom: ({ drawsFrom, numbers }) => {
      const entries = entriesOf(game, drawsFrom)
      if (!entries) {
        const files = Object.hasOwn(game.media?.pools ?? {}, drawsFrom)
        return [files ? `"${drawsFrom}" is a pool of files in media.pools, which only an image draws from` : `unknown pool "${drawsFrom}"`]
      }
      const other = numbers ? entries.map(valueOf).find((value) => typeof value !== 'number') : undefined
      return other === undefined ? [] : [`pool "${drawsFrom}" holds ${JSON.stringify(other)}, and a stat draws only numbers`]
    },
  }),
})
