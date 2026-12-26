/**
 * Shares: a link's stat with a `share`, which an entity's links of that sort split between them, so they always add up
 * to it. Each link keeps a number, and what it reads as is its part of the total those numbers make. So a link that's
 * parted, or whose far end is removed, leaves its share to the others with nothing to write.
 */
import type { EntityRef } from './entities.ts'
import type { StatDef } from './features/stats.ts'
import type { Game } from './game.ts'
import { linkedTo, linkOf, linkStat, writeLinkStats, type LinkDef } from './links.ts'
import type { GameState } from './types.ts'

/** Returns the total a stat shares out, or undefined for one that's no share: only a one-way link's stat can be. */
export function shareTotal(game: Game, def: StatDef | undefined): number | undefined {
  if (def?.share === undefined || !(Number.isFinite(def.share) && def.share > 0)) return undefined
  const link = linkOf(game, def.of)
  return link && !link.both ? def.share : undefined
}

/** Close enough to be the same number, after the arithmetic. */
const NEAR = 1e-9

/**
 * Shares scaled to add up to the total, or all equal when none of them holds anything. Those that add up already are
 * left as they are, so a share set to 1 reads 1.
 */
function scaled(kept: readonly number[], total: number): number[] {
  const sum = kept.reduce((a, b) => a + b, 0)
  if (sum > 0 && Math.abs(sum - total) < NEAR) return [...kept]
  return kept.map((share) => (sum > 0 ? (share / sum) * total : total / kept.length))
}

/** The shares worked out for a state, by game. A state never changes in place, so one entity's are worked out once for it. */
const known = new WeakMap<Game, WeakMap<GameState, Map<string, ReadonlyMap<EntityRef, number>>>>()

/**
 * Returns an entity's shares of one stat, by the entity at the other end. They add up to the total, and with `whole`
 * they're the whole numbers a stat with a `round` reads.
 */
export function sharesOf(
  state: GameState,
  game: Game,
  link: LinkDef,
  of: EntityRef,
  stat: string,
  total: number,
  whole = false,
): ReadonlyMap<EntityRef, number> {
  let states = known.get(game)
  if (!states) known.set(game, (states = new WeakMap()))
  let found = states.get(state)
  if (!found) states.set(state, (found = new Map()))
  const key = `${stat} ${of}${whole ? ' whole' : ''}`
  const have = found.get(key)
  if (have) return have
  const shares = whole ? wholeShares(sharesOf(state, game, link, of, stat, total), total) : split(state, game, link, of, stat, total)
  found.set(key, shares)
  return shares
}

/** An entity's shares worked out, unrounded. */
function split(state: GameState, game: Game, link: LinkDef, of: EntityRef, stat: string, total: number): Map<EntityRef, number> {
  const ends = linkedTo(state, game, link.id, of)
  const shares = scaled(
    ends.map((end) => Math.max(0, linkStat(state, game, link, of, end, stat) ?? 0)),
    total,
  )
  return new Map(ends.map((end, at) => [end, shares[at]!]))
}

/**
 * Returns shares as whole numbers that still add up to the total. Each is rounded down, and what's left goes one each to
 * those that lost most, the first of them on a tie, so three equal shares of 100 are 34, 33 and 33.
 */
function wholeShares(shares: ReadonlyMap<EntityRef, number>, total: number): Map<EntityRef, number> {
  const entries = [...shares].map(([end, share]) => ({ end, whole: Math.floor(share + NEAR), share }))
  const lost = [...entries].sort((a, b) => {
    const by = b.share - b.whole - (a.share - a.whole)
    return Math.abs(by) < NEAR ? 0 : by
  })
  const left = Math.round(total - entries.reduce((sum, { whole }) => sum + whole, 0))
  for (const entry of lost.slice(0, Math.max(0, left))) entry.whole += 1
  return new Map(entries.map(({ end, whole }) => [end, whole]))
}

/**
 * Returns the state with one share set, and the others' changed to make up the total. They give or take in proportion to
 * what they hold, or equally when they hold nothing. A share on its own holds it all.
 */
export function writeShare(
  state: GameState,
  game: Game,
  link: LinkDef,
  of: EntityRef,
  toward: EntityRef,
  stat: string,
  total: number,
  to: (was: number) => number,
): GameState {
  const shares = sharesOf(state, game, link, of, stat, total)
  const was = shares.get(toward)
  if (was === undefined) return state
  const others = [...shares].filter(([end]) => end !== toward)
  const value = others.length ? Math.max(0, Math.min(total, to(was))) : total
  const rest = others.length
    ? scaled(
        others.map(([, share]) => share),
        total - value,
      )
    : []
  const next = writeLinkStats(state, game, link, of, toward, { [stat]: value })
  return others.reduce((on, [end], at) => writeLinkStats(on, game, link, of, end, { [stat]: rest[at]! }), next)
}

/**
 * Returns the state with an entity's shares written as they read now, before it's linked to another. A new link then
 * starts with none of them, even beside links that have only ever split them equally.
 */
export function holdShares(state: GameState, game: Game, link: LinkDef, of: EntityRef): GameState {
  let next = state
  for (const def of game.stats ?? []) {
    const total = def.of === link.id ? shareTotal(game, def) : undefined
    if (total === undefined) continue
    const shares = sharesOf(state, game, link, of, def.id, total)
    if ([...shares.keys()].some((end) => (linkStat(state, game, link, of, end, def.id) ?? 0) > 0)) continue
    for (const [end, share] of shares) next = writeLinkStats(next, game, link, of, end, { [def.id]: share })
  }
  return next
}

/** Returns what's wrong with the shares an entity's links start with: any given have to add up to the total. */
export function shareProblems(game: Game, link: LinkDef, given: readonly Readonly<Record<string, number>>[]): string[] {
  return (game.stats ?? []).flatMap((def) => {
    const total = def.of === link.id ? shareTotal(game, def) : undefined
    const shares = given.flatMap((stats) => (stats[def.id] === undefined ? [] : [stats[def.id]!]))
    if (total === undefined || !shares.length) return []
    if (shares.some((share) => share < 0)) return [`link "${link.id}" gives a share of "${def.id}" below 0`]
    const sum = shares.reduce((a, b) => a + b, 0)
    return Math.abs(sum - total) < 1e-6 ? [] : [`link "${link.id}" has shares of "${def.id}" that add up to ${sum}, not ${total}`]
  })
}
