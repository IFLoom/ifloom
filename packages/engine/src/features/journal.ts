/**
 * The journal: what happened, and when. Content declares the lines in
 * `journal`, and the `journal` effect writes one down with the turn and its
 * arguments. The same record serves a diary, a front page, a history of the
 * firm or the notes under a chart.
 *
 * The save keeps an entry's id, its arguments and when it was written, never
 * its words, so a translation or a corrected line reaches the entries already
 * written. A number is kept as it was that day.
 *
 * An entry is dated by the plugin that keeps the time, through its `moment`
 * and `momentLabel` providers, and by the turn when none does.
 */
import type { Game } from '../game.ts'
import type { WordArgs } from '../prose.ts'
import type { Reference } from '../references.ts'
import type { Amount, GameState, KvValue, Range } from '../types.ts'
import { bounded, inRange, wanted } from '../range.ts'
import { artSrc } from '../sceneBody.ts'
import { stringOf } from '../strings.ts'
import { byId, defineFeature, listWords, mergedById, together, type FeatureContext } from './feature.ts'

/** An entry the game declares in `journal`, written down in play by the `journal` effect as often as it happens. */
export type JournalEntryDef = {
  /** The entry's id, unique among the game's journal entries. */
  id: string
  /** The entry's heading, such as a headline. It can use the entry's arguments, as `text` can. */
  title?: string
  /** The entry's words. `$area` in them stands for the argument `area`, and tokens are filled when the entry is shown. */
  text: string
  /** The names of the arguments the words use, without the `$`. */
  args?: string[]
  /** The id of the entry's tag, from `journalTags`. */
  tag?: string
  /** The entry's weight against the others of its turn, for a front page that leads with the heaviest. It's 1 if left out. */
  weight?: number
  /** The entry's picture, a path in the game's `art/` folder. */
  image?: string
}

/** A tag the game declares in `journalTags`, which sorts entries, such as the news from the diary. */
export type JournalTagDef = {
  /** The tag's id, unique among the journal's tags. */
  id: string
  /** The tag's name, such as "News". */
  name: string
  /** The number of the tag's entries the save keeps, the newest. It's 200 if left out. */
  keep?: number
}

/** An entry as a save keeps it, in the order written. Its words stay in content. */
export type WrittenEntry = {
  /** The entry's number, counting every entry ever written from 1. */
  n: number
  /** The entry's id in `journal`. */
  entry: string
  /** The turn the entry was written in, from 0. */
  turn: number
  /** The moment the entry was written, as the plugin that keeps the time gives it, such as the calendar's day and period. */
  moment?: Record<string, KvValue>
  /** The entry's arguments, each an entity, some text or the number it was then. */
  with?: Record<string, string | number>
  /** The names of the entities made in play among the arguments, for when one is gone. */
  names?: Record<string, string>
}

/** The journal a save keeps, in `state.journal`. It holds no words, which the engine reads from content. */
export type JournalState = {
  /** The entries written, oldest first. */
  written: WrittenEntry[]
  /** The number of older entries the save no longer keeps, by entry id, so a count never goes down. */
  dropped: Record<string, number>
}

/** An entry as the player sees it, in `view.journal.entries`. */
export type JournalEntry = {
  /** The entry's key, unique in the list, for a UI that needs one. */
  key: string
  /** The entry's id in content. */
  id: string
  /** The entry's heading, filled in, or null when it has none. */
  title: string | null
  /** The entry's words, with its arguments and tokens filled in. */
  text: string
  /** The entry's picture's path, through `artSrc`. It's null when there is none. */
  image: string | null
  /** The id of the entry's tag, or null when it has none. */
  tag: string | null
  /** The entry's weight, 1 unless content gives another. */
  weight: number
  /** The turn the entry was written in, counted as `view.turn` is. */
  turn: number
  /** The entry's date as the player reads it, the calendar's line for that day or the turn. */
  when: string
}

/** The journal as the player sees it, in `view.journal`. */
export type JournalView = {
  /** The entries the save keeps, newest first. */
  entries: JournalEntry[]
  /** The game's tags, in the order declared, for tabs or headings. */
  tags: { id: string; name: string }[]
}

/** The journal entries a `journal` condition or amount asks about, by the entry's id or by a tag. */
export type JournalAsked = {
  /** The entry's id, or a tag's in `{ tag }` for any entry with it. */
  journal: string | { tag: string }
  /** Only entries written with these arguments. Any an entry was given besides these don't matter. */
  with?: WordArgs
  /** Only entries of the last so many turns, 1 for this turn alone. */
  within?: Amount
}

/** The journal feature's state, calls, content keys, view and reference, as types. */
export type JournalShape = {
  state: {
    /** The entries written down so far. */
    journal: JournalState
  }
  conditions: {
    /**
     * A condition on what was written down, such as `{ journal: 'hired' }`, or `{ journal: { tag: 'news' }, within: 4 }`
     * for any entry with a tag in the last four turns. With no range, one entry is enough.
     *
     * Entries the save no longer keeps still count, unless it asks `with` or `within`.
     */
    journal: JournalAsked & Range
  }
  effects: {
    /**
     * An effect that writes an entry down now, with its arguments, such as
     * `{ journal: 'hired', with: { who: '$', wage: { stat: 'wage', of: '$' } } }`.
     *
     * A string in `with` is an entity or text, never a stat. An amount written as an object is worked out and kept as
     * the number it was.
     */
    journal: { journal: string; with?: WordArgs }
  }
  game: {
    /** The game's journal entries. None if left out. */
    journal?: JournalEntryDef[]
    /** The game's journal tags, in the order a UI lists them. None if left out. */
    journalTags?: JournalTagDef[]
  }
  pack: {
    /** The pack's journal entries. A later pack's entry replaces an earlier one with the same id. */
    journal?: JournalEntryDef[]
    /** The pack's journal tags. A later pack's tag replaces an earlier one with the same id. */
    journalTags?: JournalTagDef[]
  }
  view: {
    /** The journal, with its words filled in. */
    journal: JournalView
  }
  lists: 'journal' | 'journalTag'
  references: {
    /** A reference to a journal entry, or a tag in `{ tag }`, with the arguments given. `writes` for an effect, which gives every argument the entry takes. */
    journal: { journal: string | { tag: string }; with?: WordArgs; writes?: boolean }
    /** A reference to a journal tag by id. */
    journalTag: { journalTag: string }
  }
}

/** How many entries of one tag, or of none, a save keeps when content doesn't say. */
const KEPT = 200

/** Returns the journal entry the game declares with this id. Undefined when there's none. */
export function journalEntryOf(game: Game, id: string): JournalEntryDef | undefined {
  return game.journal?.find((entry) => entry.id === id)
}

/** The moment an entry is written, or nothing when no plugin keeps the time. */
function momentNow(state: GameState, game: Game, cx: FeatureContext): { moment?: Record<string, KvValue> } {
  const moment = cx.moment(state, game)
  return moment ? { moment } : {}
}

/** Arguments as the save keeps them: an amount becomes the number it is now, `'you'` whoever is played now, and the rest stay. */
function kept(state: GameState, game: Game, args: WordArgs, cx: FeatureContext): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(args).map(([name, value]) => [
      name,
      typeof value === 'object' ? cx.amount(state, game, value) : value === 'you' ? (state.you ?? 'player') : value,
    ]),
  )
}

/** The journal with an entry added, and the oldest of its tag dropped past what the tag keeps. */
function added(record: JournalState, note: WrittenEntry, game: Game): JournalState {
  const tags = new Map((game.journal ?? []).map((def) => [def.id, def.tag]))
  // Those content no longer has are a list of their own: they show nothing, so they take no room from the ones that do.
  const tagOf = (entry: string) => (tags.has(entry) ? tags.get(entry) : null)
  const tag = tagOf(note.entry)
  const written = [...record.written, note]
  const keep = Math.max(1, Math.floor(game.journalTags?.find((one) => one.id === tag)?.keep ?? KEPT))
  let over = written.filter((one) => tagOf(one.entry) === tag).length - keep
  if (over <= 0) return { ...record, written }
  const dropped = { ...record.dropped }
  const left = written.filter((one) => {
    if (over <= 0 || tagOf(one.entry) !== tag) return true
    over -= 1
    dropped[one.entry] = (dropped[one.entry] ?? 0) + 1
    return false
  })
  return { written: left, dropped }
}

/** Returns how many of the entries asked about were written. Those no longer kept count unless it asks when or with what. */
export function writtenCount(state: GameState, asked: JournalAsked, game: Game, cx: FeatureContext): number {
  const { journal: entry, within } = asked
  const tagged = typeof entry === 'string' ? undefined : new Set((game.journal ?? []).flatMap((def) => (def.tag === entry.tag ? [def.id] : [])))
  const wants = (id: string) => (tagged ? tagged.has(id) : id === entry)
  const args = asked.with && Object.entries(kept(state, game, asked.with, cx))
  const after = within === undefined ? -Infinity : state.turn - cx.amount(state, game, within)
  const found = state.journal.written.filter(
    (one) => wants(one.entry) && one.turn > after && (args ?? []).every(([name, value]) => one.with?.[name] === value),
  ).length
  if (args || within !== undefined) return found
  return Object.entries(state.journal.dropped).reduce((sum, [id, n]) => (wants(id) ? sum + n : sum), found)
}

/** Returns the references a `journal` condition or amount makes, for the content checker. */
export function journalReferences(asked: JournalAsked): Reference[] {
  return [{ journal: asked.journal, with: asked.with }, ...(asked.within === undefined ? [] : [{ amount: asked.within }])]
}

/**
 * Returns the state with this turn's entries dated by the moment it is now. A turn that ends calls it once the
 * plugins' hooks have run, so an entry written before the clock moved has the date of the turn it's in.
 */
export function redated(state: GameState, game: Game, cx: FeatureContext): GameState {
  if (!state.journal.written.some((one) => one.turn === state.turn)) return state
  const { moment } = momentNow(state, game, cx)
  if (!moment) return state
  return { ...state, journal: { ...state.journal, written: state.journal.written.map((one) => (one.turn === state.turn ? { ...one, moment } : one)) } }
}

/** An entry in words, or nothing when content no longer has it. */
function shown(state: GameState, note: WrittenEntry, game: Game, def: JournalEntryDef | undefined, cx: FeatureContext): JournalEntry[] {
  if (!def) return []
  const say = (text: string) => cx.fillArgs(state, game, text, note.with ?? {}, note.names)
  return [
    {
      key: String(note.n),
      id: def.id,
      title: def.title === undefined ? null : say(def.title),
      text: say(def.text),
      image: def.image === undefined ? null : artSrc(def.image),
      tag: def.tag ?? null,
      weight: def.weight ?? 1,
      turn: note.turn,
      when: (note.moment && cx.momentLabel(state, game, note.moment)) ?? stringOf(game, 'turnLabel', { turn: note.turn + 1 }),
    },
  ]
}

/** The `$names` in some words, such as `area` in `Rain on $area`. A price, `$5`, isn't one. */
const namesIn = (text: unknown): string[] => (typeof text === 'string' ? [...text.matchAll(/\$([A-Za-z][A-Za-z0-9_]*)/g)].map((match) => match[1]!) : [])

const isRecord = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)

/** The faults in the arguments an entry is given: one it takes left out, or one it doesn't take. */
function argProblems(def: JournalEntryDef, given: unknown, all: boolean): string[] {
  const takes = def.args ?? []
  const names = isRecord(given) ? Object.keys(given) : []
  const wrong = names.some((name) => !takes.includes(name)) || (all && takes.some((name) => !names.includes(name)))
  if (!wrong) return []
  return [`the journal entry "${def.id}" takes ${takes.length ? takes.join(', ') : 'no arguments'}${names.length ? `, not ${names.join(', ')}` : ''}`]
}

/** What the values given to an entry name. Text can have a colon in it, `10:30`, so only a kind the game has makes a reference. */
function argReferences(game: Game, given: unknown): Reference[] {
  if (!isRecord(given)) return []
  return Object.values(given).flatMap((one): Reference[] => {
    if (typeof one === 'number') return []
    if (typeof one !== 'string') return [{ amount: one as Amount }]
    return game.kinds?.some((kind) => one.startsWith(`${kind.id}:`)) ? [{ entity: one }] : []
  })
}

/** What is asked, in words: `hired`, or `tagged news`. */
const named = (asked: JournalAsked): string => (typeof asked.journal === 'string' ? asked.journal : `tagged ${asked.journal.tag}`)

const entriesMerge = mergedById<JournalShape['game'], JournalShape['pack'], JournalEntryDef>(
  { base: (game) => game.journal, pack: (pack) => pack.journal },
  (game, list) => {
    if (list.length) game.journal = list
  },
  undefined,
  'journal',
)
const tagsMerge = mergedById<JournalShape['game'], JournalShape['pack'], JournalTagDef>(
  { base: (game) => game.journalTags, pack: (pack) => pack.journalTags },
  (game, list) => {
    if (list.length) game.journalTags = list
  },
  undefined,
  'journalTag',
)

/** The journal feature, which writes down what happened and when. */
export const journal = defineFeature<JournalShape>({
  name: 'journal',
  state: {
    journal: {
      start: () => ({ written: [], dropped: {} }),
      load: () => ({ written: [], dropped: {} }),
    },
  },
  conditions: {
    journal: {
      holds: (state, condition, game, cx) => {
        const count = writtenCount(state, condition, game, cx)
        return bounded(condition) ? inRange(count, condition) : count > 0
      },
      explain: (state, condition, game, cx) =>
        `journal ${named(condition)} was written ${writtenCount(state, condition, game, cx)} times; wants ${bounded(condition) ? wanted(condition) : 'one'}`,
      references: journalReferences,
    },
  },
  effects: {
    journal: {
      apply: (state, effect, game, cx) => {
        // An entry the game doesn't declare has no words. The content checker reports it.
        if (!journalEntryOf(game, effect.journal)) return state
        const record = state.journal
        const values = effect.with ? kept(state, game, effect.with, cx) : {}
        const names = cx.namesOfMade(state, game, values)
        const note: WrittenEntry = {
          // One more than were ever written, so no two are the same, and none changes as others are dropped.
          n: record.written.length + Object.values(record.dropped).reduce((sum, n) => sum + n, 0) + 1,
          entry: effect.journal,
          turn: state.turn,
          ...momentNow(state, game, cx),
          ...(Object.keys(values).length ? { with: values } : {}),
          ...(Object.keys(names).length ? { names } : {}),
        }
        return { ...state, journal: added(record, note, game) }
      },
      references: (effect) => [{ journal: effect.journal, with: effect.with, writes: true }],
    },
  },
  pack: together(entriesMerge, tagsMerge),
  content: {
    journal: { declares: byId('journal entry'), words: listWords('journal', 'journal', { title: true, text: true }) },
    journalTags: { declares: byId('journal tag'), words: listWords('journalTags', 'journalTag', { name: true }) },
  },
  lists: ['journal', 'journalTag'],
  check: (game, tools) => {
    const entries = game.journal ?? []
    const tags = game.journalTags ?? []
    tools.twice(
      'journal',
      'journal entries',
      entries.map((entry) => entry.id),
    )
    tools.twice(
      'journalTag',
      'journal tags',
      tags.map((tag) => tag.id),
    )
    for (const def of entries) {
      const source = { list: 'journal', id: def.id }
      const where = `journal ${def.id}`
      const missing = [...new Set([...namesIn(def.title), ...namesIn(def.text)])].filter((name) => !(def.args ?? []).includes(name))
      for (const name of missing) tools.problem(source, where, `$${name} is in its words but not in its args`)
      tools.check(source, where, [
        { words: def.title, field: 'title' },
        { words: def.text, field: 'text' },
        ...(def.tag === undefined ? [] : [{ journalTag: def.tag }]),
        ...(def.image === undefined ? [] : [{ picture: def.image }]),
      ])
    }
    for (const tag of tags) {
      const source = { list: 'journalTag', id: tag.id }
      const where = `journal tag ${tag.id}`
      tools.check(source, where, [{ words: tag.name, field: 'name' }])
      if (tag.keep !== undefined && !(Number.isInteger(tag.keep) && tag.keep >= 1)) tools.problem(source, where, 'keep must be a whole number, 1 or more')
    }
  },
  resolve: (game, tools) => {
    const entries = new Map((game.journal ?? []).map((entry) => [entry.id, entry]))
    const tags = new Set((game.journalTags ?? []).map((tag) => tag.id))
    const noTag = (id: unknown) => (tags.has(id as string) ? [] : [`unknown journal tag "${String(id)}"`])
    return {
      journalTag: (ref) => noTag(ref.journalTag),
      journal: (ref, where) => {
        const inArgs = tools.resolve(argReferences(game, ref.with), where)
        if (isRecord(ref.journal)) return [...noTag(ref.journal.tag), ...inArgs]
        const def = entries.get(ref.journal as string)
        return [...(def ? argProblems(def, ref.with, ref.writes === true) : [`unknown journal entry "${String(ref.journal)}"`]), ...inArgs]
      },
    }
  },
  view: (state, game, _shown, cx) => {
    const defs = new Map((game.journal ?? []).map((def) => [def.id, def]))
    return {
      journal: {
        entries: state.journal.written.flatMap((note) => shown(state, note, game, defs.get(note.entry), cx)).reverse(),
        tags: (game.journalTags ?? []).map(({ id, name }) => ({ id, name })),
      },
    }
  },
})
