/**
 * The kv store: keys with a true/false, number or text value. A key is the
 * player's, or with `of`, someone else's: an entity's (`'staff:ana'`), a
 * storyline's (`'storyline:baker'`), or the running minigame's (`'minigame'`).
 *
 * It also has the `value` condition, which compares a plugin's or the game's
 * value the way `kv` compares a key, so content reads a plugin's data like a
 * variable while only the plugin writes it.
 */
import { entityKv, entityOf, hasEntity, ofKind, ownerOf, writeEntity } from '../entities.ts'
import { storylineOf } from '../storylines.ts'
import type { Game } from '../game.ts'
import type { Reference } from '../references.ts'
import type { Amount, GameState, KvValue, Range } from '../types.ts'
import { byKey, defineFeature, mergedByKey, type FeatureContext } from './feature.ts'
import { asCount, bounded, cappedBy, inRange, wanted } from '../range.ts'
import type { PluginArgs } from '../plugin.ts'

/** The prefix of an `of` that names a storyline's kv store, as in `'storyline:baker'`. */
export const STORYLINE_KV = 'storyline:'

/** The `of` that names the running minigame's kv store. */
export const MINIGAME_KV = 'minigame'

/** The kv feature's state, calls and content keys, as types. */
export type KvShape = {
  state: {
    /** The player's kv store, keys with a true/false, number or text value. */
    kv: Record<string, KvValue>
    /**
     * The number of times the turn `turn` has made each draw, a key's `random` or an `each`'s `draw`, so the same draw
     * made again is a new one.
     */
    draws: { turn: number; counts: Record<string, number> }
  }
  conditions: {
    /**
     * A condition on a key in a kv store, such as `{ kv: 'lies', gte: 3 }`. With no `is` and no range, it holds
     * while the key is set to a truthy value.
     *
     * With `is`, it holds while the key equals that value or one of a list. With a range, it holds while the key's
     * number is in it, and a value that is not a number counts as 0. With `of`, it reads another store: an entity's
     * (`{ kv: 'role', of: '$', is: 'cook' }`), a storyline's (`of: 'storyline:baker'`) or the running minigame's
     * (`of: 'minigame'`). It never holds for an owner that isn't there.
     */
    kv: { kv: string; is?: KvValue | readonly KvValue[]; of?: string } & Range
    /**
     * A condition on a value by full name, a plugin's (`'inventory/count'`) or the game's (`'game/…'`), asked `with`
     * its arguments, such as `{ value: 'inventory/count', with: { entity: 'food:coffee' }, gte: 1 }`.
     *
     * It compares as `kv` does. With `is`, it holds while the value equals that value or one of a list. With a range,
     * it holds while the value's number is in it, and text counts as 0. With neither, it holds while the value is a
     * number other than 0 or text other than `''`. It never holds for a value nobody declares.
     */
    value: { value: string; with?: PluginArgs; is?: KvValue | readonly KvValue[] } & Range
  }
  effects: {
    /**
     * An effect that sets a key `to` a value, changes its number `by` an amount, or sets it to a whole number drawn
     * from `random: [min, max]`. With `of`, the key is an entity's, a storyline's or the running minigame's.
     *
     * A value that is not a number counts as 0 for `by`. `upTo` stops a rise at that value and `downTo` a fall, as in
     * `{ kv: 'heat', by: -1, downTo: 0 }`, and neither moves a number already past it back. `random` includes both ends
     * and is seeded by the save, and each draw is a new one, however many a turn has.
     *
     * `by`, `upTo`, `downTo` and the ends of `random` are each an `Amount`. `to` takes one too when it's an object, such
     * as `{ kv: 'best', to: { kv: 'score' } }`. Text in `to` is the text, never a stat's id.
     */
    kv:
      | { kv: string; to: KvValue | AmountObject; of?: string }
      | { kv: string; by: Amount; upTo?: Amount; downTo?: Amount; of?: string }
      | { kv: string; random: [Amount, Amount]; of?: string }
  }
  game: {
    /** The kv store a new game starts with, such as the stretch it opens in, `{ phase: 'arrival' }`. */
    kv?: Record<string, KvValue>
    /** The keys the engine puts back at the start of each turn, with the value each goes back to. Use them to count something once a turn. */
    resets?: Record<string, KvValue>
  }
  pack: {
    /** The pack's starting kv store, by key. A later pack's value replaces an earlier one's. */
    kv?: Record<string, KvValue>
    /** The pack's keys reset each turn, by key. A later pack's value replaces an earlier one's. */
    resets?: Record<string, KvValue>
  }
  lists: 'reset' | 'kv'
  fill: 'kv'
}

/** An amount written as an object, which can't be read as a kv value. */
type AmountObject = Exclude<Amount, string | number>

/** Is this `to` an amount to work out, and not a value to write as it is? */
const isAmount = (to: KvValue | AmountObject): to is AmountObject => typeof to === 'object' && to !== null

/** One kv store: what it holds, and the state with a key of it set. Undefined for an owner that isn't there. */
type Store = { read: Readonly<Record<string, KvValue>>; write: (state: GameState, key: string, value: KvValue) => GameState }

/** How many times a minigame has started, as the minigames feature counts it. */
const plays = (state: GameState, id: string): number => (typeof state.kv[`minigame:${id}`] === 'number' ? (state.kv[`minigame:${id}`] as number) : 0)

/** The store `of` names: the player's with none, else an entity's, a storyline's or the running minigame's. */
function storeOf(state: GameState, game: Game | undefined, of: string | undefined): Store | undefined {
  if (of === undefined || of === 'player') return { read: state.kv, write: (on, key, value) => ({ ...on, kv: { ...on.kv, [key]: value } }) }
  if (of === MINIGAME_KV) {
    const running = state.minigame
    if (!running) return undefined
    return {
      read: running.kv,
      // A minigame keeps numbers: anything else counts as 0.
      write: (on, key, value) => (on.minigame ? { ...on, minigame: { ...on.minigame, kv: { ...on.minigame.kv, [key]: asCount(value) } } } : on),
    }
  }
  if (of.startsWith(STORYLINE_KV)) {
    const id = of.slice(STORYLINE_KV.length)
    return {
      read: storylineOf(state, id).kv,
      write: (on, key, value) => {
        const cur = storylineOf(on, id)
        return { ...on, storylines: { ...on.storylines, [id]: { ...cur, kv: { ...cur.kv, [key]: value } } } }
      },
    }
  }
  const owner = ownerOf(state, of)
  if (owner === undefined) return storeOf(state, game, undefined)
  if (!game || !hasEntity(state, game, owner)) return undefined
  return {
    read: entityKv(state, game, owner),
    write: (on, key, value) => {
      const entity = entityOf(on, game, owner)
      return entity ? writeEntity(on, owner, { ...entity, kv: { ...entity.kv, [key]: value } }) : on
    },
  }
}

/** Returns a key's value in the kv store `of` names. Undefined when the key is unset or the owner isn't there. */
export function kvValue(state: GameState, game: Game | undefined, key: string, of: string | undefined): KvValue | undefined {
  return storeOf(state, game, of)?.read[key]
}

/** Returns the references an `of` makes, for the content checker. It names a kind, a storyline or a minigame's key. */
export function ownerReferences(of: string | undefined, key: string): Reference[] {
  if (of === MINIGAME_KV) return [{ minigameKv: key }]
  if (of?.startsWith(STORYLINE_KV)) return [{ storyline: of.slice(STORYLINE_KV.length) }]
  return ofKind(of)
}

/** Returns a whole number drawn between two others, both included and in either order, seeded by `parts`. */
export function drawBetween(ends: [number, number], cx: FeatureContext, ...parts: (string | number)[]): number {
  const [low, high] = [Math.min(...ends), Math.max(...ends)].map(Math.round)
  return low + cx.draw(high - low + 1, ...parts)
}

/** How many times this turn has made the draw called `name`, and the state with one more counted. */
export function countDraw(state: GameState, name: string): { before: number; state: GameState } {
  const counts = state.draws.turn === state.turn ? state.draws.counts : {}
  const before = counts[name] ?? 0
  return { before, state: { ...state, draws: { turn: state.turn, counts: { ...counts, [name]: before + 1 } } } }
}

/**
 * A whole number from `random`, both ends included, and the state with the draw counted: the minigame's own draw for a
 * key of its, else one seeded by the save, the turn, the key and how many times the turn has drawn it. A turn's first
 * draw leaves the count out, so it's the number a command log from before the count drew.
 */
function drawn(state: GameState, of: string | undefined, key: string, ends: [number, number], cx: FeatureContext): { value: number; state: GameState } {
  const running = state.minigame
  if (of === MINIGAME_KV && running)
    return { value: drawBetween(ends, cx, 'minigame', running.id, state.seed, plays(state, running.id), running.steps, 'var', key), state }
  const { before, state: next } = countDraw(state, `${of ?? ''}|${key}`)
  return {
    value: drawBetween(ends, cx, 'kv', of ?? '', key, state.seed, state.turn, ...(before ? [before] : [])),
    state: next,
  }
}

/** Returns true when a key's or a value's `read` matches what a condition asks: `is`, a range, or else truthiness. */
function compares(read: KvValue, condition: { is?: KvValue | readonly KvValue[] } & Range): boolean {
  if (condition.is !== undefined) return Array.isArray(condition.is) ? (condition.is as KvValue[]).includes(read) : read === condition.is
  if (bounded(condition)) return inRange(asCount(read), condition)
  return Boolean(read)
}

/** What a condition with `is`, a range or neither wants, for `explain`. */
function wants(condition: { is?: KvValue | readonly KvValue[] } & Range): string {
  if (condition.is !== undefined)
    return Array.isArray(condition.is)
      ? `one of ${(condition.is as KvValue[]).map((entry) => JSON.stringify(entry)).join(', ')}`
      : `= ${JSON.stringify(condition.is)}`
  return bounded(condition) ? wanted(condition) : 'set'
}

/** Whose key a line about it names: nothing for the player's. */
const whose = (of: string | undefined) => (of === undefined || of === 'player' ? '' : `${of} `)

/** The kv feature, which keeps the player's kv store and reads and writes every kv store. */
export const kv = defineFeature<KvShape>({
  name: 'kv',
  state: {
    kv: { start: (game, options) => ({ ...game.kv, ...options.kv }) },
    draws: { start: () => ({ turn: 0, counts: {} }), load: () => ({ turn: 0, counts: {} }) },
  },
  conditions: {
    kv: {
      holds: (state, condition, game) => {
        // An owner that is not there has no keys to test: false, whatever was asked.
        const store = storeOf(state, game, condition.of)
        if (!store) return false
        const value = store.read[condition.kv]
        // A key nobody has set counts as 0 for `is`, as it does in a range and for `by`; it equals no other value.
        if (condition.is !== undefined) return compares(value === undefined ? 0 : value, condition)
        return compares(value as KvValue, condition)
      },
      explain: (state, condition, game) => {
        const store = storeOf(state, game, condition.of)
        if (!store) return `${condition.of} is not there; wants it there`
        const value = store.read[condition.kv]
        return `${whose(condition.of)}kv ${condition.kv} is ${value === undefined ? 'unset' : JSON.stringify(value)}; wants ${wants(condition)}`
      },
      references: (condition) => ownerReferences(condition.of, condition.kv),
    },
    value: {
      holds: (state, condition, game, cx) => {
        const read = cx.customValue(game, condition.value)?.(state, condition.with ?? {})
        return read !== undefined && compares(read, condition)
      },
      explain: (state, condition, game, cx) => {
        const read = cx.customValue(game, condition.value)?.(state, condition.with ?? {})
        return `value ${condition.value} is ${read === undefined ? 'not declared' : JSON.stringify(read)}; wants ${wants(condition)}`
      },
      references: (condition) => [{ value: condition.value, with: condition.with }],
    },
  },
  effects: {
    kv: {
      apply: (state, effect, game, cx) => {
        const store = storeOf(state, game, effect.of)
        if (!store) return state
        let value: KvValue
        if ('by' in effect) {
          const was = store.read[effect.kv]
          const from = typeof was === 'number' ? was : 0
          const [by, upTo, downTo] = [effect.by, effect.upTo, effect.downTo].map((amount) =>
            amount === undefined ? undefined : cx.amount(state, game, amount),
          )
          value = from + cappedBy(from, by!, upTo, downTo)
        } else if ('random' in effect) {
          const [low, high] = effect.random.map((end) => cx.amount(state, game, end))
          const draw = drawn(state, effect.of, effect.kv, [low, high], cx)
          return store.write(draw.state, effect.kv, draw.value)
        } else value = isAmount(effect.to) ? cx.amount(state, game, effect.to) : effect.to
        return store.write(state, effect.kv, value)
      },
      references: (effect) => [
        ...ownerReferences(effect.of, effect.kv),
        ...('by' in effect
          ? [effect.by, effect.upTo, effect.downTo].flatMap((amount) => (amount === undefined ? [] : [{ amount }]))
          : 'random' in effect
            ? effect.random.map((amount) => ({ amount }))
            : isAmount(effect.to)
              ? [{ amount: effect.to }]
              : []),
      ],
    },
  },
  pack: {
    merge: () => {
      const starts = mergedByKey<KvShape['game'], KvShape['pack'], KvValue>(
        'kv',
        (pack) => pack.kv,
        (game, store) => {
          game.kv = store
        },
      ).merge()
      const resets = mergedByKey<KvShape['game'], KvShape['pack'], KvValue>(
        'reset',
        (pack) => pack.resets,
        (game, store) => {
          game.resets = store
        },
      ).merge()
      return {
        base: () => {},
        add: (pack, from) => {
          starts.add(pack, from)
          resets.add(pack, from)
        },
        finish: (game) => {
          starts.finish(game)
          resets.finish(game)
        },
        from: (list, id) => starts.from(list, id) ?? resets.from(list, id),
      }
    },
  },
  content: { kv: { declares: byKey('kv'), words: null }, resets: { declares: byKey('reset'), words: null } },
  lists: ['reset', 'kv'],
  // The keys a new game starts with and the ones the game resets each turn, at those values, where the save lacks them.
  fill: {
    part: 'kv',
    run: (state, game) => {
      const lacking = Object.entries({ ...game.kv, ...game.resets }).filter(([key]) => state.kv?.[key] === undefined)
      return lacking.length ? { ...state, kv: { ...state.kv, ...Object.fromEntries(lacking) } } : state
    },
  },
  // A New Game+ carries the keys `carryOver.kv` lists; the ones the new game is given still win.
  carry: {
    key: 'kv',
    run: (fresh, game, from, options) => {
      const store = { ...fresh.kv }
      for (const key of game.carryOver?.kv ?? []) {
        if (from.kv?.[key] !== undefined) store[key] = from.kv[key]
      }
      return { kv: { ...store, ...options.kv } }
    },
  },
})
