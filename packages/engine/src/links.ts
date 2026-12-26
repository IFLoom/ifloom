/**
 * Links between entities: which there are now, from content and what play changed, and the stats on each. Only reads and
 * writes of the state are here. The conditions, effects and checks are in `features/links.ts`.
 */
import { bindEntity, entityDef, hasEntity, ownerOf, parseRef, type EntityDef, type EntityRef } from './entities.ts'
import type { Condition } from './condition.ts'
import type { Game } from './game.ts'
import type { GameState, Stats } from './types.ts'

/**
 * A sort of link the game declares in `links`, from an entity of one kind to one of another or the same kind.
 *
 * A stat whose `of` is the link's id is kept on each link of the sort.
 *
 * `{ id: 'cooks', from: 'staff', to: 'dish', label: 'Cooks' }` links each of the staff to the dishes they can cook.
 */
export type LinkDef = {
  /** The link's id. Links and kinds share one set of ids, since a stat's `of` names either. */
  id: string
  /** The kind of the entity a link goes from, its near end. */
  from: string
  /** The kind of the entity a link goes to, its far end. */
  to: string
  /**
   * The link's two-way mark, true when it's one link seen from either end, such as two streets that meet. Its stats are
   * then shared, and `from` and `to` are the same kind.
   */
  both?: boolean
  /** The heading over an entity's links of this sort, such as "Cooks". With no label the view leaves them out. */
  label?: string
  /**
   * The link's listing rule for the view, `true`, `false` or a condition asked of each link. True if left out.
   *
   * In the condition `'$'` is the entity looked at and `'$toward'` the one at the other end.
   */
  listed?: boolean | Condition
}

/** The state a save keeps for one link play made or changed. */
export type LinkState = {
  /** The link's stats changed in play, by id. The engine reads the others from content, then from the stat's `start`. */
  stats?: Stats
}

/**
 * The links an entity starts with, by the link's id.
 *
 * Each is the id of the entity at the other end, a list of ids, or the starting stats of each link by that id, as in `{ cooks: ['soup'], knows: { ben: { trust: 60 } } }`.
 */
export type EntityLinks = Record<string, string | readonly string[] | Readonly<Record<string, Readonly<Record<string, number>>>>>

/** Returns the link the game declares with this id. Undefined when there's none. */
export function linkOf(game: Pick<Game, 'links'> | undefined, id: string | undefined): LinkDef | undefined {
  return id === undefined ? undefined : game?.links?.find((link) => link.id === id)
}

/** The far ends an entity's `links` give one link, as references, each with its starting stats. */
export function givenEnds(link: LinkDef, given: EntityLinks[string]): [ref: EntityRef, stats: Readonly<Record<string, number>>][] {
  const ref = (id: string) => (id.includes(':') ? id : `${link.to}:${id}`) as EntityRef
  if (typeof given === 'string') return [[ref(given), {}]]
  if (Array.isArray(given)) return given.map((id: string) => [ref(id), {}])
  return Object.entries(given as Record<string, Record<string, number>>).map(([id, stats]) => [ref(id), stats ?? {}])
}

type Ends = Map<string, Map<EntityRef, Record<string, number>>>
/** The links content starts with, by link id, from each end. A two-way link is in `from` under both. */
type Declared = Map<string, { from: Ends; to: Ends }>
const declaredCache = new WeakMap<readonly EntityDef[], { links: Game['links']; found: Declared }>()

function put(ends: Ends, near: string, far: EntityRef, stats: Record<string, number>): void {
  const at = ends.get(near) ?? new Map<EntityRef, Record<string, number>>()
  ends.set(near, at.set(far, stats))
}

function declared(game: Game): Declared {
  if (!game.links?.length || !game.entities) return new Map()
  const cached = declaredCache.get(game.entities)
  if (cached?.links === game.links) return cached.found
  const found: Declared = new Map(game.links.map((link) => [link.id, { from: new Map(), to: new Map() }]))
  for (const entity of game.entities) {
    const near = `${entity.of}:${entity.id}` as EntityRef
    for (const [id, given] of Object.entries(entity.links ?? {})) {
      const link = linkOf(game, id)
      const into = found.get(id)
      if (!link || !into || link.from !== entity.of) continue
      for (const [far, stats] of givenEnds(link, given)) {
        if (far === near) continue
        // Written from both ends, a two-way link is still one, with the stats of both.
        const one = Object.assign(into.from.get(near)?.get(far) ?? {}, stats)
        put(into.from, near, far, one)
        put(link.both ? into.from : into.to, far, near, one)
      }
    }
  }
  declaredCache.set(game.entities, { links: game.links, found })
  return found
}

/** The two ends in the order the save keys them: as they are, or for a two-way link the same from either end. */
const keyed = (link: LinkDef, of: EntityRef, toward: EntityRef): [EntityRef, EntityRef] => (link.both && toward < of ? [toward, of] : [of, toward])

/** What play did to one link: its record, null when play parted it, or undefined when it's as content has it. */
function recordOf(state: GameState, link: LinkDef, of: EntityRef, toward: EntityRef): LinkState | null | undefined {
  const [near, far] = keyed(link, of, toward)
  return state.links?.[link.id]?.[near]?.[far]
}

const startOf = (game: Game, link: LinkDef, of: EntityRef, toward: EntityRef) => declared(game).get(link.id)?.from.get(of)?.get(toward)

/** Returns whether two entities are linked now, from `of` to `toward`. False when either isn't in the game. */
export function isLinked(state: GameState, game: Game, link: LinkDef, of: EntityRef, toward: EntityRef): boolean {
  const record = recordOf(state, link, of, toward)
  if (record === null || (record === undefined && !startOf(game, link, of, toward))) return false
  return hasEntity(state, game, of) && hasEntity(state, game, toward)
}

/**
 * Returns the entities linked to one by a sort of link, by the link's id. Empty for a link the game doesn't declare.
 *
 * They're those `ref` links to, or with `'toward'` as `side` those that link to `ref`, and the same either way for a
 * two-way link. Content's come first, then those play made.
 */
export function linkedTo(state: GameState, game: Game, id: string, ref: string, side: 'of' | 'toward' = 'of'): EntityRef[] {
  const link = linkOf(game, id)
  return link ? endsFrom(state, game, link, ref as EntityRef, side) : []
}

function endsFrom(state: GameState, game: Game, link: LinkDef, ref: EntityRef, side: 'of' | 'toward'): EntityRef[] {
  const found = declared(game).get(link.id)
  const out = new Set((link.both || side === 'of' ? found?.from : found?.to)?.get(ref)?.keys())
  const kept = state.links?.[link.id] ?? {}
  if (link.both || side === 'of') for (const far of Object.keys(kept[ref] ?? {})) out.add(far as EntityRef)
  if (link.both || side === 'toward') for (const [near, fars] of Object.entries(kept)) if (fars[ref] !== undefined) out.add(near as EntityRef)
  return [...out].filter((other) => (side === 'of' ? isLinked(state, game, link, ref, other) : isLinked(state, game, link, other, ref)))
}

/** Returns a link's kept stat as play left it, else as content starts it. Undefined when neither has it, so the stat's `start` applies. */
export function linkStat(state: GameState, game: Game, link: LinkDef, of: EntityRef, toward: EntityRef, stat: string): number | undefined {
  return recordOf(state, link, of, toward)?.stats?.[stat] ?? startOf(game, link, of, toward)?.[stat]
}

/** The state with what play did to one link replaced, or with undefined forgotten. */
function writeRecord(state: GameState, link: LinkDef, of: EntityRef, toward: EntityRef, next: LinkState | null | undefined): GameState {
  const [near, far] = keyed(link, of, toward)
  const { [far]: _was, ...others } = state.links[link.id]?.[near] ?? {}
  // Written in place, so the links keep the order they were made in.
  const fars = next === undefined ? others : { ...state.links[link.id]?.[near], [far]: next }
  const { [near]: _near, ...rest } = state.links[link.id] ?? {}
  const nears = Object.keys(fars).length ? { ...state.links[link.id], [near]: fars } : rest
  const { [link.id]: _link, ...links } = state.links
  return { ...state, links: Object.keys(nears).length ? { ...state.links, [link.id]: nears } : links }
}

/** Returns the state with stats written on a link, over those it has. The same state when the two aren't linked. */
export function writeLinkStats(state: GameState, game: Game, link: LinkDef, of: EntityRef, toward: EntityRef, stats: Stats): GameState {
  if (!isLinked(state, game, link, of, toward)) return state
  const record = recordOf(state, link, of, toward) ?? {}
  return writeRecord(state, link, of, toward, { ...record, stats: { ...record.stats, ...stats } })
}

/**
 * Returns the state with two entities linked, or parted when `to` is false. A link made in play starts with each stat at
 * its `start`, even where content had one before.
 *
 * It's the same state when they already are, and when either isn't in the game, is the wrong kind for the link or is the
 * other.
 */
export function setLinked(state: GameState, game: Game, link: LinkDef, of: EntityRef, toward: EntityRef, to: boolean): GameState {
  if (isLinked(state, game, link, of, toward) === to || of === toward) return state
  if (parseRef(of)?.kind !== link.from || parseRef(toward)?.kind !== link.to) return state
  if (!hasEntity(state, game, of) || !hasEntity(state, game, toward)) return state
  const start = startOf(game, link, of, toward)
  if (!to) return writeRecord(state, link, of, toward, start ? null : undefined)
  // Over content's own numbers, which were the parted link's.
  const stats = Object.fromEntries(Object.keys(start ?? {}).map((id) => [id, game.stats?.find((stat) => stat.id === id)?.start ?? 0]))
  return writeRecord(state, link, of, toward, Object.keys(stats).length ? { stats } : {})
}

/** Returns the state with nothing kept about an entity's links, for one that's gone. */
export function dropLinks(state: GameState, ref: string): GameState {
  let links = state.links
  for (const [id, nears] of Object.entries(state.links ?? {})) {
    if (!nears[ref] && !Object.values(nears).some((fars) => fars[ref] !== undefined)) continue
    const kept = Object.entries(nears)
      .filter(([near]) => near !== ref)
      .map(([near, fars]) => [near, Object.fromEntries(Object.entries(fars).filter(([far]) => far !== ref))] as const)
      .filter(([, fars]) => Object.keys(fars).length)
    const { [id]: _gone, ...rest } = links
    links = kept.length ? { ...links, [id]: Object.fromEntries(kept) } : rest
  }
  return links === state.links ? state : { ...state, links }
}

/** Returns the ends of a link as content names them, with `'you'` as whoever is played. Undefined when either is left out or is the player. */
export function endsOf(state: GameState, of: string | undefined, toward: string | undefined): [of: EntityRef, toward: EntityRef] | undefined {
  const near = ownerOf(state, of)
  const far = ownerOf(state, toward)
  return near !== undefined && far !== undefined ? [near, far] : undefined
}

/** Content about one link, with `'$'` as its near end and `'$toward'` as its far end. */
export function bindLink<T>(value: T, of: EntityRef, toward: EntityRef): T {
  return bindEntity(bindEntity(value, of), toward, { as: 'toward', words: parseRef(toward)?.id ?? toward })
}

/** Returns what's wrong with the ends content gives a link. `'$'`, a `$name`, `'you'` and an end left out pass. */
export function endProblems(link: LinkDef, of: string | undefined, toward: string | undefined): string[] {
  const end = (name: 'of' | 'toward', ref: string | undefined, kind: string): string[] => {
    // A `$name` nobody gives is reported by the checker itself.
    if (ref === undefined || ref.startsWith('$') || ref === 'you') return []
    const parts = parseRef(ref)
    if (!parts) return [`unknown entity "${ref}": name one as "kind:id"`]
    return parts.kind === kind
      ? []
      : [`link "${link.id}" goes from ${link.from} to ${link.to}, so ${name} can't be ${parts.id === '*' ? `a ${parts.kind}` : `"${ref}"`}`]
  }
  const same = of !== undefined && of === toward && entityRef(of)
  return [...end('of', of, link.from), ...end('toward', toward, link.to), ...(same ? [`link "${link.id}" can't link "${of}" to itself`] : [])]
}

const entityRef = (ref: string): boolean => parseRef(ref) !== undefined && !ref.endsWith(':*')

/** Returns what's wrong with the links an entity of a kind is given, in its definition or a `create`. */
export function givenProblems(game: Game, kind: string | undefined, ref: string | undefined, given: EntityLinks | undefined): string[] {
  return Object.entries(given ?? {}).flatMap(([id, ends]) => {
    const link = linkOf(game, id)
    if (!link) return [`unknown link "${id}"`]
    if (kind !== undefined && link.from !== kind) return [`link "${id}" goes from ${link.from}, not ${kind}`]
    return givenEnds(link, ends).flatMap(([far, stats]) => {
      const stray = far.endsWith(':$') || far.includes('$')
      const known = stray || far.endsWith(':*') || entityDef(game, far) !== undefined
      return [
        ...endProblems(link, ref, far),
        ...(known || parseRef(far)?.kind !== link.to ? [] : [`link "${id}" names unknown entity "${far}"`]),
        ...Object.keys(stats).flatMap((stat) => {
          const def = game.stats?.find((entry) => entry.id === stat)
          if (def?.of !== id) return [`no ${id} stat named "${stat}"`]
          return def.derive !== undefined ? [`stat "${stat}" is derived: it is worked out, never written`] : []
        }),
      ]
    })
  })
}
