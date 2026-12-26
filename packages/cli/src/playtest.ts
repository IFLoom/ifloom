import {
  actionOf,
  amountOf,
  callOf,
  apply,
  buildEffects,
  commandOf,
  draw,
  holds,
  inlineChoices,
  pluginQuery,
  statValue,
  view,
  type Amount,
  type Command,
  type CommandRef,
  type Game,
  type GameState,
  type RenderedChoice,
  type View,
} from '@ifloom/engine'

/** A function that chooses the next command for `playtest` from the view, the state and the game. It returns null to stop the run. */
export type Policy = (screen: View, state: GameState, game: Game) => CommandRef | null

/** Settings for `playtest`. Each is optional. */
export type PlaytestOptions = {
  /** The number of turns the run plays before it stops. 7 if left out. */
  turns?: number
  /**
   * The most commands the run sends, whatever the turn, so a policy that goes round in circles still stops. 100 a turn
   * if left out, and never fewer than 2000.
   */
  steps?: number
  /** The amounts to record as each turn ends, by name. */
  metrics?: Readonly<Record<string, Amount>>
}

/**
 * One turn's numbers in a playtest, taken once it had ended, with everything its end did. They hold the player's stats and the number of entities of
 * each listed kind.
 */
export type TurnMetrics = {
  /** The turn's number, counting from 1. */
  turn: number
  /** The player's stats and, by kind id, the number of entities of each listed kind, once the turn had ended. */
  stats: Record<string, number>
  /** The run's `metrics` by name, once the turn had ended. */
  metrics: Record<string, number>
  /** The ids of the scenes the turn opened, in order. */
  scenes: string[]
  /** The number of the policy's commands the game refused during the turn. */
  refused: number
}

/** The result of a `playtest` run, with its transcript, each turn's numbers and the refusals. */
export type Playtest = {
  /** The run's transcript as plain text, with each screen and the command sent from it. */
  transcript: string
  /** Each turn's numbers, in order. */
  turns: TurnMetrics[]
  /** The policy's commands that the game refused, each with its turn and reason. Each one is a bug in the policy or the game. */
  refusals: { turn: number; command: Command; reason: string }[]
  /**
   * The turn, counting from 1, and the scene in which the game's `finished` condition first held. Null for a run that
   * never finished, and `scene` is null when none was open.
   */
  finished: { turn: number; scene: string | null } | null
  /** The state the run ended on. */
  state: GameState
}

/**
 * The body as the player reads it, one paragraph a beat: a spoken line under who says it, as `Ava: "…"`, and a picture
 * or a video as a note. The body's markup would leave a `say()` line's speaker out and an `@id:` line as written. A past
 * pick and a sound are left out, as the body leaves them.
 */
function beatsText(beats: View['scene']['beats']): string {
  return beats
    .flatMap((beat) => {
      switch (beat.type) {
        case 'text':
          return [beat.text]
        case 'say':
          return [beat.name ? `${beat.name}: "${beat.text}"` : `"${beat.text}"`]
        case 'image':
          return [`[picture: ${beat.alt || beat.src}]`]
        case 'video':
          return [`[video: ${beat.alt || beat.src}]`]
        default:
          return []
      }
    })
    .join('\n\n')
}

/**
 * Returns a view as plain text, as `ifloom playtest` writes it.
 *
 * The text has the turn, the time, the body, each choice and action with its price or reason, a running minigame and
 * the inputs.
 */
export function screenText(screen: View): string {
  const where = [`Turn ${screen.turn + 1}`, screen.when].filter(Boolean)
  const lines = [`== ${where.join(' · ')}`, `# ${screen.scene.title}`, beatsText(screen.scene.beats)]
  // What the command before moved, as a UI shows it after the scene.
  if (screen.changes.length) lines.push(`  ~ ${screen.changes.map((change) => (change.name ? `${change.text} ${change.name}` : change.text)).join(', ')}`)
  const buttonLine = (button: RenderedChoice) => {
    const price = [...(button.price?.stats ?? []).map((stat) => stat.text), ...(button.price?.notes ?? [])]
    return `  [${button.disabled ? ' ' : '>'}] ${button.label}${price.length ? ` (${price.join(', ')})` : ''}${button.disabled ? ` — ${button.disabled}` : ''}`
  }
  const buttons = [
    ...inlineChoices(screen.scene.beats),
    ...screen.scene.choices,
    ...screen.actions,
    // Say whose button it is: every person's reads "Talk".
    ...namedButtons([...peopleOn(screen), ...entitiesOn(screen)]),
  ]
  for (const button of buttons) lines.push(buttonLine(button))
  // An open panel, with the buttons the plugin that draws it offers there.
  if (screen.panel) {
    lines.push(`  [panel] ${screen.panel.panel}`)
    for (const button of panelChoices(screen)) lines.push(`  ${buttonLine(button)}`)
  }
  // A running minigame: its state, its inputs and the time left, as a UI draws them over the scene.
  if (screen.minigame) {
    const { title, state, inputs, timeLeft, kv } = screen.minigame
    const numbers = Object.entries(kv).map(([key, value]) => `${key} ${value}`)
    lines.push(
      `  [minigame] ${title ?? screen.minigame.id} · ${state}${timeLeft === null ? '' : ` · ${timeLeft} ms`}${numbers.length ? ` · ${numbers.join(', ')}` : ''}`,
    )
    for (const input of inputs) lines.push(`  [${input.disabled ? ' ' : '>'}] ${input.label}${input.disabled ? ` — ${input.disabled}` : ''}`)
  }
  for (const exit of exitsOn(screen)) lines.push(`  -> ${exit.label}${exit.disabled ? ` — ${exit.disabled}` : ''}`)
  // Inputs are asked inside a scene, as the UIs draw them.
  if (screen.scene.id) for (const input of screen.inputs) lines.push(`  [input] ${input.label}: ${input.value === null ? '—' : String(input.value)}`)
  return lines.join('\n')
}

/** How many times one screen, state and command may come round in a turn before the run stops as going in circles. */
const ROUNDS = 3

/** A place as the explorer walks it: its exits and its actions. */
type Place = { id: string; exits: readonly string[]; actions?: readonly { command: CommandRef }[] }

/** The game's places, asked of the places plugin by name: none without it. */
function placesIn(game: Game, state: GameState): Place[] {
  return (pluginQuery(game, 'places/all')?.(state) as Place[] | undefined) ?? []
}

/** Where the player is, asked of the places plugin by name: nowhere without it. */
function here(game: Game, state: GameState): string | null {
  return pluginQuery<string | null>(game, 'places/here')?.(state) ?? null
}

/** Who is on screen, with their buttons: the cast plugin's, read by shape. Nobody without it. */
function peopleOn(screen: View): { name: string; actions: View['actions'] }[] {
  return (screen.plugins.cast as { present?: { name: string; actions: View['actions'] }[] } | undefined)?.present ?? []
}

/** The entities with actions of their own: the listed ones, and the location the player is at, read by shape. */
function entitiesOn(screen: View): { name: string; actions: View['actions'] }[] {
  const location = (screen.plugins.places as { location?: { name: string; actions?: View['actions'] } | null } | undefined)?.location
  return [...screen.entities.flatMap((kind) => kind.entries), ...(location ? [{ name: location.name, actions: location.actions ?? [] }] : [])]
}

/** Each one's buttons with their name in front, once each: someone the cast shows can be a listed entity too. */
function namedButtons(all: { name: string; actions: View['actions'] }[]): View['actions'] {
  const byCommand = new Map<string, RenderedChoice>()
  for (const { name, actions } of all)
    for (const action of actions) {
      const sends = JSON.stringify(action.command)
      if (!byCommand.has(sends)) byCommand.set(sends, { ...action, label: `${name}: ${action.label}` })
    }
  return [...byCommand.values()]
}

/** What the explorer remembers an action by: its id, so one on each entity is tried on one of them a turn. */
const doing = (button: RenderedChoice): string => `do:${button.command.type === 'action' ? button.command.id : button.id}`

/** Whether a value is shaped as a `RenderedChoice`: a label and a command to send. */
function isChoice(value: unknown): value is RenderedChoice {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as Partial<RenderedChoice>
  return typeof entry.label === 'string' && typeof entry.command === 'object' && entry.command !== null && typeof entry.command.type === 'string'
}

/**
 * The buttons of the open panel, found by shape in the `panel` field of each plugin's view, where a plugin puts what
 * its panel shows (the open counter's vendor, the jobs on the board).
 */
function panelChoices(screen: View): RenderedChoice[] {
  if (!screen.panel) return []
  const found: RenderedChoice[] = []
  const walk = (value: unknown): void => {
    if (isChoice(value)) found.push(value)
    else if (Array.isArray(value)) value.forEach(walk)
    else if (typeof value === 'object' && value !== null) Object.values(value).forEach(walk)
  }
  for (const plugin of Object.values(screen.plugins)) walk((plugin as { panel?: unknown } | undefined)?.panel)
  return found
}

/** The exits on screen, from the places plugin's view, each with the command that takes it. */
function exitsOn(screen: View): RenderedChoice[] {
  return (screen.plugins.places as { exits?: RenderedChoice[] } | undefined)?.exits ?? []
}

/** A plugin's command that gives up what the player has, such as quitting a job or selling a thing: the explorer leaves those be. */
function givesUp(command: Command): boolean {
  if (command.type !== 'custom') return false
  // Calling off something under way names it; dropping a plan that isn't doesn't.
  return /\/(quit|sell|drop|give)$/.test(command.name) || (command.name.endsWith('/cancel') && command.with?.id !== undefined)
}

/** A command that goes to bed: the calendar's, asked for by name so nothing needs importing. */
function isBed(command: Command): boolean {
  return command.type === 'custom' && command.name === 'calendar/sleep'
}

/** Does this place offer a bed: an action, its own or the game's, that goes to bed? */
function hasBed(game: Game, all: Place[], locationId: string | null): boolean {
  const actions = [...(all.find((place) => place.id === locationId)?.actions ?? []), ...(game.actions ?? [])]
  return actions.some((action) => action.command !== undefined && isBed(commandOf(action.command)))
}

/** The first step on the shortest walk from here to a place where `goal` holds, if there is one. */
function toward(all: Place[], from: string | null, goal: (locationId: string) => boolean): string | undefined {
  if (from === null) return undefined
  const first = new Map<string, string>()
  const queue = [from]
  const seen = new Set([from])
  while (queue.length) {
    const at = queue.shift()!
    if (at !== from && goal(at)) return first.get(at)
    for (const next of all.find((place) => place.id === at)?.exits ?? []) {
      if (seen.has(next)) continue
      seen.add(next)
      first.set(next, at === from ? next : first.get(at)!)
      queue.push(next)
    }
  }
  return undefined
}

/** Would this command end the turn? Tried on the state as it is: draws are seeded, so the try is the real thing. */
function endsTurn(game: Game, state: GameState, command: Command): boolean {
  const out = apply(state, game, command)
  return out.ok && out.state.turn > state.turn
}

/** A tick that runs the soonest running timer out, as a player waiting would, or null while none runs. */
function waitFor(screen: View): Command | null {
  const soonest = Math.min(...screen.timers.map((timer) => timer.left))
  return Number.isFinite(soonest) ? { type: 'tick', ms: Math.max(soonest, 1) } : null
}

/**
 * Returns a policy that explores the game as a curious player would, rather than following a route through the story.
 * It never chooses a choice or action that carries a warning.
 *
 * With a `seed` it varies, for many runs. It tries things in an order drawn from the seed, and leaves about half of a
 * turn's actions alone.
 *
 * In a running minigame it presses the live inputs in turn, but for any that is refused, and waits out the state's
 * timer when there is none. With a
 * panel open, it presses each of the panel's buttons once a turn, never one that quits, sells, drops or gives away,
 * and then closes it. In a scene it chooses a choice it hasn't chosen yet. Otherwise, at the calendar's bedtime it goes to bed, walking
 * home if it must. Failing that it talks to someone and does something, each once a turn, leaving an action that ends
 * the turn till last. Then it walks to the nearest location it hasn't visited this turn, waits for a running timer with
 * a `tick`, and at last ends the turn.
 */
export function explorer(seed?: number): Policy {
  const visited = new Map<number, Set<string>>()
  // Choices made in scenes, over the whole run: a scene met again takes a branch not yet taken.
  const chosen = new Set<string>()
  // Inputs pressed in minigames, so each press takes the next live input round.
  let presses = 0
  /** A list in the order to try it: as it is, or drawn afresh each time with a seed. */
  let drawn = 0
  const order = <T>(items: readonly T[]): readonly T[] => {
    if (seed === undefined) return items
    const at = drawn++
    return items
      .map((item, n) => ({ item, by: draw(2 ** 31, seed, at, n) }))
      .sort((a, b) => a.by - b.by)
      .map(({ item }) => item)
  }
  /** Whether it cares to do something this turn: always, or about half the time with a seed, the same all turn. */
  const cares = (turn: number, key: string) => seed === undefined || draw(2, seed, turn, key) === 1
  return (screen, state, game) => {
    const today = visited.get(state.turn) ?? new Set<string>()
    visited.set(state.turn, today)
    // A minigame: the next live input round, else wait out its timer.
    if (screen.minigame) {
      const { timeLeft } = screen.minigame
      const inputs = screen.minigame.inputs.filter((input) => !input.disabled)
      if (inputs.length > 0) return inputs[presses++ % inputs.length]!.command
      if (timeLeft !== null) return { type: 'tick', ms: Math.max(timeLeft, 1) }
      return waitFor(screen)
    }
    // An open panel: each of its buttons once a turn, never one that gives something up, then close it if it can be.
    if (screen.panel) {
      const button = order(panelChoices(screen)).find(
        (entry) => !entry.disabled && !entry.warning && !entry.irreversible && !givesUp(entry.command) && !today.has(`panel:${entry.id}`),
      )
      if (button) {
        today.add(`panel:${button.id}`)
        return button.command
      }
      if (screen.panel.scene === undefined) return { type: 'closePanel' }
    }
    // In a scene: a choice not yet made in this playtest, so a second visit takes another branch.
    if (screen.scene.id) {
      const open = order([...inlineChoices(screen.scene.beats), ...screen.scene.choices]).filter((choice) => !choice.disabled && !choice.warning)
      const fresh = open.find((choice) => !chosen.has(`${screen.scene.id}/${choice.id}`)) ?? open[0]
      if (fresh) chosen.add(`${screen.scene.id}/${fresh.id}`)
      return fresh?.command ?? waitFor(screen) ?? { type: 'leave' }
    }
    // When the calendar says it is late enough for bed, go, walking home if need be.
    if (pluginQuery<boolean>(game, 'calendar/bedtime')?.(state)) {
      const bed = screen.actions.find((entry) => isBed(entry.command) && !entry.disabled)
      if (bed) return bed.command
      const all = placesIn(game, state)
      const step = toward(all, here(game, state), (id) => hasBed(game, all, id))
      const exit = exitsOn(screen).find((entry) => entry.id === step && !entry.disabled)
      if (exit) return exit.command
    }
    const at = here(game, state)
    if (at !== null) today.add(at)
    const person = peopleOn(screen)
      .flatMap((entry) => entry.actions)
      .find((action) => !action.disabled && cares(state.turn, `talk:${action.id}`))
    if (person && !today.has(`talk:${person.id}`)) {
      today.add(`talk:${person.id}`)
      return person.command
    }
    // Something to do here that isn't simply passing time, nor the end of the turn: an action with an effect, or another command.
    const action = order([...screen.actions, ...namedButtons(entitiesOn(screen))]).find((entry) => {
      if (entry.disabled || entry.warning || today.has(doing(entry)) || isBed(entry.command) || !cares(state.turn, doing(entry))) return false
      if (endsTurn(game, state, entry.command)) return false
      if (entry.command.type !== 'action') return true
      // An action that only lets time pass is waiting, not doing; its cost does not count.
      const effects = buildEffects(game, actionOf(state, game, entry.command.id, entry.command.of)?.effects ?? [])
      return effects.some((effect) => callOf(effect)?.name !== 'calendar/pass')
    })
    if (action) {
      today.add(doing(action))
      return action.command
    }
    // Somewhere not yet seen today, by way of places already seen if it must.
    const step = toward(placesIn(game, state), at, (id) => !today.has(id))
    const exit = exitsOn(screen).find((entry) => entry.id === step && !entry.disabled)
    if (exit) {
      // Counted as seen as it's set out for, so a place that sends the player straight back isn't headed for again.
      today.add(exit.id)
      return exit.command
    }
    // Nothing new, but a timer is running (a message on its way, say): wait for the first to run out.
    const wait = waitFor(screen)
    if (wait) return wait
    // Nothing new: pass time, ending the turn if something does, else something not done this turn.
    const usable = screen.actions.filter((entry) => !entry.disabled && !entry.warning && !isBed(entry.command))
    const rest = usable.find((entry) => endsTurn(game, state, entry.command)) ?? usable.find((entry) => !today.has(doing(entry))) ?? usable[0]
    if (rest) today.add(doing(rest))
    return rest?.command ?? null
  }
}

/**
 * Returns the result of playing from `start` with `policy`, the explorer by default. It stops when `turns` or `steps`
 * run out, the policy returns null, the game restarts or a screen keeps repeating.
 *
 * The transcript writes each notice once, under the screen it first shows on.
 */
export function playtest(game: Game, start: GameState, policy: Policy = explorer(), options: PlaytestOptions = {}): Playtest {
  const turns = options.turns ?? 7
  const limit = options.steps ?? Math.max(2000, turns * 100)
  const lines: string[] = []
  const metrics: TurnMetrics[] = []
  const refusals: Playtest['refusals'] = []
  let state = start
  let scenes: string[] = []
  let refused = 0
  let refusedLast = false
  let finished: Playtest['finished'] = null
  // Notices already printed: the explorer never dismisses them, so each shows once, where it was raised.
  const told = new Set<string>()
  // Each screen, state and command this turn, and how often it has come round.
  const rounds = new Map<string, number>()
  /** A turn's row, with the numbers in the state it left. */
  const close = (turn: number, state: GameState) => {
    // The player's stats, then how many of each kind of entity the view lists now, as a player sees them. A kind that's
    // never listed, such as the places' `location` or the shop's `vendor`, is the plugin's bookkeeping, not a number to
    // watch, and a kind listed by a condition counts only the entities it lists.
    const stats = Object.fromEntries([
      ...(game.stats ?? []).filter((stat) => !stat.of).map((stat) => [stat.id, statValue(state, game, stat.id)]),
      ...view(state, game).entities.map((kind) => [kind.id, kind.entries.length]),
    ])
    const amounts = Object.fromEntries(Object.entries(options.metrics ?? {}).map(([name, amount]) => [name, amountOf(state, game, amount)]))
    metrics.push({ turn: turn + 1, stats, metrics: amounts, scenes, refused })
    scenes = []
    refused = 0
  }
  for (let step = 0; step < limit && state.turn - start.turn < turns; step += 1) {
    const screen = view(state, game)
    const text = screenText(screen)
    const news = screen.notices.unseen.filter((notice) => !told.has(notice.id)).reverse()
    for (const notice of news) told.add(notice.id)
    lines.push([text, ...news.map((notice) => `  ! ${notice.title}${notice.text ? `: ${notice.text}` : ''}`)].join('\n'))
    const picked = policy(screen, state, game)
    if (!picked) break
    const command = commandOf(picked)
    lines.push(`> ${JSON.stringify(command)}`)
    // The same screen, the same state and the same command, again and again in one turn: nothing is moving, so stop.
    const key = JSON.stringify([state.turn, text, command, state.stats, state.kv, state.plugins, state.minigame])
    const round = (rounds.get(key) ?? 0) + 1
    rounds.set(key, round)
    if (round >= ROUNDS) {
      lines.push('  going round in circles: the same screen and command keep coming back, so the playtest stops here')
      break
    }
    const out = apply(state, game, command)
    if (!out.ok) {
      refused += 1
      refusals.push({ turn: state.turn + 1, command, reason: out.reason ?? '' })
      lines.push(`  refused: ${out.reason}`)
      // Refused twice running with nothing in between: a policy that can't move on stops here.
      if (refusedLast && JSON.stringify(refusals.at(-2)?.command) === JSON.stringify(command)) break
      refusedLast = true
      continue
    }
    refusedLast = false
    // The game started over (a `newGame`, say from an ending's choice): the run played is done.
    if (out.newGame) {
      lines.push('  a new game: the playtest stops here')
      break
    }
    // Back to a checkpoint: a playtest keeps no saves, so the run played is done here too.
    if (out.load !== undefined) {
      lines.push(`  back to the checkpoint ${out.load}: the playtest stops here`)
      break
    }
    if (out.state.sceneId && out.state.sceneId !== state.sceneId) scenes.push(out.state.sceneId)
    if (!finished && game.finished && holds(out.state, game, game.finished)) {
      finished = { turn: state.turn + 1, scene: out.state.sceneId ?? state.sceneId }
    }
    if (out.state.turn !== state.turn) {
      close(state.turn, out.state)
      rounds.clear()
    }
    state = out.state
  }
  // The turn it stopped in, unless that is only the start of the turn after the last one it was asked for.
  if (state.turn - start.turn < turns) close(state.turn, state)
  return { transcript: lines.join('\n\n'), turns: metrics, refusals, finished, state }
}

/** Returns a playtest's turn numbers as a tab-separated table, with a header row and one row a turn. */
export function metricsText(turns: TurnMetrics[]): string {
  const stats = Object.keys(turns[0]?.stats ?? {})
  const metrics = Object.keys(turns[0]?.metrics ?? {})
  const rows = [['turn', ...stats, ...metrics, 'scenes', 'refused'].join('\t')]
  for (const turn of turns)
    rows.push([turn.turn, ...stats.map((id) => turn.stats[id]), ...metrics.map((name) => turn.metrics[name]), turn.scenes.length, turn.refused].join('\t'))
  return rows.join('\n')
}
