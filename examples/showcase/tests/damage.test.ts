import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { apply, loadState, memoryDriver, saves, startingState, view, whyNot, type GameState } from '@ifloom/engine'
import { smallTown } from '../src/game.ts'

const { game } = smallTown()
const releases = readdirSync(new URL('./saves/', import.meta.url)).map((file) => file.replace('.json', ''))
const written = (release: string) => readFileSync(new URL(`./saves/${release}.json`, import.meta.url), 'utf8')

/** Shows a state, sends the first thing on offer that's allowed and shows what it leads to. True when a command was sent. */
function goOn(state: GameState): boolean {
  const shown = view(state, game)
  const next = [...shown.scene.choices, ...shown.actions].find((choice) => whyNot(state, game, choice.command) === undefined)
  if (!next) return false
  const applied = apply(state, game, next.command)
  view(applied.state, game)
  return applied.ok
}

describe('a save from an earlier release', () => {
  // Each was written by that release's own Small Town, played for a while. Add one for each release that changes a save.
  it.each(releases)('made with %s still loads and plays on', (release) => {
    const loaded = saves(game, memoryDriver()).importText(written(release))
    expect(loaded).toMatchObject({ ok: true })
    expect(loaded.ok && goOn(loaded.value.state)).toBe(true)
  })
})

describe('a damaged save', () => {
  const GONE = Symbol('gone')
  const DAMAGE = [null, {}, [], 5, 'x', GONE]

  /** The path of every value in a value. */
  function paths(value: unknown, at: string[] = []): string[][] {
    if (typeof value !== 'object' || value === null) return []
    return Object.entries(value).flatMap(([key, inner]) => [[...at, key], ...paths(inner, [...at, key])])
  }

  /** A copy of a value with one place in it changed. */
  function damaged(value: unknown, [key, ...rest]: string[], to: unknown): unknown {
    const copy = (Array.isArray(value) ? [...value] : { ...(value as object) }) as Record<string, unknown>
    if (rest.length) copy[key] = damaged(copy[key], rest, to)
    else if (to === GONE) delete copy[key]
    else copy[key] = to
    return copy
  }

  it('is refused or plays on, whichever one value is damaged, and never throws', () => {
    const save = (JSON.parse(written(releases.at(-1)!)) as { state: GameState }).state
    const threw: string[] = []
    let refused = 0
    let played = 0
    for (const path of paths(save)) {
      for (const to of DAMAGE) {
        try {
          const loaded = loadState(damaged(save, path, to), game)
          if (!loaded.ok) refused += 1
          else if (goOn(loaded.value)) played += 1
        } catch (error) {
          threw.push(`${path.join('.')} = ${String(to)}: ${String(error)}`)
        }
      }
    }
    expect(threw).toEqual([])
    // Both ends were tried: most damage is refused, and some leaves a save that's still sound.
    expect(refused).toBeGreaterThan(500)
    expect(played).toBeGreaterThan(100)
    // Some 3,000 saves, each loaded and played: a second or two, and longer on a busy machine.
  }, 60_000)

  it('says where the damage is', () => {
    const save = startingState(game)
    const broken = (path: string[], to: unknown) => String(loadState(damaged(save, path, to), game).cause)
    expect(broken(['stats'], GONE)).toBe('Error: state.stats needs an object')
    expect(broken(['plugins', 'calendar', 'state', 'day'], 'Monday')).toBe('Error: state.plugins.calendar.state.day needs a number')
  })
})
