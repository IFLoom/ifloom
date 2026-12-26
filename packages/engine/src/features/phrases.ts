/**
 * Phrases: words for the middle of a sentence that change with the state.
 * Content declares them in `phrases`, each a list of rows tried in order,
 * the first whose `when` holds giving the words, and nested objects are
 * groups: `{ outfit: { verdict: [...] } }` is the phrase `outfit.verdict`.
 * Prose prints one as a bare token, `{{outfit.verdict}}`, which is looked up
 * as a phrase, then the game's own value, then a kv key.
 *
 * This module also holds the token grammar `fillTokens` reads, so the
 * checker and the filler read tokens the same way.
 */
import type { Game } from '../game.ts'
import type { Condition } from '../types.ts'
import type { Reference } from '../references.ts'
import { statOf } from './stats.ts'
import { defineFeature, type PackMerge, type ResolveTools } from './feature.ts'
import type { WordWalk } from '../words.ts'

/** A row of a phrase, its words shown while `when` holds. A row with no `when` always holds, and the view fills the tokens in its words. */
export type PhraseRow = {
  /** The row's condition. The row's words show while it holds, and always when it's left out. */
  when?: Condition
  /** The row's words, with tokens the view fills. */
  text: string
}

/**
 * A phrase that takes arguments, with their names in `args` and its rows. A token passes each argument as
 * `name=value`.
 *
 * In a row's `when`, a string that is exactly `$<arg>` becomes the value the token passed, as an entity reference
 * when it names one. In a row's `text`, `$<arg>` becomes that entity's name, or the value as passed.
 */
export type PhraseWithArgs = {
  /** The names of the arguments the phrase takes. */
  args: string[]
  /** The phrase's rows, tried in order. */
  rows: PhraseRow[]
}

/**
 * A phrase the game declares in `phrases`, words for the middle of a sentence that change with the state. It's a list
 * of rows tried in order, a plain string, or rows with their arguments.
 */
export type Phrase = string | PhraseRow[] | PhraseWithArgs

/**
 * The phrases the game declares in `phrases`, by name. Each entry is a phrase or a group of more phrases, nested as
 * deep as you like.
 *
 * `{ outfit: { verdict: [...] }, weather: 'grey' }` declares `outfit.verdict` and `weather`.
 */
export type Phrases = { [name: string]: Phrase | Phrases }

/** The phrases feature's content key, as types. */
export type PhrasesShape = {
  game: {
    /**
     * The game's phrases, by full dotted name (`outfit.verdict`), each as its rows or its rows with the arguments it
     * takes. None if left out.
     */
    phrases?: Record<string, PhraseRow[] | PhraseWithArgs>
  }
  pack: {
    /**
     * The pack's phrases, words that change with the state, printed in a line as `{{name}}`. Each is a plain string or
     * a list of `{ when?, text }` rows tried in order, and an object is a group.
     *
     * A later pack's phrase replaces an earlier one with the same full name, and a pack can add phrases to a group.
     */
    phrases?: Phrases
  }
  lists: 'phrase'
  references: {
    /**
     * Words that fill tokens but no other markup, such as a name or a notice, whose tokens the checker reads. `shownWhen`
     * is the condition they show under, if any.
     */
    tokens: { tokens: string; shownWhen?: Condition }
  }
}

/**
 * The pattern of a token in a line of prose, such as `{{name}}`, `{{plugin/name}}`, `{{kv:key …}}` or
 * `{{v:plugin/name …}}`. Arguments follow the name as `key=value`, and the words after a `|` show while it is unset.
 *
 * Its first group is the `kv` or `v` in front, the second the name, the third the arguments and the fourth the
 * fallback, as in `{{name|Your flatmate}}`.
 */
export const TOKEN = /\{\{(?:(kv|v):)?([A-Za-z0-9_][A-Za-z0-9_.:/-]*)((?:\s+[A-Za-z_][A-Za-z0-9_]*=[^\s}|]+)*)\s*(?:\|([^}]*))?\}\}/g

/** Returns a value token's arguments (`channel=texts count=2`) as an object. Numbers and `true` or `false` are read as such. */
export function tokenArgs(text: string | undefined): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {}
  for (const pair of (text ?? '').trim().split(/\s+/).filter(Boolean)) {
    const at = pair.indexOf('=')
    const raw = pair.slice(at + 1)
    out[pair.slice(0, at)] = raw === 'true' ? true : raw === 'false' ? false : raw.trim() !== '' && Number.isFinite(Number(raw)) ? Number(raw) : raw
  }
  return out
}

/** The pattern of the game's own name in a bare token, a phrase, a value or a kv key. Groups are joined by `.`, with no `/`. */
export const BARE_NAME = /^[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*$/
/** The pattern of a plugin's value in a bare token, the plugin's id, a `/` and the value's name. */
export const PLUGIN_NAME = /^[A-Za-z0-9-]+\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/
/** The pattern of a key in a `{{kv:…}}` token. */
export const KV_NAME = /^[A-Za-z_][A-Za-z0-9_.:-]*$/
/** The pattern of a value in an older `{{v:…}}` token, the plugin's id (or `game`), a `/` and the name. */
export const V_NAME = /^(?:[A-Za-z0-9-]+\/)?[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Returns true for a phrase with arguments, `{ args, rows }`, and false for a group. A `rows` list tells them apart. */
export const isPhraseWithArgs = (value: unknown): value is PhraseWithArgs => isRecord(value) && Array.isArray(value.rows)

const asRows = (rows: readonly unknown[]): PhraseRow[] => rows.map((row) => (typeof row === 'string' ? { text: row } : row)) as PhraseRow[]

/** Returns phrases flattened to full dotted names. A plain string becomes one row, and a phrase with arguments keeps them. */
export function flatPhrases(tree: Phrases | undefined, prefix = ''): [string, PhraseRow[] | PhraseWithArgs][] {
  const out: [string, PhraseRow[] | PhraseWithArgs][] = []
  for (const [key, value] of Object.entries(tree ?? {})) {
    const name = `${prefix}${key}`
    if (typeof value === 'string') out.push([name, [{ text: value }]])
    else if (Array.isArray(value)) out.push([name, asRows(value)])
    else if (isPhraseWithArgs(value)) out.push([name, { ...value, rows: asRows(value.rows) }])
    else if (isRecord(value)) out.push(...flatPhrases(value as Phrases, `${name}.`))
  }
  return out
}

/** The game's phrase by its full name, as written in `game.phrases`, or undefined when it has none. */
function phraseOf(game: Game | undefined, name: string): PhraseRow[] | PhraseWithArgs | undefined {
  const phrases = game?.phrases
  return phrases && Object.hasOwn(phrases, name) ? phrases[name] : undefined
}

/** Returns the rows of the game's phrase with this full name. Undefined when the game has no such phrase. */
export function phraseRows(game: Game | undefined, name: string): readonly PhraseRow[] | undefined {
  const phrase = phraseOf(game, name)
  return phrase === undefined ? undefined : isPhraseWithArgs(phrase) ? phrase.rows : phrase
}

/** Returns the names of the arguments the game's phrase with this full name takes. Empty for a phrase without `args`. */
export function phraseArgs(game: Game | undefined, name: string): readonly string[] {
  const phrase = phraseOf(game, name)
  return isPhraseWithArgs(phrase) && Array.isArray(phrase.args) ? phrase.args : []
}

/** The pattern of `$` and a name that could be an argument's, a letter then letters, digits or `_`. A price such as `$5` doesn't match. */
export const ARG_USE = /\$([A-Za-z][A-Za-z0-9_]*)/g

/** Returns a pattern that finds the declared arguments in a row's words, such as `$who` not followed by more of a name. Undefined when there are none. */
export function argPattern(args: readonly string[]): RegExp | undefined {
  const names = args.filter((arg) => /^[A-Za-z][A-Za-z0-9_]*$/.test(arg))
  return names.length ? new RegExp(`\\$(${names.join('|')})(?![A-Za-z0-9_])`, 'g') : undefined
}

/**
 * Returns a value with each string that is exactly `$<arg>` replaced by `to(arg)`, the argument's value. Other
 * strings, `'$'` included, stay as written.
 */
export function bindArgs<T>(value: T, args: readonly string[], to: (arg: string) => unknown): T {
  if (!args.length) return value
  const names = new Set(args)
  const walk = (node: unknown): unknown => {
    if (typeof node === 'string') return node.startsWith('$') && names.has(node.slice(1)) ? to(node.slice(1)) : node
    if (Array.isArray(node)) return node.map(walk)
    if (!isRecord(node)) return node
    return Object.fromEntries(Object.entries(node).map(([key, inner]) => [key, walk(inner)]))
  }
  return walk(value) as T
}

/** Does the game have a value of its own, in `rules.values`, by this name? */
function hasGameValue(game: Game, name: string): boolean {
  const values = game.rules?.values
  return Boolean(values && Object.hasOwn(values, name))
}

/** The kv keys the game's content ever starts or sets, by game: what a bare token can be known to read. */
const knownKeys = new WeakMap<Game, Set<string>>()

/**
 * Every kv key of the player's that content starts (`kv`, `resets`), an input
 * writes, or an effect sets (`{ kv }` with no `of`, and a roll's key), as far
 * as a walk of the content can see. Keys set only by code aren't seen.
 */
function keysOf(game: Game): Set<string> {
  const known = knownKeys.get(game)
  if (known) return known
  const keys = new Set<string>([...Object.keys(game.kv ?? {}), ...Object.keys(game.resets ?? {})])
  for (const input of game.inputs ?? []) if (typeof input.key === 'string') keys.add(input.key)
  const seen = new WeakSet<object>()
  const walk = (value: unknown): void => {
    if (typeof value !== 'object' || value === null || seen.has(value)) return
    seen.add(value)
    if (Array.isArray(value)) {
      for (const inner of value) walk(inner)
      return
    }
    const record = value as Record<string, unknown>
    const whose = record.of
    if (typeof record.kv === 'string' && ('to' in record || 'by' in record || 'random' in record) && (whose === undefined || whose === 'player'))
      keys.add(record.kv)
    if (typeof record.roll === 'string' && 'dice' in record) keys.add(record.roll)
    // A minigame's final state copies its keys to the player's.
    if (isRecord(record.copy)) for (const key of Object.values(record.copy)) if (typeof key === 'string') keys.add(key)
    for (const inner of Object.values(record)) walk(inner)
  }
  for (const [key, value] of Object.entries(game)) if (key !== 'plugins' && key !== 'rules' && key !== 'prose') walk(value)
  knownKeys.set(game, keys)
  return keys
}

/** Does a condition a line shows under read this key of the player's, as a `kv` or `roll` condition, so the line shows only once it is set? */
function guards(condition: unknown, key: string): boolean {
  if (typeof condition !== 'object' || condition === null) return false
  if (Array.isArray(condition)) return condition.some((inner) => guards(inner, key))
  const record = condition as Record<string, unknown>
  if ('not' in record) return false
  if ((record.kv === key && (record.of === undefined || record.of === 'player')) || record.roll === key) return true
  return guards(record.all, key)
}

/** Can a phrase print nothing: has it no row without a `when`? */
const canBeEmpty = (rows: readonly PhraseRow[]) => !rows.some((row) => row.when === undefined)

/**
 * What is wrong with the tokens in one line of prose, and a warning for a bare token with no fallback that may print nothing: a phrase
 * with no otherwise row, or a kv key the game doesn't start.
 */
function tokenProblems(game: Game, text: string, where: string, tools: ResolveTools, shownWhen?: Condition): string[] {
  if (!text.includes('{{')) return []
  const out: string[] = []
  for (const match of text.matchAll(TOKEN)) {
    const [written, prefix, name, args, fallback] = match
    const asked = prefix === undefined ? valueAsked(game, name, args) : undefined
    if (asked) out.push(...tools.resolve([asked], where))
    if (prefix === undefined && fallback === undefined && BARE_NAME.test(name)) {
      const rows = phraseRows(game, name)
      // A name with groups that nothing sets is a problem below, not a warning.
      const unknown = !rows && !hasGameValue(game, name) && name.includes('.') && !keysOf(game).has(name)
      if (!unknown && !guards(shownWhen, name) && (rows ? canBeEmpty(rows) : !hasGameValue(game, name) && !Object.hasOwn(game.kv ?? {}, name)))
        tools.warn(
          where,
          statOf(game, name)
            ? `${written} names a stat, which a token doesn't print: it reads the kv key ${name}. Print the stat with a value in the game's rules`
            : `${written} may be unset, and then prints nothing; give it words to show until then, as {{${name}|…}}`,
        )
    }
    if (prefix === 'kv') continue
    if (prefix === 'v') {
      if (!V_NAME.test(name) || !name.includes('/')) continue
      const short = name.startsWith('game/') ? name.slice('game/'.length) : name
      if (BARE_NAME.test(short) || PLUGIN_NAME.test(short))
        out.push(`${written} is written ${written.replace(`v:${name}`, short)} now: a bare name is the game's own, and a plugin's has its id and a "/"`)
      continue
    }
    // Only a name with groups: a plain one can be a key a start command or the game's code sets, which no walk sees.
    if (asked || !BARE_NAME.test(name) || !name.includes('.') || keysOf(game).has(name)) continue
    out.push(`${written} names no phrase, no value in rules.values and no kv key the content starts or sets; is the phrase's name right?`)
  }
  return [...new Set(out)]
}

const GAME = 'game'

/** Returns the phrase a value's full name asks for, `game/<phrase>`, or undefined when it names none. */
export function phraseNamed(game: Game, full: string): string | undefined {
  const name = full.startsWith(`${GAME}/`) ? full.slice(GAME.length + 1) : ''
  return BARE_NAME.test(name) && phraseRows(game, name) !== undefined ? name : undefined
}

/** Returns the problems with the arguments a phrase is given, by name: one it takes left out, or one it doesn't take. */
export function phraseArgProblems(game: Game, name: string, given: readonly string[]): string[] {
  const takes = phraseArgs(game, name)
  const unknown = given.filter((arg) => !takes.includes(arg))
  const missing = takes.filter((arg) => !given.includes(arg))
  if (!unknown.length && !missing.length) return []
  const wants = takes.length ? `${name} takes ${takes.join(', ')}` : `${name} takes no arguments`
  return [unknown.length ? `${wants}, not ${unknown.join(', ')}` : wants]
}

/** The value a token asks for, as a reference: a phrase or a value of the game's by its bare name, or a plugin's. Undefined for a kv key's token. */
function valueAsked(game: Game, name: string, args: string | undefined): Reference | undefined {
  const full = name.includes('/')
    ? PLUGIN_NAME.test(name)
      ? name
      : undefined
    : phraseRows(game, name) || hasGameValue(game, name)
      ? `${GAME}/${name}`
      : undefined
  if (full === undefined) return undefined
  // A phrase's own argument, `who=$who` in one of its rows, stands for whatever a token passes.
  const given = Object.entries(tokenArgs(args)).map(([key, value]) => [key, typeof value === 'string' && value.startsWith('$') ? '$' : value])
  return { value: full, with: Object.fromEntries(given), prose: true }
}

/** The `$names` a row uses, in its words and as a whole string in its `when`, that look like arguments. */
function argsUsed(row: PhraseRow): string[] {
  const used = new Set<string>()
  if (typeof row.text === 'string') for (const match of row.text.matchAll(ARG_USE)) used.add(match[1])
  const walk = (node: unknown): void => {
    if (typeof node === 'string') {
      if (/^\$[A-Za-z][A-Za-z0-9_]*$/.test(node)) used.add(node.slice(1))
    } else if (Array.isArray(node)) node.forEach(walk)
    else if (isRecord(node)) Object.values(node).forEach(walk)
  }
  walk(row.when)
  return [...used]
}

/** Phrases merged by full name: a later pack's replaces an earlier one's, and new names, a group's included, are added. */
function merge(): PackMerge<PhrasesShape['game'], PhrasesShape['pack']> {
  const merged = new Map<string, { value: PhraseRow[] | PhraseWithArgs; from: string }>()
  return {
    base: () => {},
    add: (pack, from) => {
      for (const [name, phrase] of flatPhrases(pack.phrases)) merged.set(name, { value: phrase, from })
    },
    finish: (game) => {
      if (merged.size) game.phrases = Object.fromEntries([...merged].map(([name, entry]) => [name, entry.value]))
    },
    from: (list, name) => (list === 'phrase' && name !== undefined ? merged.get(name)?.from : undefined),
  }
}

/** Each phrase's words: each row's, by the phrase's full name and the row's place, `phrase.<name>.<n>`. */
function phraseWords(game: Game, walk: WordWalk) {
  for (const [name, phrase] of Object.entries(game.phrases ?? {})) {
    // A phrase with arguments keeps its rows in `rows`; its key in the table is the same.
    const withArgs = isPhraseWithArgs(phrase)
    const rows: unknown = withArgs ? phrase.rows : phrase
    if (!Array.isArray(rows)) continue
    walk.source = { list: 'phrase', id: name }
    const at = withArgs ? ['phrases', name, 'rows'] : ['phrases', name]
    rows.forEach((row, index) =>
      walk.field(
        `phrase.${name}.${index}`,
        typeof row === 'object' && row !== null ? (row as { text?: unknown }).text : undefined,
        [...at, index, 'text'],
        `phrase ${name}`,
      ),
    )
  }
}

/** The condition one of a button's `labels` shows under: the button's own and the label's. */
export const bothOf = (button: Condition | undefined, label: Condition | undefined): Condition | undefined =>
  button && label ? { all: [button, label] } : (button ?? label)

/** The phrases feature, which merges phrases and checks the tokens in prose. */
export const phrases = defineFeature<PhrasesShape>({
  name: 'phrases',
  pack: { merge },
  content: { phrases: { declares: (phrases) => flatPhrases(phrases).map(([name]) => `phrase "${name}"`), words: phraseWords } },
  lists: ['phrase'],
  check: (game, tools) => {
    const all = Object.entries(game.phrases ?? {})
    const names = new Set(all.map(([name]) => name))
    for (const [name, phrase] of all) {
      const source = { list: 'phrase', id: name }
      const where = `phrase ${name}`
      const rows = isPhraseWithArgs(phrase) ? phrase.rows : phrase
      const args: unknown = isPhraseWithArgs(phrase) ? phrase.args : []
      if (!Array.isArray(args) || args.some((arg) => typeof arg !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*$/.test(arg)))
        tools.problem(source, where, 'args must be a list of names, each a letter then letters, digits or _')
      else {
        if (isPhraseWithArgs(phrase) && !args.length) tools.problem(source, where, 'args is empty; leave args out of a phrase that takes none')
        for (const arg of new Set(args.filter((arg, at) => args.indexOf(arg) !== at))) tools.problem(source, where, `args names ${arg} twice`)
      }
      const declared = Array.isArray(args) ? args.filter((arg): arg is string => typeof arg === 'string') : []
      if (hasGameValue(game, name)) tools.problem(source, where, `rules.values has a value "${name}" too; {{${name}}} prints the phrase, so rename one`)
      const group = name.split('.').some((_, at, parts) => at > 0 && names.has(parts.slice(0, at).join('.')))
      if (group) tools.problem(source, where, `"${name}" is in a group that is also a phrase; a name is either a phrase or a group`)
      if (!Array.isArray(rows) || !rows.length) {
        tools.problem(source, where, 'a phrase needs at least one row')
        continue
      }
      const otherwise = rows.findIndex((row) => row.when === undefined)
      if (otherwise >= 0 && otherwise < rows.length - 1) tools.problem(source, where, `row ${otherwise + 1} has no when, so the rows after it are never shown`)
      rows.forEach((row, index) => {
        if (typeof row?.text !== 'string') tools.problem(source, where, `row ${index + 1} needs its text`)
        else {
          for (const arg of argsUsed(row).filter((used) => !declared.includes(used)))
            tools.problem(
              source,
              where,
              declared.length
                ? `row ${index + 1} uses $${arg}, which isn't one of its args (${declared.join(', ')})`
                : `row ${index + 1} uses $${arg}, but the phrase takes no args`,
            )
          // An argument stands for whatever a token passes, so it is checked as `'$'`, an entity named by the caller.
          const when = bindArgs(row.when, declared, () => '$')
          tools.check(source, `${where} row ${index + 1}`, [{ when }, { markup: row.text }])
        }
      })
    }
  },
  resolve: (game, tools) => ({ tokens: (ref, where) => tokenProblems(game, ref.tokens, where, tools, ref.shownWhen) }),
  markup: (game, text, where, tools, shownWhen) => tokenProblems(game, text, where, tools, shownWhen),
})
