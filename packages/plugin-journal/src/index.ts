/**
 * @ifloom/plugin-journal: what happened, and when. Content declares the lines
 * in `data.journal.entries`, and the `journal/write` effect writes one down
 * with the turn and its arguments. The same record serves a diary, a front
 * page, a history of the firm or the notes under a chart.
 *
 * The save keeps an entry's id, its arguments and when it was written, never
 * its words, so a translation or a corrected line reaches the entries already
 * written. A number is kept as it was that day.
 *
 * With the calendar, an entry is dated by it. The journal asks through the
 * `calendar/now` and `calendar/label` queries, and counts turns without them.
 */
import {
  amountOf,
  artSrc,
  entityName,
  fillArgs,
  inRange,
  stringOf,
  type Condition,
  type EffectRef,
  type Game,
  type GameState,
  type ValueRef,
  type WordArgs,
} from '@ifloom/engine'
import {
  arg,
  defineCalls,
  defineData,
  definePlugin,
  hasEntity,
  list,
  type ArgsIn,
  type ConditionsOf,
  type DefinedPlugin,
  type EffectsOf,
  type PluginContext,
  type PluginProblem,
  type Reference,
} from '@ifloom/engine/plugin'
import { SHAPES } from './shapes.ts'

/**
 * An entry the game declares in `data.journal.entries`, written down in play by the `journal/write` effect as often as
 * it happens.
 */
export type JournalEntryDef = {
  /** The entry's id, unique among the game's journal entries. */
  id: string
  /** The entry's heading, such as a headline. It can use the entry's arguments, as `text` can. */
  title?: string
  /** The entry's words. `$area` in them stands for the argument `area`, and tokens are filled when the entry is shown. */
  text: string
  /** The names of the arguments the words use, without the `$`. */
  args?: string[]
  /** The id of the entry's tag, from `data.journal.tags`. */
  tag?: string
  /** The entry's weight against the others of its turn, for a front page that leads with the heaviest. It's 1 if left out. */
  weight?: number
  /** The entry's picture, a path in the game's `art/` folder. */
  image?: string
}

/** A tag the game declares in `data.journal.tags`, which sorts entries, such as the news from the diary. */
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
  /** The entry's id in `data.journal.entries`. */
  entry: string
  /** The turn the entry was written in, from 0. */
  turn: number
  /** The calendar's day then, in a game with the calendar. */
  day?: number
  /** The calendar's period then, in a game with the calendar. */
  period?: string
  /** The entry's arguments, each an entity, some text or the number it was then. */
  with?: Record<string, string | number>
  /** The names of the entities made in play among the arguments, for when one is gone. */
  names?: Record<string, string>
}

/** The journal a save keeps for the player. It holds no words, which the plugin reads from content. */
export type JournalState = {
  /** The entries written, oldest first. */
  written: WrittenEntry[]
  /** The number of older entries the save no longer keeps, by entry id, so a count never goes down. */
  dropped: Record<string, number>
}

/** An entry as the player sees it, in `view.plugins.journal.entries`. */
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

/** The journal as the player sees it, in `view.plugins.journal`. */
export type JournalView = {
  /** The entries the save keeps, newest first. */
  entries: JournalEntry[]
  /** The game's tags, in the order declared, for tabs or headings. */
  tags: { id: string; name: string }[]
}

const ID = 'journal'
/** How many entries of one tag, or of none, a save keeps when content doesn't say. */
const KEPT = 200

/** The plugin's lists, as content writes them in `data.journal`, with the words a player reads in each. */
const DATA = defineData(ID, {
  entries: list<JournalEntryDef>({ noun: 'journal entry', words: { title: true, text: true } }),
  tags: list<JournalTagDef>({ noun: 'journal tag', words: { name: true } }),
})

/** What picks out entries that were written: the same for the condition and the value. */
const WRITTEN = {
  /** The entry. */
  entry: arg.entry(DATA.entries).optional(),
  /** Any entry with this tag. */
  tag: arg.entry(DATA.tags).optional(),
  /** Only those written with these arguments. */
  with: arg.args().optional(),
  /** Only those of the last so many turns, 1 for this turn. */
  within: arg.amount().optional(),
}

/** The plugin's calls, and what each takes. */
const CALLS = defineCalls(ID, {
  conditions: {
    /** The entry, or one with the tag, was written, or so many were. */
    wrote: { ...WRITTEN, ...arg.bounds },
  },
  effects: {
    /** Write an entry down now. */
    write: { entry: arg.entry(DATA.entries), with: arg.args().optional() },
  },
  values: {
    /** How many were written. */
    wrote: WRITTEN,
  },
})

/** The entries a `journal/wrote` asks about. */
type Asked = ArgsIn<typeof WRITTEN>

/**
 * What content writes for each of the plugin's calls (from `CALLS`) and its
 * view, so a call with a misspelled argument fails to compile.
 */
declare module '@ifloom/engine' {
  interface ConditionRegistry extends ConditionsOf<typeof CALLS> {}
  interface EffectRegistry extends EffectsOf<typeof CALLS> {}
  interface ViewRegistry {
    journal: JournalView
  }
}

/** Returns the game's journal entries, `data.journal.entries` from its content and packs, in declared order. */
export function journalEntriesOf(game: Game): JournalEntryDef[] {
  return DATA.entries.all(game)
}

/** Returns the game's journal tags, `data.journal.tags` from its content and packs, in declared order. */
export function journalTagsOf(game: Game): JournalTagDef[] {
  return DATA.tags.all(game)
}

/** The calendar's day and period now, or nothing without one. */
function dateNow({ query }: PluginContext<JournalState>): { day?: number; period?: string } {
  const now = query<{ day: number; period: string }>('calendar/now')
  return now ? { day: now.day, period: now.period } : {}
}

/** Is this argument an entity content doesn't declare, so its name goes when it does? */
const madeInPlay = (state: GameState, game: Game, value: string | number): value is string =>
  typeof value === 'string' && hasEntity(state, game, value) && !(game.entities ?? []).some((entity) => `${entity.of}:${entity.id}` === value)

/** Arguments as the save keeps them: an amount becomes the number it is now, and the rest stay. */
function kept(state: GameState, game: Game, args: WordArgs): Record<string, string | number> {
  return Object.fromEntries(Object.entries(args).map(([name, value]) => [name, typeof value === 'object' ? amountOf(state, game, value) : value]))
}

/** The journal with an entry added, and the oldest of its tag dropped past what the tag keeps. */
function added(record: JournalState, note: WrittenEntry, game: Game): JournalState {
  const tagOf = (entry: string) => DATA.entries.get(game, entry)?.tag
  const tag = tagOf(note.entry)
  const written = [...record.written, note]
  const keep = Math.max(1, Math.floor(DATA.tags.get(game, tag)?.keep ?? KEPT))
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

/** How many entries a `journal/wrote` asks about were written. Those no longer kept count unless it asks when or with what. */
function count(state: GameState, asked: Asked, record: JournalState, game: Game): number {
  const { entry, tag, within } = asked
  const wanted = (id: string) => (entry === undefined || id === entry) && (tag === undefined || DATA.entries.get(game, id)?.tag === tag)
  const args = asked.with && Object.entries(kept(state, game, asked.with))
  const after = within === undefined ? -Infinity : state.turn - amountOf(state, game, within)
  const found = record.written.filter(
    (one) => wanted(one.entry) && one.turn > after && (args ?? []).every(([name, value]) => one.with?.[name] === value),
  ).length
  if (args || within !== undefined) return found
  return Object.entries(record.dropped).reduce((sum, [id, n]) => (wanted(id) ? sum + n : sum), found)
}

/** An entry in words, or undefined when content no longer has it. */
function shown(state: GameState, note: WrittenEntry, key: string, context: PluginContext<JournalState>): JournalEntry | undefined {
  const { game } = context
  const def = DATA.entries.get(game, note.entry)
  if (!def) return undefined
  const args = note.with ?? {}
  const gone: Record<string, string> = {}
  for (const [name, value] of Object.entries(args)) {
    if (typeof value !== 'string' || hasEntity(state, game, value)) continue
    // One made in play left its name in the save; one content declares still has its there.
    if (note.names?.[name] !== undefined) gone[name] = note.names[name]
    else if ((game.entities ?? []).some((entity) => `${entity.of}:${entity.id}` === value)) gone[name] = entityName(state, game, value)
  }
  const say = (text: string) => fillArgs(state, game, text, args, gone)
  const { day, period, turn } = note
  return {
    key,
    id: def.id,
    title: def.title === undefined ? null : say(def.title),
    text: say(def.text),
    image: def.image === undefined ? null : artSrc(def.image),
    tag: def.tag ?? null,
    weight: def.weight ?? 1,
    turn,
    when: (day === undefined ? undefined : context.query<string>('calendar/label', { day, period })) ?? stringOf(game, 'turnLabel', { turn: turn + 1 }),
  }
}

/** The `$names` in some words, such as `area` in `Rain on $area`. A price, `$5`, isn't one. */
const namesIn = (text: unknown): string[] => (typeof text === 'string' ? [...text.matchAll(/\$([A-Za-z][A-Za-z0-9_]*)/g)].map((match) => match[1]!) : [])

/** The faults in the arguments a call gives an entry: one it takes left out, or one it doesn't take. */
function argProblems(game: Game, id: unknown, given: unknown, some: boolean): Reference[] {
  const def = DATA.entries.get(game, id)
  if (!def) return []
  const takes = def.args ?? []
  const names = given !== null && typeof given === 'object' ? Object.keys(given) : []
  const wrong = names.some((name) => !takes.includes(name)) || (!some && takes.some((name) => !names.includes(name)))
  if (!wrong) return []
  return [
    { problem: `the journal entry "${def.id}" takes ${takes.length ? takes.join(', ') : 'no arguments'}${names.length ? `, not ${names.join(', ')}` : ''}` },
  ]
}

/** The plugin. Add it to the game's `plugins`, and put entries in the content's `data.journal.entries`. */
function journalPlugin(): DefinedPlugin<JournalState, JournalView> {
  return definePlugin<JournalState, JournalView, typeof CALLS>({
    id: ID,
    version: 1,
    shapes: SHAPES,
    cooperates: ['calendar'],
    calls: CALLS,
    data: DATA,
    start: () => ({ written: [], dropped: {} }),
    conditions: {
      /** `{ 'journal/wrote': { tag: 'news', within: 4, gte: 2 } }`: two or more in the last four turns. */
      wrote: (state, args, { slice, game }) => inRange(state, game, count(state, args, slice, game), args),
    },
    values: {
      /** `{ value: 'journal/wrote', with: { tag: 'news' } }`: how many were written. */
      wrote: (state, args, { slice, game }) => count(state, args, slice, game),
    },
    effects: {
      /** `{ 'journal/write': { entry: 'delivery', with: { area: 'street:mill' } } }`: write it down now. */
      write: (state, { entry, with: args }, context) => {
        const { slice, set, game } = context
        if (!DATA.entries.get(game, entry)) return state
        const values = args ? kept(state, game, args) : {}
        const names = Object.fromEntries(
          Object.entries(values).flatMap(([name, value]) => (madeInPlay(state, game, value) ? [[name, entityName(state, game, value)]] : [])),
        )
        const note: WrittenEntry = {
          entry,
          turn: state.turn,
          ...dateNow(context),
          ...(Object.keys(values).length ? { with: values } : {}),
          ...(Object.keys(names).length ? { names } : {}),
        }
        return set(added(slice, note, game))
      },
    },
    // A plugin listed before the calendar writes at a turn's end before the clock has moved: date those with the turn they're in.
    onTurnDone: (state, context) => {
      const { slice, set } = context
      const now = dateNow(context)
      if (now.day === undefined || !slice.written.some((one) => one.turn === state.turn && (one.day !== now.day || one.period !== now.period))) return state
      return set({ ...slice, written: slice.written.map((one) => (one.turn === state.turn ? { ...one, ...now } : one)) })
    },
    view: (state, context): JournalView => {
      const { slice, game } = context
      // Counted from the first ever written, so an entry keeps its key when older ones are dropped.
      const before = Object.values(slice.dropped).reduce((sum, n) => sum + n, 0)
      return {
        entries: slice.written.flatMap((note, at) => shown(state, note, String(before + at), context) ?? []).reverse(),
        tags: journalTagsOf(game).map(({ id, name }) => ({ id, name })),
      }
    },
    references: {
      calls: (table, name, args, game) => {
        if (name === 'write') return argProblems(game, args.entry, args.with, false)
        const more: Reference[] = []
        if (args.entry === undefined && args.tag === undefined) more.push({ problem: `"journal/wrote" needs an "entry" or a "tag"` })
        return table === 'conditions' || table === 'values' ? [...more, ...argProblems(game, args.entry, args.with, true)] : []
      },
      content: (game) =>
        DATA.entries.content(game, (def) => [
          { words: def.title, field: 'title' },
          { words: def.text, field: 'text' },
          ...(def.tag !== undefined ? [DATA.tags.ref(def.tag)] : []),
          ...(def.image !== undefined ? [{ picture: def.image }] : []),
        ]),
    },
    check: (game) => {
      const problems: PluginProblem[] = []
      for (const def of journalEntriesOf(game)) {
        const missing = [...new Set([...namesIn(def.title), ...namesIn(def.text)])].filter((name) => !(def.args ?? []).includes(name))
        for (const name of missing) problems.push(DATA.entries.problem(def.id, `$${name} is in its words but not in its args`))
      }
      for (const tag of journalTagsOf(game)) {
        if (tag.keep !== undefined && !(Number.isInteger(tag.keep) && tag.keep >= 1))
          problems.push(DATA.tags.problem(tag.id, 'keep must be a whole number, 1 or more'))
      }
      return problems
    },
  })
}

/** An effect: write an entry down now. */
const write = (entry: string, args?: WordArgs): EffectRef => CALLS.effects.write({ entry, ...(args ? { with: args } : {}) })
/** A condition: an entry, or one with a tag, was written. */
const wrote = (asked: ArgsIn<typeof CALLS.conditions.wrote.args>): Condition => CALLS.conditions.wrote(asked)
/** An amount: how many of them were written. */
const written = (asked: Asked): ValueRef => CALLS.values.wrote(asked)

/**
 * Returns the journal plugin, for the game's `plugins`. Its helpers write its calls, such as
 * `journal.write('delivery', { area: 'street:mill' })`.
 *
 * Content declares the entries in `data.journal.entries` and their tags in `data.journal.tags`.
 */
export const journal = Object.assign(journalPlugin, {
  /** Returns the `journal/write` effect, which writes an entry down with its arguments. */
  write,
  /** Returns the `journal/wrote` condition, which holds when an entry, or one with a tag, was written, or so many were. */
  wrote,
  /** Returns the `journal/wrote` value, an amount that counts the entries written. */
  written,
})
