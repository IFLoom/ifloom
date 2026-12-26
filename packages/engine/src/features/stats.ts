/**
 * Stats: the numbers a game keeps for the player and for entities, derived
 * stats worked out from others, and levels, shown or hidden. The engine has no
 * stats of its own; a game declares every one it uses.
 */
import { asWords, stringOf } from '../strings.ts'
import type { Game } from '../game.ts'
import { anyOf, bindOwner, entitiesOf, entityOf, entityStat, hasEntity, ofKind, ownerOf, statOwnerProblem, writeEntity, type EntityRef } from '../entities.ts'
import { bindLink, endProblems, endsOf, isLinked, keyed, linkedTo, linkOf, linkStat, writeLinkStats, type LinkDef } from '../links.ts'
import { notify } from '../notices.ts'
import type { Amount, AmountSource, Condition, GameState, Range, StatKey, Stats } from '../types.ts'
import type { StatModifier } from '../plugin.ts'
import { byId, defineFeature, listWords, type FeatureContext } from './feature.ts'
import { withUi, type StatUi, type Ui } from './ui.ts'
import { cappedBy, inRange, wanted } from '../range.ts'
import { sharesOf, shareTotal, writeShare } from '../shares.ts'

/**
 * A formula a derived stat declares in its `derive`, to work the stat out each time it's read.
 *
 * A number is itself, and a string is another stat of the same owner's, the player's or the same entity's.
 *
 * It reads anything else as an `Amount` does: someone else's stat with `{ stat, of }`, a kv key, a value, a count, or a
 * total over entities, such as `{ total: { stat: 'wage', of: '$' }, over: 'staff' }`. In an entity's formula, `'$'`
 * outside a selection is that entity.
 *
 * The other forms combine formulas:
 *
 * - `{ sum: [...] }`, `{ product: [...] }`, `{ min: [...] }` and `{ max: [...] }` combine a list.
 * - `{ scale: f, by: n }` is f times n.
 * - `{ clamp: f, min?, max? }` holds f between the two.
 */
export type Formula =
  | number
  | string
  | AmountSource
  | { sum: Formula[] }
  | { product: Formula[] }
  | { min: Formula[] }
  | { max: Formula[] }
  | { scale: Formula; by: number }
  | { clamp: Formula; min?: number; max?: number }

/** The levels a stat declares in its `levels`, thresholds it passes as it grows. It can raise a notice when the player's stat passes one. */
export type StatLevels = {
  /** The value each level starts at, lowest first. A value below the first is level 0. */
  at: number[]
  /**
   * The levels' names, one for each level from level 0 (below the first threshold) up, so one more than `at`, such as
   * `['Couch potato', 'Jogger', 'Runner']` for `at: [10, 25]`. The view gives the stat's level its name.
   */
  names?: string[]
  /**
   * The notice raised, tagged `level`, when a command takes the player's stat up a level, such as
   * `'{label} is now level {level}.'`.
   *
   * The engine fills `{label}`, `{level}` and `{name}`, the level's name, and raises no notice if left out. The view
   * fills its tokens as it does any notice's.
   */
  notice?: string
  /**
   * The levels' hidden mark, true to keep them from the player. The view then gives the stat no `level`, and
   * `{ level }` conditions still read them.
   *
   * Use it for a hidden rating, such as how much a character trusts you.
   */
  hidden?: boolean
}

/**
 * A stat the game declares in `stats`, a number it keeps for the player or for each entity of a kind. The engine
 * has no stats of its own.
 *
 * Charisma, money, energy and a reputation are stats.
 */
export type StatDef = {
  /** The stat's id. */
  id: string
  /**
   * The kind of entity the stat is kept on, such as `'staff'` for every member of staff. The player's stat if left out.
   *
   * It can name a link instead, such as `'knows'`, and the stat is then kept on each link of that sort.
   */
  of?: string
  /** The stat's label, such as "Charisma" or "Money". */
  label: string
  /** The stat's value in a new game. 0 if left out. */
  start?: number
  /** The stat's lowest value. 0 if left out, and an `Amount`, so a floor can move with the game (`{ stat: 'debtLimit' }`). */
  min?: Amount
  /**
   * The stat's highest value. 100 if left out, and an `Amount`, so a ceiling can move with the game.
   *
   * It can read another stat (`{ stat: 'fitness' }`) or a value by name (`{ value: 'game/energyMax' }`, with `with`
   * for its arguments). A ceiling that reads the stat itself reads 100.
   */
  max?: Amount
  /** The stat's condition. The player can see the stat only while it holds, and always if left out. */
  visible?: Condition
  /** The stat's listed mark, false to leave it out of `view.stats` for a game that shows it its own way, as a gauge or a purse. True if left out. */
  listed?: boolean
  /** The stat's spendable mark, true for a stat spent on things, such as money, energy or time. A choice's or action's price is made of spendable stats. */
  spendable?: boolean
  /**
   * The refusal when a cost needs more than the player has, with `{n}` for the amount. Without it the engine says
   * "Not enough" and the label.
   *
   * It's one line (`'Not enough on you.'`, `'Need {n} energy.'`) or one for 1 and one for any other amount, as
   * `format` takes.
   */
  lacking?: StatWords
  /**
   * The stat's value written for the player, with `{n}` for the number, such as `'£{n}'` or `'{n} energy'`. The bare
   * number if left out.
   *
   * For words that change with the number, give one for 1 and one for any other,
   * `{ one: '{n} coin', other: '{n} coins' }`.
   */
  format?: StatWords
  /**
   * The formula the stat is worked out from instead of being kept, such as `{ sum: ['strength', 'agility'] }`.
   *
   * A derived stat is read like any stat and never written, and the loader reports a `stat` effect on one.
   */
  derive?: Formula
  /**
   * The total an entity's links split between them, for a stat kept on a link, such as 100 for who holds how much of a
   * street.
   *
   * Raising one share takes from the others in proportion to what they hold, and lowering one gives it back. A share runs
   * from 0 to the total, so it takes no `min`, `max`, `start` or `derive`. With any `round` but `'none'` the shares are
   * whole numbers that still add up.
   */
  share?: number
  /** The levels the stat passes as it grows. None if left out. */
  levels?: StatLevels
  /**
   * The stat's rounding when it's read, `'floor'`, `'round'` or `'ceil'` to a whole number, or `'none'`. `'none'` if
   * left out.
   *
   * It applies last, after `derive` and any plugin's modifiers, and the value is then held to the range. The kept
   * value underneath is never rounded.
   */
  round?: StatRound
  /**
   * The number of turns the save keeps the stat's past values for, such as 52 for a year of weeks. None if left out.
   *
   * An amount reads them with `ago`, and the stat's view lists them for a chart.
   */
  history?: number
  /** The stat's ui hints, carried to its view as written. */
  ui?: Ui<StatUi>
}

/** The rounding a stat declares in its `round`, applied when the stat is read. */
export type StatRound = 'none' | 'floor' | 'round' | 'ceil'

/** A stat as the player sees it, in `view.stats` and `view.statsById`, with its value, its range, the value written out and its hints. */
export type StatView = {
  /** The stat's id. */
  key: StatKey
  /** The stat's label. */
  label: string
  /** The stat's value as play reads it, kept or derived, with the plugins' modifiers, rounded and held to its range. */
  value: number
  /** The stat's lowest value now. */
  min: number
  /** The stat's highest value now. */
  max: number
  /** The stat's value written with its `format`, such as `'12 coins'` or `'80%'`. The bare number with no format. */
  text: string
  /**
   * The stat's place in its `levels`, with its level and that level's name, null without `levels.names`.
   *
   * It also has the value the next level starts at (null at the top) and the progress towards it, from 0 to 1.
   *
   * It's left out for a stat with no levels or hidden ones.
   */
  level?: { level: number; name: string | null; next: number | null; progress: number }
  /**
   * The stat's value as each past turn began, oldest first, for a chart. The last is this turn's, and `value` is now.
   *
   * It's left out for a stat that keeps no history.
   */
  history?: readonly number[]
  /** The stat's ui hints, kept as written. Left out if it has none. */
  ui?: Ui<StatUi>
}

/** The stats feature's state, calls, content key, view and reference, as types. */
export type StatsShape = {
  state: {
    /** The player's stats, by id. An entity's stats are kept on the entity. */
    stats: Stats
    /**
     * The values each stat with a `history` read as past turns began, oldest first, by the stat's id and then whose it is.
     *
     * The player's is under `player`, an entity's under its reference, and a link's under both, with a space between.
     */
    history: Record<string, Record<string, number[]>>
  }
  conditions: {
    /**
     * A condition on a stat's value, the player's, or with `of` an entity's (`'staff:ana'`, or `'$'` in an `each` or
     * `where`). A link's stat has the other end in `toward`, and never holds between two that aren't linked.
     */
    stat: { stat: StatKey; of?: string; toward?: string } & Range
    /**
     * A condition on the level a stat with `levels` is at, the player's or with `of` an entity's. With no range it
     * holds at level 1 or more, and `{ level: 'baking', gte: 2 }` asks for 2.
     *
     * A stat with no levels is always at level 0. A link's stat has the other end in `toward`.
     */
    level: { level: StatKey; of?: string; toward?: string } & Range
  }
  effects: {
    /**
     * An effect that changes a stat `by` an amount or sets it `to` a value, held to its range. It's the player's
     * stat, or with `of` an entity's (`'staff:ana'`, or `'$'` in an `each`).
     *
     * `by` and `to` are each an `Amount`, worked out as the effect applies, as in
     * `{ stat: 'coins', by: { stat: 'wage', of: '$' } }`. `upTo` stops a rise at that value and `downTo` a fall, as in
     * `{ stat: 'nerve', by: 2, upTo: 8 }`, and neither moves a stat already past it back.
     *
     * A link's stat has the other end in `toward`, as in
     * `{ stat: 'trust', of: 'staff:ana', toward: 'staff:ben', by: 5 }`. It does nothing between two that aren't linked.
     */
    stat:
      | { stat: StatKey; by: Amount; upTo?: Amount; downTo?: Amount; of?: string; toward?: string }
      | { stat: StatKey; to: Amount; of?: string; toward?: string }
  }
  game: {
    /** The game's stats. The engine has none of its own. */
    stats?: StatDef[]
  }
  pack: {
    /** The pack's stats. A later pack's stat replaces an earlier one with the same id. */
    stats?: StatDef[]
  }
  view: {
    /** The player's listed stats the player can see now, in the order the game declares them. */
    stats: StatView[]
    /** Every one of the player's stats, by id, listed and visible or not. */
    statsById: Record<string, StatView>
  }
  lists: 'stat'
  fill: 'stats'
  references: {
    /**
     * A reference to a stat, on the player or with `of` on an entity (`'staff:ana'`, or `'staff:*'` for any of a
     * kind), and for a link's stat `toward` the other. `writes` marks an effect that changes it, and `ago` an amount
     * that reads its past.
     *
     * With `starts`, it's a stat an entity of that kind is given a starting value for.
     */
    stat: { stat: string; of?: string; toward?: string; writes?: boolean; ago?: unknown } | { stat: string; starts: string }
  }
}

/** Returns the stat the game declares with this id. Undefined when there's none. */
export function statOf(game: Game, id: string): StatDef | undefined {
  return game.stats?.find((stat) => stat.id === id)
}

/** Returns each of the player's kept stats at its starting value. A derived stat is worked out, never kept, so it's left out. */
export function startingStats(game: Game): Stats {
  return Object.fromEntries((game.stats ?? []).filter((stat) => !stat.of && stat.derive === undefined).map((stat) => [stat.id, stat.start ?? 0]))
}

/**
 * A formula worked out, with `own` reading the same owner's stat by id and `amount` anything a formula doesn't have
 * itself: another owner's stat, a kv key, a value, a count or a total.
 */
function evaluate(formula: Formula, own: (id: string) => number, amount: (amount: Amount) => number): number {
  if (typeof formula === 'number') return formula
  if (typeof formula === 'string') return own(formula)
  const all = (list: Formula[]) => list.map((entry) => evaluate(entry, own, amount))
  if ('sum' in formula) return all(formula.sum).reduce((a, b) => a + b, 0)
  if ('product' in formula) return all(formula.product).reduce((a, b) => a * b, 1)
  if ('scale' in formula) return evaluate(formula.scale, own, amount) * formula.by
  if ('clamp' in formula) {
    const value = evaluate(formula.clamp, own, amount)
    return Math.max(formula.min ?? -Infinity, Math.min(formula.max ?? Infinity, value))
  }
  if ('min' in formula && Array.isArray(formula.min)) return formula.min.length ? Math.min(...all(formula.min)) : 0
  if ('max' in formula && Array.isArray(formula.max)) return formula.max.length ? Math.max(...all(formula.max)) : 0
  return amount(formula)
}

/**
 * Returns a stat's value as play reads it, the player's or with `whose` an entity's (`'staff:ana'`). An entity that
 * isn't there reads 0, and so does a link's stat between two that aren't linked, `whose` and `toward`.
 *
 * @remarks
 * A derived stat is worked out from its formula and held to its range, and a kept stat the save doesn't have yet
 * reads its `start`. Then the plugins' modifiers apply to the player's stats, then the stat's `round`, then its range
 * again.
 */
export function statValue(state: GameState, game: Game, id: string, whose: string | undefined, cx: FeatureContext, toward?: string): number {
  const link = linkOf(game, statOf(game, id)?.of)
  if (link) return linkValue(state, game, link, id, endsOf(state, whose, toward), cx)
  const of = ownerOf(state, whose)
  if (of !== undefined && !hasEntity(state, game, of)) return 0
  // An entity's kept stat reads what play left, then its declaration, then the stat's start.
  const kept = (key: string) => (of === undefined ? state.stats[key] : entityStat(state, game, of, key))
  // The plugins' modifiers change what the player's stats read, never what is kept.
  const modifiers = of === undefined ? cx.statModifiers(state, game) : []
  const read = (key: string): number => {
    const def = statOf(game, key)
    let value: number
    if (def?.derive === undefined) value = kept(key) ?? def?.start ?? 0
    else value = derived(state, game, key, def.derive, read, amount, cx, whose)
    if (modifiers.length) value = modified(state, game, key, value, modifiers, cx)
    return rounded(state, game, key, def, value, cx, whose)
  }
  const amount = (part: Amount): number => cx.amount(state, game, aboutOwner(state, game, id, part, whose))
  return read(id)
}

/**
 * A derived stat worked out, held to its range. One that comes back to itself reads 0 there, whoever's it is by then:
 * going round each owner in turn could take for ever. The checker reports it.
 */
function derived(
  state: GameState,
  game: Game,
  key: string,
  formula: Formula,
  read: (id: string) => number,
  amount: (amount: Amount) => number,
  cx: FeatureContext,
  of?: string,
  toward?: string,
): number {
  const value = once(`derive ${key}`, 0, () => evaluate(formula, read, amount))
  return clampStat(state, game, key, value, cx, of, toward)
}

/**
 * What a stat's own fields ask of its owner, bound to them: `'$'` and `'$of'` are the entity, or a link's near end with
 * `'$toward'` its far one. A two-way link's ends are in the order the save keys them, so its stats read the same from
 * either.
 */
function aboutOwner<T>(state: GameState, game: Game, id: string, value: T, of: string | undefined, toward?: string): T {
  const link = linkOf(game, statOf(game, id)?.of)
  if (link) {
    const ends = endsOf(state, of, toward)
    return ends ? bindLink(value, ...keyed(link, ...ends)) : value
  }
  const owner = ownerOf(state, of)
  return owner === undefined ? value : bindOwner(value, owner)
}

/** A link's stat as play reads it. */
function linkValue(state: GameState, game: Game, link: LinkDef, id: string, ends: [EntityRef, EntityRef] | undefined, cx: FeatureContext): number {
  if (!ends || !isLinked(state, game, link, ...ends)) return 0
  const amount = (part: Amount): number => cx.amount(state, game, aboutOwner(state, game, id, part, ...ends))
  const read = (key: string): number => {
    const def = statOf(game, key)
    const total = shareTotal(game, def)
    if (total !== undefined) {
      return sharesOf(state, game, link, ends[0], key, total, (def?.round ?? 'none') !== 'none').get(ends[1]) ?? 0
    }
    const value =
      def?.derive === undefined
        ? (linkStat(state, game, link, ...ends, key) ?? def?.start ?? 0)
        : derived(state, game, key, def.derive, read, amount, cx, ...ends)
    return rounded(state, game, key, def, value, cx, ...ends)
  }
  return read(id)
}

/** Whether what a stat is asked of is there: an entity in the game, or for a link's stat two that are linked. */
function isThere(state: GameState, game: Game, id: string, whose: string | undefined, toward: string | undefined): boolean {
  const link = game && linkOf(game, statOf(game, id)?.of)
  if (link) {
    const ends = endsOf(state, whose, toward)
    return ends !== undefined && isLinked(state, game, link, ...ends)
  }
  const of = ownerOf(state, whose)
  return of === undefined || hasEntity(state, game, of)
}

/** Returns what the save keeps for one of the player's stats, or its `start`, before any modifier or rounding. */
export function keptValue(state: GameState, game: Game, id: string): number {
  return state.stats[id] ?? statOf(game, id)?.start ?? 0
}

/**
 * Returns how much of one of the player's stats a cost can take now, down to the stat's `min`.
 *
 * A modifier can lower it and never raise it: a boost isn't there to be taken, and a drain leaves the player less to
 * spend than is kept.
 */
export function payable(state: GameState, game: Game, id: string, cx: FeatureContext): number {
  const def = statOf(game, id)
  const reads = statValue(state, game, id, undefined, cx)
  const has = def?.derive === undefined ? Math.min(reads, rounded(state, game, id, def, keptValue(state, game, id), cx)) : reads
  return has - statMin(state, game, id, cx)
}

/**
 * A value as the stat's `round` reads it: rounded, then held to the range,
 * so a stat with a fractional `min` or `max` never reads past it. As it is
 * for `'none'`.
 */
function rounded(state: GameState, game: Game, key: string, def: StatDef | undefined, value: number, cx: FeatureContext, of?: string, toward?: string): number {
  const how = def?.round ?? 'none'
  if (how === 'none') return value
  return clampStat(state, game, key, Math[how](value), cx, of, toward)
}

/**
 * A value with the modifiers on this stat applied: the adds summed, then the
 * total multiplied by every multiplier, held to the stat's range. A stat no
 * modifier names reads as it is.
 */
function modified(state: GameState, game: Game, key: string, value: number, modifiers: readonly StatModifier[], cx: FeatureContext): number {
  let add = 0
  let multiply = 1
  let named = false
  for (const modifier of modifiers) {
    if (modifier.stat !== key) continue
    named = true
    add += modifier.add ?? 0
    multiply *= modifier.multiply ?? 1
  }
  return named ? clampStat(state, game, key, (value + add) * multiply, cx) : value
}

/** Returns the level a value is at, the number of thresholds in `at`, lowest first, it has reached. */
export function levelAt(value: number, at: readonly number[]): number {
  let level = 0
  for (const threshold of at) {
    if (value >= threshold) level += 1
    else break
  }
  return level
}

/**
 * Returns a stat's place in its `levels`, with its level, its name from `levels.names` (null without names) and the
 * value the next level starts at (null at the top). Undefined for a stat with no levels.
 *
 * `progress` runs from 0 at this level's start to 1 at the next, and is 1 at the top.
 */
export function statLevel(
  state: GameState,
  game: Game,
  id: string,
  of: string | undefined,
  cx: FeatureContext,
  toward?: string,
): { level: number; name: string | null; next: number | null; progress: number } | undefined {
  const def = statOf(game, id)
  if (!def?.levels) return undefined
  const at = def.levels.at
  const value = statValue(state, game, id, of, cx, toward)
  const level = levelAt(value, at)
  const name = def.levels.names?.[level] ?? null
  const next = level < at.length ? at[level] : null
  if (next === null) return { level, name, next, progress: 1 }
  const from = level === 0 ? statMin(state, game, id, cx, of, toward) : at[level - 1]
  const progress = next > from ? Math.max(0, Math.min(1, (value - from) / (next - from))) : 0
  return { level, name, next, progress }
}

/** Where a stat's past is kept for one owner: the player's, an entity's, or a link's by its two ends. */
function historyKey(state: GameState, game: Game, def: StatDef, whose: string | undefined, toward: string | undefined): string | undefined {
  const link = linkOf(game, def.of)
  if (!link) return ownerOf(state, whose) ?? 'player'
  const ends = endsOf(state, whose, toward)
  return ends && keyed(link, ...ends).join(' ')
}

/** Returns what a stat read as each past turn began, oldest first and this turn's last. Empty for one that keeps no history. */
export function statHistory(state: GameState, game: Game, id: string, whose?: string, toward?: string): readonly number[] {
  const def = statOf(game, id)
  if (def?.history === undefined || !isThere(state, game, id, whose, toward)) return []
  const key = historyKey(state, game, def, whose, toward)
  return (key !== undefined && state.history?.[id]?.[key]) || []
}

/** The state without the past the keys `gone` picks, of the stats `on` picks. */
function withoutPast(state: GameState, on: (stat: string) => boolean, gone: (key: string) => boolean): GameState {
  const past = Object.entries(state.history ?? {})
  if (!past.some(([stat, kept]) => on(stat) && Object.keys(kept).some(gone))) return state
  const left = past.map(([stat, kept]) => [stat, on(stat) ? Object.fromEntries(Object.entries(kept).filter(([key]) => !gone(key))) : kept])
  return { ...state, history: Object.fromEntries(left) as GameState['history'] }
}

/** Returns the state with nothing kept of an entity's past or its links', for one that's gone. One made again starts its own. */
export function dropHistory(state: GameState, ref: string): GameState {
  return withoutPast(
    state,
    () => true,
    (key) => key.split(' ').includes(ref),
  )
}

/** Returns the state with nothing kept of one link's past, for two that have parted. */
export function dropLinkHistory(state: GameState, game: Game, link: LinkDef, of: EntityRef, toward: EntityRef): GameState {
  const key = keyed(link, of, toward).join(' ')
  return withoutPast(
    state,
    (stat) => statOf(game, stat)?.of === link.id,
    (one) => one === key,
  )
}

/**
 * Returns what a stat read some turns ago, 1 being the end of the last turn. Further back than is kept gives the oldest
 * kept, and with nothing kept it's the value now.
 */
export function pastValue(state: GameState, game: Game, id: string, ago: number, whose: string | undefined, cx: FeatureContext, toward?: string): number {
  const kept = statHistory(state, game, id, whose, toward)
  const at = kept.length - Math.max(1, Math.floor(ago))
  return kept.length ? kept[Math.max(0, at)]! : statValue(state, game, id, whose, cx, toward)
}

/** Everyone who has a stat now: the player, each entity of its kind, or each link of its sort. */
function holdersOf(state: GameState, game: Game, def: StatDef): [of?: EntityRef, toward?: EntityRef][] {
  if (def.of === undefined) return [[]]
  const link = linkOf(game, def.of)
  if (!link) return entitiesOf(state, game, def.of).map((ref) => [ref])
  return entitiesOf(state, game, link.from).flatMap((of) =>
    linkedTo(state, game, link.id, of)
      .filter((toward) => !link.both || of < toward)
      .map((toward): [EntityRef, EntityRef] => [of, toward]),
  )
}

/**
 * Returns the state with what each stat with a `history` reads now kept, as a turn begins. Those no longer in the game
 * are forgotten.
 */
export function keepHistory(state: GameState, game: Game, cx: FeatureContext): GameState {
  const charted = (game.stats ?? []).filter((def) => def.history !== undefined && def.history >= 1)
  if (!charted.length) return state
  const history = Object.fromEntries(
    charted.map((def) => [
      def.id,
      Object.fromEntries(
        holdersOf(state, game, def).map(([of, toward]) => {
          const key = historyKey(state, game, def, of, toward)!
          // One more than the turns asked for: the last is the turn that's beginning.
          const kept = (state.history?.[def.id]?.[key] ?? []).slice(-Math.floor(def.history!))
          return [key, [...kept, statValue(state, game, def.id, of, cx, toward)]]
        }),
      ),
    ]),
  )
  return { ...state, history }
}

/** Returns the ids of the stats a formula reads by id alone, which are the same owner's. */
export function formulaStats(formula: Formula): string[] {
  if (typeof formula === 'number') return []
  if (typeof formula === 'string') return [formula]
  if ('sum' in formula) return formula.sum.flatMap(formulaStats)
  if ('product' in formula) return formula.product.flatMap(formulaStats)
  if ('min' in formula && Array.isArray(formula.min)) return formula.min.flatMap(formulaStats)
  if ('max' in formula && Array.isArray(formula.max)) return formula.max.flatMap(formulaStats)
  if ('scale' in formula) return formulaStats(formula.scale)
  if ('clamp' in formula) return formulaStats(formula.clamp)
  return []
}

/** The ways a stat's `round` can round, every one of `StatRound`. */
const ROUNDS: Record<StatRound, true> = { none: true, floor: true, round: true, ceil: true }

/** A value from content in a problem, as it's written. */
const written = (value: unknown): string => JSON.stringify(value) ?? String(value)

/** The keys of the amounts a formula takes that it has no form of its own for. */
const AMOUNT_KEYS = ['stat', 'kv', 'value', 'count', 'over', 'total', 'average', 'highest', 'lowest'] as const

/** What's wrong with the shape of a formula, wherever it's nested. Content without types can write anything here. */
function formulaProblems(formula: unknown): string[] {
  if (typeof formula === 'number' && Number.isFinite(formula)) return []
  if (typeof formula === 'string' && formula) return []
  if (typeof formula === 'object' && formula !== null) {
    const has = formula as Record<string, unknown>
    if ('scale' in has) return [...formulaProblems(has.scale), ...(typeof has.by === 'number' ? [] : ['derive has a { scale } with no number in by'])]
    if ('clamp' in has) {
      const ends = (['min', 'max'] as const).filter((end) => has[end] !== undefined && typeof has[end] !== 'number')
      return [...formulaProblems(has.clamp), ...ends.map((end) => `derive has a { clamp } whose ${end} isn't a number`)]
    }
    for (const list of ['sum', 'product', 'min', 'max']) if (Array.isArray(has[list])) return has[list].flatMap(formulaProblems)
    // The rest is an amount, whose own shape and names the checker reads.
    if (AMOUNT_KEYS.some((key) => key in has)) return []
  }
  return [
    `derive is made of amounts and { sum }, { product }, { min } and { max } of a list, { scale, by } and { clamp, min, max }; this one has ${written(formula)}`,
  ]
}

/** Returns the parts of a formula that are amounts of another kind: someone else's stat, a kv key, a value, a count or a total. */
function formulaAmounts(formula: Formula): Amount[] {
  if (typeof formula !== 'object' || formula === null) return []
  const has = formula as Record<string, unknown>
  if ('scale' in has) return formulaAmounts(has.scale as Formula)
  if ('clamp' in has) return formulaAmounts(has.clamp as Formula)
  for (const list of ['sum', 'product', 'min', 'max']) if (Array.isArray(has[list])) return (has[list] as Formula[]).flatMap(formulaAmounts)
  return AMOUNT_KEYS.some((key) => key in has) ? [formula as Amount] : []
}

/** The ids of the stats the conditions and amounts in a selection read, however deep. What a plugin's own call reads isn't known here. */
function askedStats(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(askedStats)
  if (typeof node !== 'object' || node === null) return []
  const { stat, level, ago, ...rest } = node as Record<string, unknown>
  return [
    ...[stat, level].filter((id): id is string => typeof id === 'string' && ago === undefined),
    ...Object.entries(rest).flatMap(([key, child]) => (key.includes('/') || key === 'with' ? [] : askedStats(child))),
  ]
}

/** Returns the ids of the stats an amount reads, whoever's they are, those its selections ask about included. A value's own aren't known here. */
function amountStats(amount: unknown): string[] {
  if (typeof amount === 'string') return [amount]
  if (typeof amount !== 'object' || amount === null) return []
  const has = amount as Record<string, unknown>
  // Its past is kept, so reading that never comes back round.
  if (typeof has.stat === 'string') return has.ago === undefined ? [has.stat] : []
  if ('kv' in has || 'value' in has) return []
  if ('count' in has) return askedStats([has.count, has.where])
  return [
    ...['sum', 'product', 'min', 'max', 'scale', 'clamp', 'total', 'average', 'highest', 'lowest', 'weight'].flatMap((key) =>
      Array.isArray(has[key]) ? has[key].flatMap(amountStats) : amountStats(has[key]),
    ),
    ...askedStats([has.over, has.where]),
  ]
}

/**
 * Returns the problems with the game's derived stats, rounding and levels, each with where it is, such as `stat brains`.
 *
 * It reports a `round` there isn't, a formula that isn't one, a formula that names an unknown stat or another owner's, a cycle, a derived stat that is spendable or
 * has a start, and levels out of order or outside the stat's range.
 */
export function statProblems(game: Game): { where: string; what: string }[] {
  const out: { where: string; what: string }[] = []
  const stats = game.stats ?? []
  const byId = new Map(stats.map((stat) => [stat.id, stat]))
  // The stats whose formula can't be read, so nothing is asked of what it names.
  const broken = new Set<string>()
  for (const stat of stats) {
    const where = `stat ${stat.id}`
    if (stat.round !== undefined && !Object.hasOwn(ROUNDS, stat.round))
      out.push({ where, what: `round is ${Object.keys(ROUNDS).join(', ')}; this one is ${written(stat.round)}` })
    const malformed = stat.derive === undefined ? [] : formulaProblems(stat.derive)
    if (malformed.length) {
      broken.add(stat.id)
      out.push(...malformed.map((what) => ({ where, what })))
    }
    if (stat.derive !== undefined) {
      for (const id of malformed.length ? [] : formulaStats(stat.derive)) {
        const used = byId.get(id)
        if (!used) out.push({ where, what: `derive reads unknown stat "${id}"` })
        else if (used.of !== stat.of)
          out.push({ where, what: `derive reads stat "${id}", which belongs to ${used.of ?? 'the player'}, not ${stat.of ?? 'the player'}` })
      }
      if (stat.spendable) out.push({ where, what: 'a derived stat cannot be spendable: it is never written' })
      if (stat.start !== undefined) out.push({ where, what: 'a derived stat has no start: it is worked out' })
    }
    if (stat.history !== undefined && !(Number.isInteger(stat.history) && stat.history >= 1))
      out.push({ where, what: `history is a whole number of turns, from 1; this one is ${written(stat.history)}` })
    if (stat.share !== undefined) {
      const link = linkOf(game, stat.of)
      if (!(typeof stat.share === 'number' && Number.isFinite(stat.share) && stat.share > 0)) out.push({ where, what: 'share is a total above 0' })
      if (!link) out.push({ where, what: 'has a share, which is split between the links of one entity: its of has to name a link' })
      else if (link.both) out.push({ where, what: `has a share on "${link.id}", which is both ways: neither end is the one it's split for` })
      for (const field of ['min', 'max', 'start', 'derive'] as const)
        if (stat[field] !== undefined) out.push({ where, what: `has a share, which runs from 0 to its total, so it takes no ${field}` })
    }
    if (stat.levels) {
      const at = stat.levels.at
      if (!Array.isArray(at) || !at.length) out.push({ where, what: 'levels.at needs at least one threshold' })
      else {
        if (at.some((n, i) => i > 0 && n <= at[i - 1])) out.push({ where, what: 'levels.at must go up, each threshold above the last' })
        // A bound worked out in play can be anything: only one written as a number is checked here.
        const min = typeof stat.min === 'number' ? stat.min : stat.min === undefined ? 0 : -Infinity
        const max = typeof stat.max === 'number' ? stat.max : stat.max === undefined ? (stat.share ?? 100) : Infinity
        const outside = at.filter((n) => n < min || n > max)
        if (outside.length) out.push({ where, what: `levels.at ${outside.join(', ')} outside the stat's range (${min} to ${max})` })
        const names = stat.levels.names
        if (names !== undefined && (!Array.isArray(names) || names.length !== at.length + 1 || names.some((name) => typeof name !== 'string' || !name.trim())))
          out.push({ where, what: `levels.names needs ${at.length + 1} names, one for level 0 and one for each threshold in at` })
      }
    }
  }
  // Cycles: a derived stat that reads itself, however far round.
  const reported = new Set<string>()
  const visit = (id: string, path: string[]): void => {
    const def = byId.get(id)
    if (def?.derive === undefined || broken.has(id)) return
    const at = path.indexOf(id)
    if (at >= 0) {
      const cycle = path.slice(at)
      const key = [...cycle].sort().join(',')
      if (!reported.has(key)) {
        reported.add(key)
        out.push({ where: `stat ${id}`, what: `derive goes round in a cycle: ${[...cycle, id].join(' → ')}` })
      }
      return
    }
    for (const next of new Set([...formulaStats(def.derive), ...formulaAmounts(def.derive).flatMap(amountStats)])) visit(next, [...path, id])
  }
  for (const stat of stats) visit(stat.id, [])
  return out
}

/** The bounds and derived stats being worked out now, so one that reads itself back stops instead of going round. */
const working = new Set<string>()

/** Returns true while a stat is being worked out, when one that comes back to itself reads a stand-in, so nothing read is worth keeping. */
export const workingOut = (): boolean => working.size > 0

/** What `work` returns, or `fallback` when `key` is already being worked out further up. */
function once(key: string, fallback: number, work: () => number): number {
  if (working.has(key)) return fallback
  working.add(key)
  try {
    return work()
  } finally {
    working.delete(key)
  }
}

/** A stat's bound worked out: as written for a number, else its `Amount` read now, with `fallback` while it is already being read. */
function bound(state: GameState, game: Game, id: string, which: 'min' | 'max', fallback: number, cx: FeatureContext, of?: string, toward?: string): number {
  const def = statOf(game, id)
  const total = shareTotal(game, def)
  if (total !== undefined) return which === 'min' ? 0 : total
  const amount = def?.[which]
  if (amount === undefined) return fallback
  if (typeof amount === 'number') return amount
  // A value nobody declares, as from a plugin the game no longer has, leaves the default.
  if (typeof amount === 'object' && 'value' in amount && !cx.customValue(game, amount.value)) return fallback
  const key = `${which} ${id}`
  return once(key, fallback, () => {
    const value = cx.amount(state, game, aboutOwner(state, game, id, amount, of, toward))
    return Number.isFinite(value) ? value : fallback
  })
}

/** Returns a stat's highest value now, its `max` worked out for its owner when it's an `Amount`. 100 when the stat sets none. */
export function statMax(state: GameState, game: Game, id: string, cx: FeatureContext, of?: string, toward?: string): number {
  return bound(state, game, id, 'max', 100, cx, of, toward)
}

/** Returns a stat's lowest value now, its `min` worked out for its owner when it's an `Amount`. 0 when the stat sets none. */
export function statMin(state: GameState, game: Game, id: string, cx: FeatureContext, of?: string, toward?: string): number {
  return bound(state, game, id, 'min', 0, cx, of, toward)
}

/** Returns a value held to the stat's range, 0 to 100 unless the stat sets `min` or `max`. */
export function clampStat(state: GameState, game: Game, id: string, value: number, cx: FeatureContext, of?: string, toward?: string): number {
  return Math.max(statMin(state, game, id, cx, of, toward), Math.min(statMax(state, game, id, cx, of, toward), value))
}

/** Returns the refusal for a cost the player can't cover, from the stat's `lacking`, else the `notEnough` string with the stat's label in lower case. */
export function lackingLine(game: Game, id: string, amount: number): string {
  const def = statOf(game, id)
  if (def?.lacking) return counted(def.lacking, amount)
  return stringOf(game, 'notEnough', { stat: (def?.label ?? id).toLowerCase(), n: amount })
}

/** Returns a value written for the player with the stat's `format`. The bare number when the stat has no format. */
export function formatStat(def: StatDef | undefined, value: number): string {
  return def?.format ? counted(def.format, value) : asWords(value)
}

/**
 * Returns whether a stat's `format` has words besides the number, so a value written with it says what it is: `{n}
 * coins` does, `{n}%` and `£{n}` don't.
 */
export function namesItself(def: StatDef | undefined): boolean {
  const format = def?.format
  const words = typeof format === 'string' ? format : format ? format.other : ''
  return /\p{L}/u.test(words.replaceAll('{n}', ''))
}

/** A stat's words for a number, with `{n}` for it. It's one line for every number, or `one` for exactly 1 and `other` for the rest. */
export type StatWords = string | { one: string; other: string }

/** A stat's words for a number, with `{n}` filled in. */
function counted(words: StatWords, n: number): string {
  const text = typeof words === 'string' ? words : asWords(n) === '1' ? words.one : words.other
  return text.replaceAll('{n}', asWords(n))
}

/** Returns a stat as the player sees it, the player's or with `of` an entity's, and with `toward` the link's between the two. */
export function statView(state: GameState, game: Game, stat: StatDef, of: string | undefined, cx: FeatureContext, toward?: string): StatView {
  const value = statValue(state, game, stat.id, of, cx, toward)
  const level = stat.levels?.hidden ? undefined : statLevel(state, game, stat.id, of, cx, toward)
  return {
    key: stat.id,
    label: stat.label,
    value,
    min: statMin(state, game, stat.id, cx, of, toward),
    max: statMax(state, game, stat.id, cx, of, toward),
    text: formatStat(stat, value),
    ...(level ? { level } : {}),
    ...(stat.history !== undefined ? { history: statHistory(state, game, stat.id, of, toward) } : {}),
    ...withUi(stat.ui),
  }
}

/**
 * A notice for each of the player's stats a command took up a level, when the
 * stat's `levels` has a `notice`. Tagged `level`, one per stat: a second
 * level-up replaces the first while it is unseen.
 */
function levelUps(before: GameState, after: GameState, game: Game, cx: FeatureContext): GameState {
  let next = after
  for (const stat of game.stats ?? []) {
    if (stat.of || !stat.levels?.notice) continue
    const was = statLevel(before, game, stat.id, undefined, cx)?.level ?? 0
    const reached = statLevel(after, game, stat.id, undefined, cx)
    const now = reached?.level ?? 0
    if (now <= was) continue
    const title = stat.levels.notice
      .replaceAll('{label}', stat.label)
      .replaceAll('{level}', String(now))
      .replaceAll('{name}', reached?.name ?? String(now))
    next = notify(next, { id: `level.${stat.id}`, title, tag: 'level' })
  }
  return next
}

/** What a `stat` effect leaves: held to the stat's range, on the player or an entity. */
function writeStat(
  state: GameState,
  game: Game,
  key: StatKey,
  of: string | undefined,
  to: (was: number) => number,
  cx: FeatureContext,
  toward?: string,
): GameState {
  // Written with `of` already made real: `'you'` and `'player'` are read by `ownerOf` first.
  // A derived stat is worked out, never written: the loader reports the effect.
  if (statOf(game, key)?.derive !== undefined) return state
  const link = linkOf(game, statOf(game, key)?.of)
  if (link) {
    const ends = endsOf(state, of, toward)
    if (!ends || !isLinked(state, game, link, ...ends)) return state
    const total = shareTotal(game, statOf(game, key))
    if (total !== undefined) return writeShare(state, game, link, ...ends, key, total, to)
    const was = linkStat(state, game, link, ...ends, key) ?? statOf(game, key)?.start ?? 0
    return writeLinkStats(state, game, link, ...ends, { [key]: clampStat(state, game, key, to(was), cx, ...ends) })
  }
  if (of !== undefined) {
    const entity = entityOf(state, game, of)
    if (!entity) return state
    const value = clampStat(state, game, key, to(entityStat(state, game, of, key) ?? statOf(game, key)?.start ?? 0), cx, of)
    return writeEntity(state, of, { ...entity, stats: { ...entity.stats, [key]: value } })
  }
  const was = state.stats[key] ?? 0
  const value = clampStat(state, game, key, to(was), cx)
  return { ...state, stats: { ...state.stats, [key]: value } }
}

/** The stats feature, which keeps the player's stats, reads every stat and raises level-up notices. */
export const stats = defineFeature<StatsShape>({
  name: 'stats',
  state: {
    stats: { start: (game) => startingStats(game) },
    history: { start: () => ({}), load: () => ({}) },
  },
  // The first point of a chart is what the game starts with.
  started: (state, game, cx) => keepHistory(state, game, cx),
  conditions: {
    stat: {
      holds: (state, condition, game, cx) => {
        const of = ownerOf(state, condition.of)
        // An entity that is not there fails every range, `lt` included, and so do two that aren't linked.
        if (!isThere(state, game, condition.stat, condition.of, condition.toward)) return false
        if (!game) return inRange(state.stats[condition.stat] ?? 0, condition)
        return inRange(statValue(state, game, condition.stat, of, cx, condition.toward), condition)
      },
      explain: (state, condition, game, cx) => {
        const of = ownerOf(state, condition.of)
        const read = (whose?: string) => (game ? statValue(state, game, condition.stat, whose, cx, condition.toward) : (state.stats[condition.stat] ?? 0))
        if (of === undefined) return `stat ${condition.stat} is ${read()}; wants ${wanted(condition)}`
        if (!hasEntity(state, game, of)) return `${of} is not in the game`
        if (!isThere(state, game, condition.stat, of, condition.toward)) return `${of} is not linked to ${condition.toward ?? 'anyone'}`
        const between = condition.toward === undefined ? '' : ` toward ${condition.toward}`
        return `${of} stat ${condition.stat}${between} is ${read(of)}; wants ${wanted(condition)}`
      },
      references: (condition) => [{ stat: condition.stat, of: condition.of, toward: condition.toward }, ...ofKind(condition.of)],
    },
    level: {
      holds: (state, condition, game, cx) => {
        const of = ownerOf(state, condition.of)
        if (!isThere(state, game, condition.level, condition.of, condition.toward)) return false
        return inRange(game ? (statLevel(state, game, condition.level, of, cx, condition.toward)?.level ?? 0) : 0, condition)
      },
      explain: (state, condition, game, cx) => {
        const of = ownerOf(state, condition.of)
        if (of !== undefined && !hasEntity(state, game, of)) return `${of} is not in the game`
        const level = game ? (statLevel(state, game, condition.level, of, cx, condition.toward)?.level ?? 0) : 0
        return `${of === undefined ? '' : `${of} `}stat ${condition.level} is at level ${level}; wants ${wanted(condition)}`
      },
      references: (condition) => [{ stat: condition.level, of: condition.of, toward: condition.toward }, ...ofKind(condition.of)],
    },
  },
  effects: {
    stat: {
      apply: (state, effect, game, cx) => {
        const set = 'to' in effect
        const of = ownerOf(state, effect.of)
        const amount = cx.amount(state, game, set ? effect.to : effect.by)
        const upTo = !set && effect.upTo !== undefined ? cx.amount(state, game, effect.upTo) : undefined
        const downTo = !set && effect.downTo !== undefined ? cx.amount(state, game, effect.downTo) : undefined
        // The change `by` makes, held short of `upTo` or `downTo` when the effect has one.
        let by = amount
        const after = writeStat(state, game, effect.stat, of, (was) => (set ? amount : was + (by = cappedBy(was, amount, upTo, downTo))), cx, effect.toward)
        if (after === state || of !== undefined) return after
        const delta = set ? after.stats[effect.stat] - (state.stats[effect.stat] ?? 0) : by
        return cx.statHooks(state, after, effect.stat, delta, game)
      },
      references: (effect) => [
        { stat: effect.stat, of: effect.of, toward: effect.toward, writes: true },
        ...ofKind(effect.of),
        ...('to' in effect ? [{ amount: effect.to }] : [effect.by, effect.upTo, effect.downTo].flatMap((amount) => (amount === undefined ? [] : [{ amount }]))),
      ],
    },
  },
  pack: {
    // A later pack's stat replaces an earlier one's by id. The base game's own aren't merged.
    merge: () => {
      const merged = new Map<string, { value: StatDef; from: string }>()
      return {
        base: () => {},
        add: (pack, from) => {
          for (const stat of pack.stats ?? []) merged.set(stat.id, { value: stat, from })
        },
        finish: (game) => {
          game.stats = [...merged.values()].map((entry) => entry.value)
        },
        from: (_list, id) => (id === undefined ? undefined : merged.get(id)?.from),
      }
    },
  },
  content: {
    stats: { declares: byId('stat'), words: listWords('stats', 'stat', { label: true, format: true, lacking: true, levels: { notice: true, names: [true] } }) },
  },
  lists: ['stat'],
  // A kept stat of the player's the save lacks starts at its start. An entity's reads its start until play changes it.
  fill: {
    part: 'stats',
    run: (state, game) => {
      const lacking = (game.stats ?? []).filter((stat) => stat.derive === undefined && !stat.of && state.stats?.[stat.id] === undefined)
      return lacking.length ? { ...state, stats: { ...state.stats, ...Object.fromEntries(lacking.map((stat) => [stat.id, stat.start ?? 0])) } } : state
    },
  },
  // A New Game+ carries the player's stats `carryOver` lists, held to the new game's range.
  carry: {
    key: 'stats',
    run: (fresh, game, from, _options, cx) => {
      const stats = { ...fresh.stats }
      for (const id of game.carryOver?.stats ?? []) {
        if (typeof from.stats?.[id] === 'number') stats[id] = clampStat(fresh, game, id, from.stats[id], cx)
      }
      return { stats }
    },
    check: (game, tools) => {
      const statsById = new Map((game.stats ?? []).map((stat) => [stat.id, stat]))
      for (const id of game.carryOver?.stats ?? []) {
        const def = statsById.get(id)
        if (!def) tools.problem({ list: 'carryOver' }, 'carryOver', `unknown stat "${id}"`)
        else if (def.of !== undefined) tools.problem({ list: 'carryOver' }, 'carryOver', `stat "${id}" belongs to ${def.of}, not the player`)
      }
    },
  },
  check: (game, tools) => {
    tools.twice(
      'stat',
      'stats',
      (game.stats ?? []).map((entry) => entry.id),
    )
    const kindIds = new Set([...(game.kinds ?? []), ...(game.plugins ?? []).flatMap((plugin) => plugin.content?.kinds ?? [])].map((kind) => kind.id))
    for (const stat of game.stats ?? []) {
      const source = { list: 'stat', id: stat.id }
      const where = `stat ${stat.id}`
      const link = linkOf(game, stat.of)
      // A formula, a range and a `visible` are asked of each owner: any entity of the kind, or any link's two ends.
      const ofAny = <T>(value: T): T =>
        link ? bindLink(value, anyOf(link.from), anyOf(link.to)) : stat.of === undefined ? value : bindOwner(value, anyOf(stat.of))
      if (stat.of !== undefined && !link && !kindIds.has(stat.of)) tools.problem(source, where, `belongs to unknown kind "${stat.of}"`)
      tools.check(source, where, [
        ...(stat.min !== undefined ? [{ amount: ofAny(stat.min) }] : []),
        ...(stat.max !== undefined ? [{ amount: ofAny(stat.max) }] : []),
        ...(stat.derive !== undefined
          ? formulaAmounts(stat.derive).map((amount) => ({
              within: 'derive',
              refs: [{ amount: ofAny(amount) }],
            }))
          : []),
        { when: ofAny(stat.visible) },
        ...(stat.levels?.notice !== undefined ? [{ tokens: stat.levels.notice }] : []),
        { ui: stat.ui, on: 'stat', id: stat.id },
      ])
    }
    // Derived stats and levels: formulas, cycles, thresholds.
    for (const { where, what } of statProblems(game)) tools.problem({ list: 'stat', id: where.slice('stat '.length) }, where, what)
  },
  resolve: (game) => {
    const statsById = new Map((game.stats ?? []).map((stat) => [stat.id, stat]))
    return {
      stat: (ref) => {
        const def = statsById.get(ref.stat)
        if ('starts' in ref) {
          if (def?.of !== ref.starts) return [`no ${ref.starts} stat named "${ref.stat}"`]
          return def.derive !== undefined ? [`stat "${ref.stat}" is derived: it is worked out, never written`] : []
        }
        if (!def) return [`unknown stat "${ref.stat}"`]
        const out: string[] = []
        const link = linkOf(game, def.of)
        if (!link) {
          const owner = statOwnerProblem(def.of, ref.stat, ref.of)
          if (owner) out.push(owner)
          if (ref.toward !== undefined) out.push(`stat "${ref.stat}" isn't on a link, so it takes no toward`)
        } else if (ref.of === undefined || ref.toward === undefined)
          out.push(`stat "${ref.stat}" is on the link ${link.id}: name both ends, with of and toward`)
        else out.push(...endProblems(link, ref.of, ref.toward))
        if (ref.ago !== undefined) {
          if (!(typeof ref.ago === 'number' && Number.isInteger(ref.ago) && ref.ago >= 1))
            out.push(`ago is a whole number of turns, from 1, not ${written(ref.ago)}`)
          else if (def.history === undefined) out.push(`stat "${ref.stat}" keeps no history: give it one to read it with ago`)
          else if (ref.ago > def.history + 1) out.push(`stat "${ref.stat}" keeps ${def.history} turns, so ago: ${ref.ago} reads no further back`)
        }
        if (ref.writes && def.derive !== undefined) out.push(`stat "${ref.stat}" is derived: it is worked out, never written`)
        return out
      },
    }
  },
  view: (state, game, _shown, cx) => ({
    // The listed stats the player can see right now, in the order the game declared them.
    stats: (game.stats ?? [])
      .filter((stat) => !stat.of && stat.listed !== false && cx.holds(state, game, stat.visible))
      .map((stat) => statView(state, game, stat, undefined, cx)),
    statsById: Object.fromEntries((game.stats ?? []).filter((stat) => !stat.of).map((stat) => [stat.id, statView(state, game, stat, undefined, cx)])),
  }),
  // After the plugins' `onCommand` hooks, so a level a hook's reward reached is noticed too.
  afterCommand: { at: 'afterPlugins', run: levelUps },
})
