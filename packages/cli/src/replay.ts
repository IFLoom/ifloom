import { isDeepStrictEqual } from 'node:util'
import { loadState, replay, view, type CommandLog, type Game } from '@ifloom/engine'
import { screenText } from './playtest.ts'

/** Settings for `replayFile`. */
export type ReplayOptions = {
  /** The number of screens to write from the end of the play. 3 if left out. */
  screens?: number
}

/** The result of `replayFile`, with whether the log played to its end and the text `ifloom replay` prints. */
export type Replayed = {
  /** True when every command took and the play ended in the state the file recorded, if it recorded one. */
  ok: boolean
  /** The last screens with the commands sent from them, then where the play stopped. */
  text: string
}

/** What a file holds: a log, with the state it led to and the packs it was played with when it's a save file. */
type Recorded = { log: CommandLog; state?: unknown; packs?: string[] }

/** Read a file as a save file with a log in it, or as a command log on its own. */
function recordedIn(text: string): Recorded | string {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return 'That file is not JSON.'
  }
  const file = (data ?? {}) as { ifloom?: unknown; meta?: { packs?: string[] }; state?: unknown; log?: CommandLog; commands?: unknown; start?: unknown }
  if (file.ifloom === 1) {
    if (file.log) return { log: file.log, state: file.state, packs: file.meta?.packs }
    return 'That save has no command log. The debug card and runner.exportPlay() write one with it, and so does every save of a runner made with keepLog.'
  }
  if (Array.isArray(file.commands) && file.start) return { log: data as CommandLog }
  return 'That file is neither a save with a command log nor a command log.'
}

/**
 * Returns the result of playing a file's command log against a game, as `ifloom replay` prints it. The file is a save
 * with a log in it, as `runner.exportPlay()` writes, or a `CommandLog` as JSON.
 *
 * It stops at the first command the game refuses. When the file holds the state it was played to, the text names each
 * part of the state that came out different.
 */
export function replayFile(game: Game, text: string, options: ReplayOptions = {}): Replayed {
  const recorded = recordedIn(text)
  if (typeof recorded === 'string') return { ok: false, text: recorded }
  const { log } = recorded
  if (log.game !== game.id) return { ok: false, text: `That log was played in "${log.game}", and this game is "${game.id}".` }
  const lines: string[] = []
  const missing = (recorded.packs ?? []).filter((id) => !(game.packs ?? []).includes(id))
  if (missing.length) lines.push(`Played with packs this game was built without: ${missing.join(', ')}.`)

  const steps: { screen: () => string; command: string }[] = []
  const keep = Math.max(0, (options.screens ?? 3) - 1)
  let played = 0
  let refused: string | undefined
  const end = replay(game, log, ({ command, before, refused: reason }) => {
    if (refused !== undefined) return
    steps.push({ screen: () => screenText(view(before, game)), command: `> ${JSON.stringify(command)}` })
    if (reason === undefined) {
      played += 1
      // The one more is there for a refusal, whose screen is the last.
      if (steps.length > keep + 1) steps.shift()
    } else refused = reason
  })
  if (!end.ok) return { ok: false, text: [...lines, end.reason].join('\n') }

  const last = refused === undefined ? steps.slice(steps.length - Math.min(keep, steps.length)) : steps.slice(-(keep + 1))
  for (const step of last) lines.push(step.screen(), step.command)
  const total = log.commands.length
  if (refused !== undefined) {
    lines.push(`  refused: ${refused}`, `Stopped at command ${played + 1} of ${total}: the game refused it.`)
    return { ok: false, text: lines.join('\n\n') }
  }
  lines.push(screenText(view(end.value, game)))
  const all = `Played ${total} command${total === 1 ? '' : 's'}`
  const saved = recorded.state === undefined ? undefined : loadState(recorded.state, game)
  if (!saved) lines.push(`${all}.`)
  else if (!saved.ok) lines.push(`${all}, but the state in the file can't be read: ${saved.reason}`)
  else {
    // Compared as JSON keeps them, since the file's state has been through it.
    const now = JSON.parse(JSON.stringify(end.value)) as Record<string, unknown>
    const then = JSON.parse(JSON.stringify(saved.value)) as Record<string, unknown>
    const differ = [...new Set([...Object.keys(now), ...Object.keys(then)])].filter((key) => !isDeepStrictEqual(now[key], then[key]))
    if (!differ.length) lines.push(`${all}, to the state in the file.`)
    else {
      lines.push(`${all}, but the state came out different from the file's in: ${differ.join(', ')}.`)
      return { ok: false, text: lines.join('\n\n') }
    }
  }
  return { ok: saved?.ok ?? true, text: lines.join('\n\n') }
}
