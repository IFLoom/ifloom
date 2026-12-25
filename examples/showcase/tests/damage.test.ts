import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  SCHEMA,
  apply,
  loadGame,
  loadState,
  memoryDriver,
  saves,
  startingState,
  view,
  whyNot,
  type Content,
  type Game,
  type GameState,
  type Pack,
  type Problem,
} from '@ifloom/engine'
import { content, smallTown } from '../src/game.ts'

const { game } = smallTown()
const releases = readdirSync(new URL('./saves/', import.meta.url)).map((file) => file.replace('.json', ''))
const written = (release: string) => readFileSync(new URL(`./saves/${release}.json`, import.meta.url), 'utf8')

/** Shows a state, sends the first thing on offer that's allowed and shows what it leads to. True when a command was sent. */
function goOn(state: GameState, played: Game = game): boolean {
  const shown = view(state, played)
  const next = [...shown.scene.choices, ...shown.actions].find((choice) => whyNot(state, played, choice.command) === undefined)
  if (!next) return false
  const applied = apply(state, played, next.command)
  view(applied.state, played)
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

describe('a damaged save', () => {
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

describe('a damaged mod', () => {
  const base = { id: game.id, title: game.title, plugins: game.plugins, receivers: game.receivers, rules: game.rules }
  // The town's own content, each file of it as the mod a player could add, read from JSON as theirs is.
  const written = content.map(({ name: _name, ...piece }, index) => ({ id: `mod:${index}`, schema: SCHEMA, ...(JSON.parse(JSON.stringify(piece)) as Content) }))
  const left = (problems: Problem[]) => problems.some((problem) => problem.what.startsWith('left out'))

  it('is none of the town’s own content, which loads whole', () => {
    const loaded = loadGame(content, base, { packs: written })
    expect(loaded.problems).toEqual([])
    expect(loaded.game.packs).toHaveLength(content.length)
  })

  it('is left out or plays, whichever one value is damaged, and never throws', () => {
    // Every place is some 12,000 mods, a minute and a half of loading: one in 23 tries each kind of content.
    const places = written.flatMap((mod) => paths(mod).map((path) => ({ mod, path }))).filter((_, index) => index % 23 === 0)
    const threw: string[] = []
    let out = 0
    let played = 0
    for (const { mod, path } of places) {
      for (const to of DAMAGE) {
        try {
          const pack = JSON.parse(JSON.stringify(damaged(mod, path, to))) as Pack
          const loaded = loadGame(content, base, { packs: [pack] })
          if (left(loaded.problems)) out += 1
          else if (goOn(startingState(loaded.game), loaded.game)) played += 1
        } catch (error) {
          threw.push(`${mod.id} ${path.join('.')} = ${String(to)}: ${String(error)}`)
        }
      }
    }
    expect(threw).toEqual([])
    expect(out).toBeGreaterThan(100)
    expect(played).toBeGreaterThan(30)
  }, 60_000)
})
