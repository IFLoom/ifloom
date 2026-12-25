import type { Game } from './game.ts'
import { apply } from './reduce.ts'
import { loadState, startingState, type StartOptions } from './intake.ts'
import { pluginView } from './plugin.ts'
import type { Profile } from './profile.ts'
import { featureContext } from './core.ts'
import { runnerHooks } from './features/registry.ts'
import { fail, ok, type Result } from './result.ts'
import { saveFile, type LoadedSave, type SaveExtra, type SaveListing, type SaveMeta, type Saves } from './save.ts'
import { stringOf } from './strings.ts'
import type { Command, KvValue, GameState } from './types.ts'
import { view, type View } from './view.ts'
import { inlineChoices } from './screen.ts'
import type { RenderedChoice } from './rendered.ts'
import { commandVersions, upgradeCommands } from './upgrade.ts'
import { commandOf, type CommandRef } from './custom.ts'
import { backlogAfter, backlogLimit, type BacklogEntry, type BacklogOptions } from './runner/backlog.ts'
import { NO_STEPS, history as historyOf, type HistoryOptions, type Step, type Steps } from './runner/history.ts'
import { profileKeeper, reportingProfile } from './runner/profile.ts'
import { saveKeeper, type AutosaveOptions } from './runner/saves.ts'
import { settingsKeeper } from './runner/settings.ts'

export type { AutosaveOptions } from './runner/saves.ts'
export type { BacklogEntry, BacklogOptions } from './runner/backlog.ts'
export type { HistoryOptions } from './runner/history.ts'

/**
 * Settings for `createRunner`. Undo, the backlog, saving, autosave and the profile are each off when left out.
 */
export type RunnerOptions = {
  /** The save store that `save`, `load` and autosave write to. Without it, `save` and `load` refuse and autosave does nothing. */
  saves?: Saves
  /** The undo and redo settings, `true` for 50 steps back or a {@link HistoryOptions}. Undo is off if left out. */
  history?: HistoryOptions | boolean
  /** The backlog settings, `true` for 200 entries or a {@link BacklogOptions}. The backlog is off if left out. */
  backlog?: BacklogOptions | boolean
  /** The autosave policy, which writes a slot of its own (`'auto'`) as the game goes on. It needs `saves`, and autosave is off if left out. */
  autosave?: AutosaveOptions
  /**
   * The setting that keeps the command log in each save, so a loaded game goes on with the log it was saved with. Off if
   * left out, and each load starts a new log.
   *
   * It makes a save bigger, by its first state and every command since, so it suits a test build.
   */
  keepLog?: boolean
  /** The clock that times play, in milliseconds. `Date.now` if left out, and tests pass their own. */
  now?: () => number
  /**
   * The function the runner tells each error a save driver, the profile or a save's migration throws. Without it, the
   * runner drops the error.
   *
   * It hears about an autosave, `save`, `load`, any call through `runner.saves` or `runner.profile`, the first listing of
   * the saves and a profile write. The writes queued after a failed one still run.
   */
  onSaveError?: (error: unknown) => void
  /**
   * The profile that keeps what outlives a save, such as settings, `finished` and plugins' namespaces. Without one, the
   * runner writes nothing there and refuses to change a `ui` setting.
   */
  profile?: Profile
}

/**
 * A record of play, the state it started from and every command since. The engine is deterministic, so `replay` gives
 * the same state from it every time.
 *
 * A log makes a bug report a developer can step through, or plays two versions of a game the same way to compare them.
 */
export type CommandLog = {
  /** The id of the game the log was played in, so it isn't played against another game. */
  game: string
  /** The state the log's first command was applied to. */
  start: GameState
  /** The log's commands, oldest first. The runner leaves out a command that was refused. */
  commands: Command[]
  /**
   * The engine's `SCHEMA` the log's commands were written in. A log without one is read as the oldest schema.
   */
  schema?: number
  /** The `commandVersion` of each plugin the log's commands were written in, by plugin id. */
  plugins?: Record<string, number>
}

/**
 * Returns the state a {@link CommandLog} ends in, played back against a game. A log that can't be read, such as one from
 * a newer engine, gives the reason.
 *
 * The log's start comes in through `loadState`. The engine's command steps and each plugin's `commandMigrations` carry
 * its commands forward from the versions the log records, so a log from an older engine, plugin or game still plays.
 * A command the game refuses is skipped. Pass `each` to hear about every command as it's played, refused or not.
 */
export function replay(game: Game, log: CommandLog, each?: (step: ReplayStep) => void): Result<GameState> {
  const commands = upgradeCommands(log.commands, game.plugins ?? [], { schema: log.schema, plugins: log.plugins })
  if (!commands.ok) return commands
  const start = loadState(log.start, game)
  if (!start.ok) return start
  let state = start.value
  for (const command of commands.value) {
    const before = state
    const applied = apply(before, game, command)
    state = applied.state
    each?.({ command, before, state, ...(applied.ok ? {} : { refused: applied.reason }) })
  }
  return ok(state)
}

/** One command of a log as `replay` plays it, passed to its `each`. */
export type ReplayStep = {
  /** The command, carried forward to this game's versions. */
  command: Command
  /** The state the command was applied to. */
  before: GameState
  /** The state after the command, the same as `before` when it was refused. */
  state: GameState
  /** The reason the game refused the command. Left out when it took. */
  refused?: string
}

/**
 * Everything a runner has in play. A step works out the whole of the next one first, and one assignment puts it in play,
 * so an error on the way leaves the last one as it was.
 */
type Play = {
  readonly state: GameState
  /** The state's view, undefined until it's asked for, which only the runner's first state can be. */
  view?: View
  readonly log: CommandLog
  readonly backlog: BacklogEntry[]
  readonly steps: Steps
  /** The choice or button that led to the screen on show. */
  readonly pressed: RenderedChoice | null
  /** Whether the state came from a command just run. */
  readonly fresh: boolean
  /** The time played before `since`, in milliseconds. */
  readonly playedBefore: number
  readonly since: number
}

/** The most snapshots told one after another, each from a command a listener sent on hearing the last, before it's taken for a loop. */
const MOST_IN_A_ROW = 1000

/** A save's log to go on from, its commands carried forward to this game's versions, or undefined when they can't be. */
function continued(game: Game, log: CommandLog | undefined): CommandLog | undefined {
  if (!log) return undefined
  const plugins = game.plugins ?? []
  const commands = upgradeCommands(log.commands, plugins, { schema: log.schema, plugins: log.plugins })
  return commands.ok ? { game: game.id, start: log.start, commands: commands.value, ...commandVersions(plugins) } : undefined
}

/**
 * The registry of helper reports, by helper id, that a helper augments to type its own. It is empty until a helper
 * augments it, as `startUnlocks` from `@ifloom/plugin-unlocks` does for `unlocks`.
 *
 * A helper types its report here as a plugin types its view in `ViewRegistry`.
 */
export interface HelperRegistry {}

/** The helpers' reports, by helper id. Each report a helper declares in {@link HelperRegistry} is typed, and the rest are `unknown`. */
export type HelpersIn = { readonly [K in keyof HelperRegistry]?: HelperRegistry[K] } & Readonly<Record<string, unknown>>

/**
 * One value with all a UI renders from the runner, including the view, the settings, the backlog and the saves. It's a
 * new object whenever a part changes, and the same object until then.
 *
 * `runner.snapshot()` returns it, and `runner.subscribe` passes each new one to its listeners. A UI that keeps it whole
 * (Vue's `shallowRef`, React's `useSyncExternalStore`, a Svelte store) renders again exactly when something changed.
 */
export type RunnerSnapshot = {
  /** The state in play, the same as `runner.state`. */
  readonly state: GameState
  /** The view of the state in play, the same as `runner.view()`. */
  readonly view: View
  /**
   * The value of each setting the game declares, by setting id. A stored value that no longer fits its setting reads as
   * the default.
   *
   * A `play` setting's value comes from the game in play. A `ui` setting's value comes from the profile, or is its
   * default without a profile or until the profile has been read (`settled`).
   */
  readonly settings: Readonly<Record<string, KvValue>>
  /** The backlog's entries, oldest first. It is empty unless the backlog is on. */
  readonly backlog: readonly BacklogEntry[]
  /** True when `undo` has a step to go back to. */
  readonly canUndo: boolean
  /** True when `redo` has a step to go forward to. */
  readonly canRedo: boolean
  /**
   * The saves in the runner's `saves`, newest first, then any that can't be read. It is empty without `saves`.
   *
   * The runner lists them once when it starts (`settled` waits for it). It keeps the list up to date as it saves and as
   * `runner.saves` writes and removes.
   */
  readonly saves: readonly SaveListing[]
  /** The reports of the helpers started beside the runner, by helper id, such as `unlocks`. A helper sets its report with `setHelper`. */
  readonly helpers: HelpersIn
  /**
   * The choice or action that led to the screen on show, as it was offered. A UI reads its `ui` hints to play the
   * transition it asks for.
   *
   * The runner sets it when a command it runs changes the screen (`view.scene.key`), from the choices, inline actions
   * and actions of the view the command was sent from, and keeps it while the screen stays. It is null after a tick, a
   * command no choice or action offered, an undo, a redo, a load or a new game.
   */
  readonly pressed: RenderedChoice | null
  /**
   * True when the state on show came from a command the runner just ran, and false after an undo, a redo, a load or a
   * new game.
   *
   * A UI animates what the player just did, such as the dice of `view.rolls`, only while it's true.
   */
  readonly fresh: boolean
}

/**
 * The object a UI drives a game through, returned by `createRunner` or by `browserRunner` from `@ifloom/browser`. A call
 * that can fail in a way a UI should expect answers with a `Result` and never throws.
 *
 * A refused command, an empty slot and a setting with no profile to keep it are such failures.
 */
export interface Runner {
  /** The game this runner plays. */
  readonly game: Game
  /** The state in play. */
  readonly state: GameState
  /**
   * Returns the view of the state in play. It returns the same object for the same state, so a UI, the audio player and
   * the backlog can all read it.
   *
   * Each plugin's view reads that plugin's profile namespace. When a namespace changes, the runner builds that plugin's
   * view again into a new view object and tells listeners, though the state is the same.
   */
  view(): View
  /**
   * Runs a command and returns the next state. A refused command leaves the state as it was and returns the reason.
   *
   * An error in the game's code or a plugin's, such as a plugin's `view`, is thrown, and leaves everything as it was too:
   * the state, the log and the undo steps. So it is with an undo, a redo, a restore and a new game.
   *
   * The runner logs a `tick` like any command, but undo steps over it, as it does over `dismiss`, it adds nothing to the backlog, and it autosaves
   * only when it changes the scene or the turn. A `newGame`, sent on its own or by a choice, starts a new game as
   * `newGame()` does, with the profile's play settings as last read, and one with `carry: true` as
   * `newGame({ carry })` does from the state it ended on. A `load` loads a checkpoint as `load` does, a moment after
   * `apply` returns, and is refused when the checkpoint has no save.
   */
  apply(ref: CommandRef): Result<GameState>
  /** Steps back one command. Returns false when there is nothing to undo. */
  undo(): boolean
  /** Steps forward one command after an undo. Returns false when there is nothing to redo. */
  redo(): boolean
  /** Returns the {@link CommandLog} of this game, its start state and every command since, for `replay`. A load starts a new one without `keepLog`. */
  log(): CommandLog
  /** Returns the time played, in milliseconds. It counts on from the time a loaded save recorded. */
  played(): number
  /**
   * The save store this runner writes to, for a menu that reads, exports or imports saves. It is undefined without
   * `saves`.
   *
   * Its writes and removals show in the snapshot's `saves`. Like the store, it never rejects. When the driver fails, each
   * call answers why and tells `onSaveError`.
   */
  readonly saves: Saves | undefined
  /** The features a menu should offer, `undo` true when history is on and `backlog` true when the backlog is on. */
  readonly offers: { undo: boolean; backlog: boolean }
  /**
   * Saves the state in play to a slot and returns the save's {@link SaveMeta}. It fails with the reason when there are no
   * `saves`, the game's `saveable` refuses saving now, or the driver fails.
   *
   * `view().saving` says beforehand whether a save would be refused.
   */
  save(slot: string, name?: string): Promise<Result<SaveMeta>>
  /**
   * Saves the state in play to a new numbered slot, for a "New save" button, and returns the save's {@link SaveMeta}
   * with the slot. It never replaces a save, and fails as `save` does.
   */
  saveNew(name?: string): Promise<Result<SaveMeta>>
  /**
   * Puts a save in play that did not come from a slot, such as one the player imported from a file
   * (`saves.importText`). It starts a fresh history, backlog and log, as `load` does.
   */
  restore(loaded: LoadedSave): void
  /**
   * Returns the game in play as the text of a save file, with its command log, for a bug report. `ifloom replay` plays
   * the file back, and `saves.importText` reads it as a save.
   *
   * It needs no `saves`, and the game's `saveable` doesn't refuse it.
   */
  exportPlay(): string
  /**
   * Loads a slot into play and returns the save. The runner starts a fresh history, backlog and log from it, and the
   * time played it recorded. With `keepLog`, the log goes on from the save's.
   *
   * It fails with the reason when there are no `saves`, the slot is empty, this game can't read or show the save, or the
   * driver fails. An error behind it is told to `onSaveError` too.
   */
  load(slot: string): Promise<Result<LoadedSave>>
  /**
   * Returns a promise that settles once every autosave, checkpoint and profile write so far is written.
   *
   * It also waits for a checkpoint being loaded, the first listing of the saves and the first read of the profile.
   */
  settled(): Promise<void>
  /**
   * The profile this runner writes settings and `finished` to, which a UI can use for namespaces of its own. It is
   * undefined without `profile`.
   *
   * It never rejects. A read the driver fails answers undefined, and a write it fails is dropped, each told to
   * `onSaveError`.
   */
  readonly profile: Profile | undefined
  /**
   * Changes a setting of either kind and returns the value set. A value its declaration refuses, or a `ui` setting
   * without a profile, fails with the reason.
   *
   * The runner sends a `play` setting as the `setting` command, so it changes the game in play, and the profile keeps it
   * for the next new game. It writes a `ui` setting to the profile only. Listeners are told either way.
   */
  setSetting(id: string, to: KvValue): Result<KvValue>
  /**
   * Starts a new game in place and returns its first state. The history, backlog, log and time played start fresh.
   *
   * Play settings not given are the player's, from the profile, or from the game in play without one. The seed is random
   * unless given. For New Game+, pass `carry: runner.state`.
   */
  newGame(start?: StartOptions): Promise<GameState>
  /**
   * Returns the {@link RunnerSnapshot}, one value with all a UI renders. The same object comes back until any part of it
   * changes.
   */
  snapshot(): RunnerSnapshot
  /**
   * Calls a listener with each new snapshot and returns a function that stops it.
   *
   * A new snapshot comes with a change of state, of a setting, of the profile a view reads, of the saves, or of a
   * helper's report. Every listener gets every snapshot, in order: a command one sends is told once the rest have heard
   * the change before it.
   *
   * An error a listener throws is reported as an uncaught one, and doesn't reach the caller or stop the others.
   */
  subscribe(listener: (snapshot: RunnerSnapshot) => void): () => void
  /**
   * Sets a helper's report under its id in the snapshot's `helpers`, and tells listeners when it changes. Undefined
   * removes the report.
   *
   * `startUnlocks` reports this way whether it is checking a code.
   */
  setHelper<K extends string>(id: K, value: (K extends keyof HelperRegistry ? HelperRegistry[K] : unknown) | undefined): void
}

/**
 * Returns a {@link Runner} that plays a game from a start state. Undo, the backlog, saving, autosave and the profile are
 * off unless {@link RunnerOptions} turns them on.
 *
 * The runner wraps `apply` with undo and redo, a backlog, a command log, saving, loading and autosave, and tells
 * listeners when the state changes.
 */
export function createRunner(game: Game, start: GameState, options: RunnerOptions = {}): Runner {
  const now = options.now ?? Date.now
  const cx = featureContext()
  const versions = commandVersions(game.plugins ?? [])
  const limit = backlogLimit(options.backlog)
  const history = historyOf(game, options.history)

  let play: Play = {
    state: start,
    log: { game: game.id, start, commands: [], ...versions },
    backlog: [],
    steps: NO_STEPS,
    pressed: null,
    fresh: false,
    playedBefore: 0,
    since: now(),
  }
  // The checkpoint being read back for a `load`, which `settled` waits for.
  let loading: Promise<unknown> = Promise.resolve()
  // What the helpers report, by id.
  let helpers: HelpersIn = {}
  const listeners = new Set<(snapshot: RunnerSnapshot) => void>()
  // The last snapshot built: the same object until a part of it changes.
  let built: RunnerSnapshot | null = null
  // Snapshots not told yet: one made while listeners are being told waits until each has heard the one before.
  const waiting: RunnerSnapshot[] = []
  let telling = false

  const notify = () => {
    if (!listeners.size) return
    waiting.push(snapshotNow())
    if (telling) return
    telling = true
    let told = 0
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      if (++told > MOST_IN_A_ROW) {
        waiting.length = 0
        uncaught(new Error(`A listener of the runner sent a command each time it heard of one, ${MOST_IN_A_ROW} times in a row.`))
        break
      }
      for (const listener of listeners) {
        try {
          listener(next)
        } catch (error) {
          uncaught(error)
        }
      }
    }
    telling = false
  }

  // The profile: a plugin's namespace read or written gives the cached view that plugin's view built again
  // (the scene is not drawn again), as a new object, and listeners are told.
  const kept = profileKeeper(game, {
    profile: options.profile,
    now,
    onError: options.onSaveError,
    onShown: (plugin) => {
      if (play.view) {
        const plugins = { ...play.view.plugins, [plugin.id]: pluginView(plugin, play.state, game, {}, kept.shown()[plugin.id]) }
        play = { ...play, view: { ...play.view, plugins } }
      }
      notify()
    },
  })
  const settings = settingsKeeper(game, kept, notify)
  const saving = saveKeeper(game, {
    saves: options.saves,
    autosave: options.autosave,
    onError: options.onSaveError,
    refuses: (of) => runnerHooks.map((hooks) => hooks.refusesSave?.(of, game, cx)).find((reason) => reason !== undefined),
    changedList: notify,
  })

  /** The view of a state: the one in play when it's the state in play. */
  function viewOf(of: GameState): View {
    if (of !== play.state) return view(of, game, { profile: kept.shown() })
    return (play.view ??= view(of, game, { profile: kept.shown() }))
  }

  /** The snapshot now: the last one built, while every part of it is the same. */
  function snapshotNow(): RunnerSnapshot {
    const { state, backlog, steps, pressed, fresh } = play
    const next: RunnerSnapshot = {
      state,
      view: viewOf(state),
      settings: settings.values(state),
      backlog,
      canUndo: steps.back.length > 0,
      canRedo: steps.forward.length > 0,
      saves: saving.listed(),
      helpers,
      pressed,
      fresh,
    }
    const last = built
    if (last && (Object.keys(next) as (keyof RunnerSnapshot)[]).every((key) => last[key] === next[key])) return last
    built = Object.freeze(next)
    return built
  }

  const played = () => play.playedBefore + (now() - play.since)
  /** What a save records besides the state: the time played, and the log when the runner keeps it. */
  const extra = (): SaveExtra => ({ played: played(), ...(options.keepLog ? { log: play.log } : {}) })

  const here = (): Step => ({ state: play.state, backlog: play.backlog, commands: play.log.commands })

  /**
   * Put a step in play. Everything that runs the game's code, or a plugin's, comes first and may throw: the caller's
   * work, the view and the checkpoints. Then the step is in play whole, and what's left only queues writes and tells
   * listeners. `before` is undefined for a new game's first state.
   */
  function putInPlay(next: Play, before: GameState | undefined, { ticking = false, checkpoints = false, record = () => {} } = {}): void {
    const shown = next.view ?? viewOf(next.state)
    const reached = checkpoints && saving.store ? runnerHooks.flatMap((hooks) => hooks.reached?.(before, next.state, game, cx) ?? []) : []
    const last = play.state
    play = { ...next, view: shown }
    record()
    saving.reached(reached, play.state, extra)
    saving.changed(last, play.state, ticking, extra)
    notify()
  }

  /** Go to a step of history: its state, backlog and log, with nothing pressed. */
  function goTo(to: { step: Step; steps: Steps } | undefined): boolean {
    if (!to) return false
    const { state, backlog, commands } = to.step
    putInPlay({ ...play, state, view: undefined, backlog, log: { ...play.log, commands }, steps: to.steps, pressed: null, fresh: false }, play.state)
    return true
  }

  /** A state to put in play from scratch: fresh history and backlog, a fresh log unless one is kept, and this much time already played. */
  const fromScratch = (state: GameState, playedBefore: number, kept?: CommandLog): Play => ({
    state,
    log: kept ?? { game: game.id, start: state, commands: [], ...versions },
    backlog: [],
    steps: NO_STEPS,
    pressed: null,
    fresh: false,
    playedBefore,
    since: now(),
  })

  /**
   * A new game in place: the player's play settings (the profile's as last
   * read, or the game in play's without one), a random seed unless given,
   * and fresh history, backlog and log.
   */
  function startOver(given: StartOptions): GameState {
    const playSettings = given.settings ?? (kept.profile ? settings.stored() : play.state.settings)
    const started = startingState(game, { seed: randomSeed(), ...given, settings: playSettings })
    putInPlay(fromScratch(started, 0), undefined, { checkpoints: true })
    return started
  }

  /** Put a loaded save in play: fresh history and backlog, its time played, and its log when the runner keeps them. */
  function restore(loaded: LoadedSave): void {
    putInPlay(fromScratch(loaded.state, loaded.meta.played, options.keepLog ? continued(game, loaded.log) : undefined), play.state)
  }

  /** Load a slot into play: the runner's `load`. */
  async function loadSlot(slot: string): Promise<Result<LoadedSave>> {
    const read = await saving.load(slot)
    if (!read.ok) return read
    if (!read.value) return fail(stringOf(game, 'emptySlot'))
    try {
      restore(read.value)
    } catch (error) {
      // A save this game can't show, from a fault in its code or a plugin's, is one it can't load: play goes on as it was.
      options.onSaveError?.(error)
      return fail(stringOf(game, 'notLoaded'), error)
    }
    return ok(read.value)
  }

  /** Run a command: the runner's `apply`. */
  function run(ref: CommandRef): Result<GameState> {
    const command = commandOf(ref)
    const before = play.state
    const ticking = command.type === 'tick'
    const result = apply(before, game, command)
    if (!result.ok) return fail(result.reason)
    // A `newGame`, sent or chosen: this runner starts it as `newGame()` does, with a fresh log, a New Game+ when it carries.
    if (result.newGame) return ok(startOver(result.carry ? { carry: result.carry } : {}))
    // A `load`, sent or chosen: refused at once with no save to go back to, else loaded once it's read.
    if (result.load !== undefined) {
      if (!saving.has(result.load)) return fail(stringOf(game, saving.store ? 'emptySlot' : 'noSaves'))
      loading = loadSlot(result.load)
      return ok(before)
    }
    const state = result.state
    // The view the command was sent from, and the one it leads to.
    const from = viewOf(before)
    const to = viewOf(state)
    putInPlay(
      {
        ...play,
        state,
        view: to,
        log: { ...play.log, commands: [...play.log.commands, command] },
        // What led to the new screen, kept while the screen stays the same.
        pressed: to.scene.key === from.scene.key ? play.pressed : pressedIn(from, command),
        fresh: true,
        backlog: limit && !ticking ? backlogAfter(play.backlog, { before, after: state, command, from, to }, limit) : play.backlog,
        steps: history.ran(play.steps, here(), state, command, from),
      },
      before,
      {
        ticking,
        checkpoints: true,
        // A tick is written to the profile only when it ends the minigame or runs a timer out, not ten times a second.
        record: !ticking || (before.minigame && !state.minigame) || ranOut(before, state) ? kept.recording(before, state, command) : undefined,
      },
    )
    return ok(state)
  }

  return {
    game,
    get state(): GameState {
      return play.state
    },
    view(): View {
      return viewOf(play.state)
    },
    apply: run,
    undo: () => goTo(history.undo(play.steps, here())),
    redo: () => goTo(history.redo(play.steps, here())),
    log(): CommandLog {
      return play.log
    },
    played,
    saves: saving.store,
    offers: { undo: history.on, backlog: limit > 0 },
    save: (slot: string, name?: string) => saving.save(slot, play.state, { name, ...extra() }),
    saveNew: (name?: string) => saving.saveNew(play.state, { name, ...extra() }),
    restore,
    exportPlay: () => JSON.stringify(saveFile(game, 'play', play.state, { played: played(), savedAt: now(), log: play.log })),
    load: loadSlot,
    async settled(): Promise<void> {
      await kept.settled()
      await loading
      await saving.settled()
    },
    profile: options.profile && reportingProfile(options.profile, options.onSaveError),
    setSetting(id: string, to: KvValue): Result<KvValue> {
      const change = settings.change(id, to)
      if (!('command' in change)) return change
      const applied = run(change.command)
      return applied.ok ? ok(to) : fail(applied.reason)
    },
    async newGame(given: StartOptions = {}): Promise<GameState> {
      await kept.settled()
      return startOver(given)
    },
    snapshot: snapshotNow,
    subscribe(listener: (snapshot: RunnerSnapshot) => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setHelper(id: string, value: unknown): void {
      if (value === undefined ? !(id in helpers) : helpers[id] === value) return
      const { [id]: _gone, ...rest } = helpers
      helpers = value === undefined ? rest : { ...rest, [id]: value }
      notify()
    },
  }
}

/** Whether a timer ran out (or started again) between two states. */
function ranOut(before: GameState, after: GameState): boolean {
  return Object.entries(before.timers).some(([id, timer]) => {
    const now = after.timers[id]
    return !now || now.left > timer.left
  })
}

/** The choice, inline action or button of a view that sends this command, if any does. */
function pressedIn(shown: View, command: Command): RenderedChoice | null {
  const offered = [
    ...shown.scene.choices,
    ...inlineChoices(shown.scene.beats),
    ...shown.actions,
    ...shown.entities.flatMap((kind) => kind.entries.flatMap((entry) => entry.actions)),
  ]
  if (command.type === 'choose') return offered.find((choice) => choice.command.type === 'choose' && choice.id === command.id) ?? null
  const sent = JSON.stringify(command)
  return offered.find((choice) => JSON.stringify(choice.command) === sent) ?? null
}

/** Report an error nothing here can answer, as an event listener's is: the page's or the process's own handler hears it. */
function uncaught(error: unknown): void {
  void Promise.reject(error)
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31)
}
