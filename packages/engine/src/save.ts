import { stringOf, type StringKey } from './strings.ts'
import type { SaveDriver } from './drivers.ts'
import type { Game } from './game.ts'
import { pluginOf, pluginLabel, pluginSaveName } from './plugin.ts'
import type { GameState } from './types.ts'
import { damageIn } from './damage.ts'
import { loadState } from './intake.ts'
import { misfitOf, type Shape } from './fits.ts'
import { SHAPES } from './shapes.ts'
import { fail, ok, type Result } from './result.ts'
import type { CommandLog } from './runner.ts'

/** The facts a save records about itself, for a load page. `list()` and `write` return it. */
export type SaveMeta = {
  /** The id of the game the save belongs to. Reading or importing another game's save is refused. */
  game: string
  /** The save's slot, such as `'1'`, `'auto'` or a name of the game's own. */
  slot: string
  /** The save's name, the player's, else the plugins' `when` words, else the turn. */
  name: string
  /** The time the save was written, in epoch milliseconds. */
  savedAt: number
  /** The time played when the save was written, in milliseconds, as the runner counted it. */
  played: number
  /** The number of turns that had passed when the save was written. */
  turn: number
  /** The time and place in the game in the plugins' words, such as "Day 3 · Wednesday morning · The café", or null when no plugin gives one. */
  when: string | null
  /**
   * The player's name for the save's game, such as the name the player typed, or null. It comes from the first
   * `saveName` that answers, the game's `rules.saveName` first, then each plugin's.
   */
  playerName: string | null
  /** The ids of the packs the game was loaded with. A mod among them that is missing on load is reported in `missingPacks`. */
  packs: string[]
  /** The version of each plugin the game was built with, by plugin id. */
  plugins: Record<string, number>
  /** The game's own version (`game.version`) the save was made with. 1 for a game that declares none. */
  gameVersion: number
}

/**
 * A save in a slot that can't be read, as `list()` gives it. The listing keeps it so the player can delete it.
 */
export type BrokenSave = {
  /** The broken save's slot. */
  slot: string
  /** The reason the save can't be read, in the words `read` would give. */
  broken: string
  /** The error behind the reason, when a migration of the game's or a plugin's threw one. */
  cause?: unknown
}

/** One entry of a game's saves from `list()`, a {@link SaveMeta} or a {@link BrokenSave}. Tell them apart with `'broken' in entry`. */
export type SaveListing = SaveMeta | BrokenSave

/**
 * A save as a driver stores it, the state with its {@link SaveMeta}. `ifloom` is this envelope's format, 1, apart from
 * the state's own `version` (`SAVE_VERSION`), which `loadState` carries forward.
 */
export type SaveFile = {
  /** The envelope's format, 1. */
  ifloom: 1
  /** The save's {@link SaveMeta}. */
  meta: SaveMeta
  /** The saved state, in the shape of the version that wrote it. */
  state: GameState
  /** The commands that led to the state, when the runner that wrote the save keeps its log. */
  log?: CommandLog
}

/** A save read back, with its state carried forward to this game through `loadState`. */
export type LoadedSave = {
  /** The save's {@link SaveMeta}. */
  meta: SaveMeta
  /** The save's state, carried forward to this game's version through `loadState`. */
  state: GameState
  /** The ids of the mods the save was made with that the game wasn't loaded with, such as a mod since turned off. */
  missingPacks: string[]
  /** The ids of the plugins the save was made with that this game does not have. The save keeps their state, unused. */
  missingPlugins: string[]
  /** The save's command log as it was written, when it has one. A runner with `keepLog` goes on from it. */
  log?: CommandLog
}

/** Settings for `Saves.write` besides the state. */
export type SaveExtra = {
  /** The player's name for the save. The plugins' `when` words, else the turn, if left out. */
  name?: string
  /** The time played, in milliseconds. 0 if left out. */
  played?: number
  /** The time the save was written, in epoch milliseconds. Now if left out. */
  savedAt?: number
  /** The command log to keep in the save. None if left out. */
  log?: CommandLog
}

/**
 * One game's save store, returned by `saves`. No call rejects, and a driver's failure answers with a reason a player can
 * read and the driver's error as its `cause`.
 */
export interface Saves {
  /** The driver that keeps the saves. */
  readonly driver: SaveDriver
  /**
   * Writes a state to a slot and returns the save's {@link SaveMeta}. It fails with the `notSaved` string if the driver fails.
   *
   * It also refuses a state that couldn't be loaded again, such as one with a stat that isn't a number.
   */
  write(slot: string, state: GameState, extra?: SaveExtra): Promise<Result<SaveMeta>>
  /**
   * Writes a state to a new slot and returns the save's {@link SaveMeta}, with the slot it chose. It fails as `write` does.
   *
   * The slot is one more than the highest numbered slot the driver holds as it writes, `'1'` with none. It never
   * replaces a save, not even one that can't be read or one another tab wrote a moment ago.
   */
  writeNew(state: GameState, extra?: SaveExtra): Promise<Result<SaveMeta>>
  /**
   * Returns the save in a slot, carried forward and checked against this game, or null when the slot is empty.
   *
   * A failure gives the reason the save can't be read, or the `notLoaded` string if the driver fails.
   */
  read(slot: string): Promise<Result<LoadedSave | null>>
  /**
   * Returns the game's saves, newest first, then any that can't be read as {@link BrokenSave}s, by slot. It fails with
   * the `notListed` string if the driver fails.
   *
   * Tell the two apart with `'broken' in entry`. A broken save can still be removed.
   */
  list(): Promise<Result<SaveListing[]>>
  /** Deletes the save in a slot, and does nothing if the slot is empty. It fails with the `notRemoved` string if the driver fails. */
  remove(slot: string): Promise<Result<void>>
  /** Returns a slot's save as text a player can keep as a file, or null if the slot is empty. It fails with the `notExported` string if the driver fails. */
  exportSlot(slot: string): Promise<Result<string | null>>
  /** Returns the save in text from a file the player chose, checked against this game. A text that isn't this game's save fails with the reason. */
  importText(text: string): Result<LoadedSave>
}

function isSaveFile(data: unknown): data is { ifloom: 1; meta: SaveMeta; state: unknown; log?: unknown } {
  const file = data as { ifloom?: unknown; meta?: { game?: unknown } } | null
  return Boolean(file?.ifloom === 1 && typeof file.meta?.game === 'string')
}

/** Whether a save file's `log` can be played: a start state and a list of commands. */
function isLog(data: unknown): data is CommandLog {
  const log = data as Partial<CommandLog> | null | undefined
  return Boolean(
    log && typeof log === 'object' && log.start && Array.isArray(log.commands) && log.commands.every((command) => typeof command?.type === 'string'),
  )
}

/** Returns a state as the save file a store writes, with what the save records about itself. Internal. */
export function saveFile(game: Game, slot: string, state: GameState, extra: SaveExtra): SaveFile {
  const when = pluginLabel(game, state)
  const meta: SaveMeta = {
    game: game.id,
    slot,
    // When and where, in the plugins' words; the turn if none says.
    name: extra.name ?? when ?? stringOf(game, 'turnLabel', { turn: state.turn + 1 }),
    savedAt: extra.savedAt ?? Date.now(),
    played: extra.played ?? 0,
    turn: state.turn,
    when,
    playerName: pluginSaveName(game, state),
    packs: game.packs ?? [],
    plugins: Object.fromEntries((game.plugins ?? []).map((plugin) => [plugin.id, plugin.version])),
    gameVersion: state.gameVersion ?? game.version ?? 1,
  }
  return { ifloom: 1, meta, state, ...(extra.log ? { log: extra.log } : {}) }
}

/**
 * Returns the {@link Saves} store of a game, kept by a driver. The game chooses its slots' names, such as `'auto'`,
 * `'quick'` or `'1'`.
 *
 * Each key starts with the game's id, because every game opened from disk shares one storage origin in Chromium, and
 * itch.io serves many games from shared domains. The format's version is inside the save (`loadState`), never in the
 * key, so a new version never orphans an old save.
 */
export function saves(game: Game, driver: SaveDriver): Saves {
  const prefix = `${game.id}.save.`
  const key = (slot: string) => `${prefix}${slot}`

  /**
   * What a save says about itself, with any detail that's missing or damaged worked out again from its state. They only
   * describe the save, so a good state is never refused over them.
   */
  function detailsOf(given: Record<string, unknown>, state: GameState): SaveMeta {
    if (misfitOf(SHAPES, given, 'meta', { type: 'SaveMeta' }) === undefined) return given as SaveMeta
    const { has = {} } = SHAPES.types.SaveMeta as { has?: Record<string, Shape> }
    const fitting = Object.entries(given).filter(([key, value]) => has[key] && misfitOf(SHAPES, value, key, has[key]) === undefined)
    return { ...saveFile(game, '', state, { savedAt: 0 }).meta, ...Object.fromEntries(fitting) }
  }

  /** Read a save file's text, from a slot or a player's own file: carried forward, checked against this game. */
  function read(text: string, slot?: string): Result<LoadedSave> {
    let data: unknown
    try {
      data = JSON.parse(text)
    } catch {
      return fail(stringOf(game, 'notASave'))
    }
    if (!isSaveFile(data)) return fail(stringOf(game, 'notASave'))
    if (data.meta.game !== game.id) return fail(stringOf(game, 'otherGame', { game: data.meta.game }))
    const loaded = loadState(data.state, game)
    if (!loaded.ok) return loaded
    const state = loaded.value
    // A save from before game versions says nothing of one: it was version 1.
    const recorded = (data.state as { gameVersion?: number }).gameVersion
    const meta = detailsOf({ ...data.meta, gameVersion: data.meta.gameVersion ?? recorded ?? 1, ...(slot === undefined ? {} : { slot }) }, state)
    // Only mods, which the player adds and can add back. An unlocked pack comes back with its code, and a save
    // from before content and packs were split also lists the game's own files, which the player can't fix.
    const missingPacks = meta.packs.filter((id) => id.startsWith('mod:') && !(game.packs ?? []).includes(id))
    const missingPlugins = Object.keys(meta.plugins).filter((id) => !pluginOf(game, id))
    return ok({ meta, state, missingPacks, missingPlugins, ...(isLog(data.log) ? { log: data.log } : {}) })
  }

  /** Why a state can't be written: one that wouldn't load again, from a fault in the game's code or a plugin's. */
  function unwritable(state: GameState): Result<never> | undefined {
    const damage = damageIn(state, game)
    return damage === undefined ? undefined : fail(stringOf(game, 'notSaved'), new Error(damage))
  }

  /** Run a step on the driver: its answer, or a failure in the game's words with the driver's error as its cause. */
  async function attempt<T>(reason: StringKey, step: () => Promise<Result<T>>): Promise<Result<T>> {
    try {
      return await step()
    } catch (error) {
      return fail(stringOf(game, reason), error)
    }
  }

  return {
    driver,
    write: (slot, state, extra = {}) =>
      attempt('notSaved', async () => {
        const refused = unwritable(state)
        if (refused) return refused
        const file = saveFile(game, slot, state, extra)
        await driver.set(key(slot), JSON.stringify(file))
        return ok(file.meta)
      }),
    writeNew: (state, extra = {}) =>
      attempt('notSaved', async () => {
        const refused = unwritable(state)
        if (refused) return refused
        // A longer number is a name of the game's own, too big to count on from.
        const numbers = (await driver.keys(prefix)).map((k) => k.slice(prefix.length)).filter((slot) => /^\d{1,15}$/.test(slot))
        // A slot another tab takes between the look and the write is passed over for the next.
        for (let number = Math.max(0, ...numbers.map(Number)) + 1; ; number += 1) {
          const file = saveFile(game, String(number), state, extra)
          if (await driver.add(key(file.meta.slot), JSON.stringify(file))) return ok(file.meta)
        }
      }),
    read: (slot) =>
      attempt('notLoaded', async () => {
        const text = await driver.get(key(slot))
        return text === null ? ok(null) : read(text, slot)
      }),
    list: () =>
      attempt('notListed', async () => {
        const out: SaveMeta[] = []
        const broken: BrokenSave[] = []
        for (const k of await driver.keys(prefix)) {
          const text = await driver.get(k)
          if (text === null) continue
          const slot = k.slice(prefix.length)
          const loaded = read(text, slot)
          if (!loaded.ok) broken.push({ slot, broken: loaded.reason, ...(loaded.cause === undefined ? {} : { cause: loaded.cause }) })
          else out.push(loaded.value.meta)
        }
        return ok([...out.sort((a, b) => b.savedAt - a.savedAt), ...broken.sort((a, b) => a.slot.localeCompare(b.slot))])
      }),
    remove: (slot) =>
      attempt('notRemoved', async () => {
        await driver.remove(key(slot))
        return ok(undefined)
      }),
    exportSlot: (slot) => attempt('notExported', async () => ok(await driver.get(key(slot)))),
    importText: (text) => read(text),
  }
}
