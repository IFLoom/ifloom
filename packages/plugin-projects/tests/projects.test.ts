import { describe, expect, it } from 'vitest'
import { apply, holds, loadGame, statValue, view, type Content, type Game, type GameState } from '@ifloom/engine'
import { freshState, loadChecked, play } from '@ifloom/engine/testing'
import { projects, projectOf, type ProjectDef } from '../src/index.ts'

const turn = { type: 'action', id: 'wait' } as const

const stall: ProjectDef = {
  id: 'stall',
  name: 'A stall in the street',
  on: { of: 'street', as: 'street' },
  who: { of: 'staff', as: 'one', where: { stat: 'morale', of: '$one', gte: 20 }, min: 1, max: 2 },
  cost: { stats: { coins: 30 } },
  turns: 2,
  chance: { sum: [40, { total: { stat: 'skill', of: '$' }, over: { of: 'staff', where: projects.onThis('$') } }] },
  starts: [{ kv: 'lastStall', to: 'out' }],
  done: [
    { stat: 'regulars', of: '$street', by: 10 },
    { each: { of: 'staff', where: projects.onThis('$') }, effects: [{ stat: 'morale', of: '$', by: 5 }] },
    { notify: 'A good day in $street.' },
  ],
  failed: [{ stat: 'regulars', of: '$street', by: -1 }],
}
const paint: ProjectDef = { id: 'paint', name: 'Paint the front', turns: 1, done: [{ stat: 'coins', by: 5 }] }

const town: Content = {
  kinds: [
    { id: 'staff', label: 'Staff', unique: true },
    { id: 'street', label: 'Street', unique: true },
  ],
  stats: [
    { id: 'coins', label: 'Coins', start: 100, max: 999, format: '£{n}', spendable: true },
    { id: 'morale', label: 'Morale', of: 'staff', start: 50 },
    { id: 'skill', label: 'Skill', of: 'staff', start: 10 },
    { id: 'regulars', label: 'Regulars', of: 'street', start: 5 },
  ],
  entities: [
    { id: 'ana', of: 'staff', name: 'Ana', stats: { skill: 60 } },
    { id: 'dev', of: 'staff', name: 'Dev' },
    { id: 'fen', of: 'staff', name: 'Fen' },
    { id: 'low', of: 'staff', name: 'Low', stats: { morale: 5 } },
    { id: 'mill', of: 'street', name: 'Mill Lane' },
    { id: 'high', of: 'street', name: 'High Street' },
  ],
  actions: [
    { id: 'wait', effects: [{ turn: true }] },
    { id: 'spend', effects: [{ stat: 'coins', to: 10 }] },
    { id: 'leave', effects: [{ remove: 'staff:ana' }] },
    { id: 'flood', effects: [{ remove: 'street:mill' }] },
  ],
}

const load = (...defs: ProjectDef[]): Game =>
  loadChecked([town, { data: { projects: { projects: defs } } }], { id: 'town', title: 'Town', plugins: [projects()] })
const shown = (state: GameState, game: Game) => view(state, game).plugins.projects!
const slice = (state: GameState) => (state.plugins!.projects as unknown as { state: Record<string, unknown> }).state

describe('planning', () => {
  const game = load(stall, paint)
  const start = freshState(game)

  it('offers a project on each of its targets, and one with none by itself', () => {
    const { offers, plan } = shown(start, game)
    expect(plan).toBeNull()
    expect(offers.map((offer) => [offer.id, offer.price?.text ?? null, offer.plan?.label ?? null, offer.targets.map((one) => one.plan.label)])).toEqual([
      ['stall', '£30 Coins', null, ['Mill Lane', 'High Street']],
      ['paint', null, 'Plan it', []],
    ])
  })

  it('shows the chance change as people are chosen, for free and with no turn gone', () => {
    let state = play(start, game, shown(start, game).offers[0]!.targets[0]!.plan.command)
    const plan = () => shown(state, game).plan!
    expect([plan().on?.name, plan().min, plan().max, plan().turns, plan().chance]).toEqual(['Mill Lane', 1, 2, 2, 40])
    // Low's morale is under what the project asks for.
    expect(plan().people.map((one) => one.name)).toEqual(['Ana', 'Dev', 'Fen'])
    expect(plan().start.disabled).toBe('Not enough people. Choose 1 more.')
    state = play(state, game, projects.pick('staff:dev'))
    expect(plan().chance).toBe(50)
    state = play(state, game, plan().people[0]!.choice.command)
    // 40, Ana's 60 and Dev's 10, held at 100.
    expect(plan().chance).toBe(100)
    expect(plan().people.map((one) => [one.picked, one.choice.disabled])).toEqual([
      [true, undefined],
      [true, undefined],
      [false, 'There’s no room for anyone else.'],
    ])
    expect(plan().start.price?.text).toBe('£30 Coins')
    state = play(state, game, plan().people[0]!.choice.command)
    expect(plan().chance).toBe(50)
    expect([state.turn, state.stats.coins]).toEqual([0, 100])
    expect(shown(play(state, game, projects.cancel()), game).plan).toBeNull()
  })

  it('refuses with a reason', () => {
    const why = (command: ReturnType<typeof projects.plan>, state = start) => apply(state, game, command as never).reason
    const planned = play(start, game, projects.plan('stall', 'street:mill'))
    expect(why(projects.plan('stall'))).toBe('That can’t be done now.')
    expect(why(projects.plan('stall', 'staff:ana'))).toBe('That can’t be done now.')
    expect(why(projects.plan('paint', 'street:mill'))).toBe('That can’t be done now.')
    expect(why(projects.pick('staff:ana'))).toBe('Nothing is being planned.')
    expect(why(projects.pick('staff:low'), planned)).toBe('They can’t go on this.')
    expect(why(projects.drop('staff:ana'), planned)).toBe('They aren’t going.')
    expect(why(projects.start(), start)).toBe('Nothing is being planned.')
    const ready = play(planned, game, projects.pick('staff:ana'))
    expect(why(projects.pick('staff:ana'), ready)).toBe('They’re going already.')
    expect(why(projects.start(), play(ready, game, { type: 'action', id: 'spend' }))).toBeTruthy()
  })
})

describe('a project under way', () => {
  const game = load(stall, paint)
  const begun = play(freshState(game), game, projects.plan('stall', 'street:mill'), projects.pick('staff:ana'), projects.start())

  it('takes its cost, runs its starts and keeps its people busy', () => {
    expect([begun.stats.coins, begun.kv.lastStall]).toEqual([70, 'out'])
    expect(shown(begun, game).plan).toBeNull()
    expect(shown(begun, game).running).toMatchObject([{ key: '1', name: stall.name, on: { name: 'Mill Lane' }, who: [{ name: 'Ana' }], left: 2, chance: 100 }])
    expect(holds(begun, game, projects.busy('staff:ana'))).toBe(true)
    expect(holds(begun, game, projects.onThis('staff:ana'))).toBe(false)
    expect(slice(begun)).not.toHaveProperty('asked')
    expect(holds(begun, game, projects.running({ project: 'stall', on: 'street:mill' }))).toBe(true)
    expect(holds(begun, game, projects.running({ on: 'street:high' }))).toBe(false)
    const other = play(begun, game, projects.plan('stall', 'street:high'))
    expect(shown(other, game).plan!.people[0]!.choice.disabled).toBe('Busy on something else.')
    // Ana's skill counts for the project she is on, and not for this one.
    expect(shown(other, game).plan!.chance).toBe(40)
    expect(shown(begun, game).offers[0]!.targets.map((one) => one.plan.disabled)).toEqual(['It’s already under way.', undefined])
  })

  it('ends as its last turn does, runs its outcome on its people, frees them and says so', () => {
    const half = play(begun, game, turn)
    expect(shown(half, game).running[0]!.left).toBe(1)
    const over = play(half, game, turn)
    expect(shown(over, game).running).toEqual([])
    expect(['staff:ana', 'staff:dev'].map((ref) => statValue(over, game, 'morale', ref))).toEqual([55, 50])
    expect(statValue(over, game, 'regulars', 'street:mill')).toBe(15)
    expect(over.notices.map((notice) => notice.title)).toEqual(['A good day in Mill Lane.', 'Done: A stall in the street, Mill Lane'])
    expect(holds(over, game, projects.busy('staff:ana'))).toBe(false)
    expect(holds(over, game, projects.done({ project: 'stall', on: 'street:mill' }))).toBe(true)
    expect(holds(over, game, projects.done({ project: 'stall', gte: 2 }))).toBe(false)
    expect(holds(over, game, projects.failed())).toBe(false)
    expect(slice(over)).not.toHaveProperty('asked')
  })

  it('fails when everyone on it has left, and ends with neither when its target has', () => {
    const alone = play(begun, game, { type: 'action', id: 'leave' }, turn)
    expect(statValue(alone, game, 'regulars', 'street:mill')).toBe(4)
    expect(holds(alone, game, projects.failed({ project: 'stall' }))).toBe(true)
    const flooded = play(begun, game, { type: 'action', id: 'flood' }, turn)
    expect(shown(flooded, game).running).toEqual([])
    expect(flooded.notices.map((notice) => notice.title)).toEqual(['Called off: A stall in the street'])
    expect(holds(flooded, game, { any: [projects.done(), projects.failed()] })).toBe(false)
  })

  it('can be called off, which frees its people and pays nothing back', () => {
    const off = play(begun, game, shown(begun, game).running[0]!.cancel.command)
    expect(shown(off, game).running).toEqual([])
    expect(off.stats.coins).toBe(70)
    expect(apply(off, game, projects.cancel('1') as never).reason).toBe('That’s over already.')
  })

  it('needs nobody when it has no who, and always comes off with no chance', () => {
    const state = play(freshState(game), game, projects.plan('paint'))
    expect(shown(state, game).plan).toMatchObject({ people: [], min: 0, chance: null, start: { label: 'Start' } })
    expect(play(state, game, projects.start(), turn).stats.coins).toBe(105)
  })
})

describe('the draw', () => {
  const risky: ProjectDef = { id: 'risky', name: 'Risky', turns: 1, chance: { stat: 'coins' }, cost: { stats: { coins: 50 } } }

  it('keeps the chance shown while planning, though the cost changes it', () => {
    const game = load(risky)
    const planned = play(freshState(game), game, projects.plan('risky'))
    expect(shown(planned, game).plan!.chance).toBe(100)
    expect(shown(play(planned, game, projects.start()), game).running[0]!.chance).toBe(100)
  })

  it('goes by the save and the project’s number, whatever is done meanwhile, and comes off about as often as it says', () => {
    const game = load({ ...risky, id: 'even', chance: 50, turns: 2, cost: undefined }, paint)
    const run = (seed: number, waste: boolean) => {
      let state = play({ ...freshState(game), seed }, game, projects.plan('even'), projects.start())
      if (waste) state = play(state, game, projects.plan('paint'), projects.start())
      return holds(play(state, game, turn, turn), game, projects.done({ project: 'even' }))
    }
    const runs = Array.from({ length: 300 }, (_, seed) => run(seed, false))
    const came = runs.filter(Boolean).length
    expect(came).toBeGreaterThan(110)
    expect(came).toBeLessThan(190)
    expect(Array.from({ length: 40 }, (_, seed) => run(seed, true))).toEqual(runs.slice(0, 40))
  })
})

describe('checks', () => {
  const problems = (def: Partial<ProjectDef>) =>
    loadGame([town, { data: { projects: { projects: [{ id: 'x', name: 'X', turns: 1, ...def }] } } }], {
      id: 'town',
      title: 'Town',
      plugins: [projects()],
    }).problems.map((problem) => problem.what)

  it('passes a project that names its target and its people', () => {
    expect(problems(stall)).toEqual([])
  })

  it('reports what a project gets wrong', () => {
    expect(problems({ turns: 0 })).toEqual(['turns must be a whole number, 1 or more'])
    expect(problems({ chance: 140 })).toEqual(['chance must be from 0 to 100'])
    expect(problems({ who: { of: 'staff', min: 3, max: 2 } })).toEqual(['who takes at most 2 and at least 3'])
    expect(problems({ on: { of: 'street', as: 'street' }, name: 'Paint $street' })[0]).toContain("can't use $street")
    expect(problems({ on: 'steet' }).join()).toContain('steet')
    expect(problems({ on: 'street', done: [{ stat: 'nope', of: '$', by: 1 }] }).join()).toContain('nope')
    expect(problems({ done: [{ stat: 'regulars', of: '$street', by: 1 }] }).join()).toContain('$street')
    expect(problems({ when: projects.done({ project: 'nope' }) }).join()).toContain('unknown project "nope"')
  })

  it('looks a project up', () => {
    const game = load(paint)
    expect([projectOf(game, 'paint')?.name, projectOf(game, 'nope')]).toEqual(['Paint the front', undefined])
  })
})

describe('a project beside others', () => {
  const lesson: ProjectDef = {
    id: 'lesson',
    name: 'A lesson',
    who: { of: 'staff' },
    turns: 2,
    starts: [{ turn: true }, { each: { of: 'staff', where: projects.onThis('$') }, effects: [{ stat: 'morale', of: '$', by: -10 }] }],
  }

  it('still knows who is on it once a turn it ended has finished another', () => {
    const game = load(lesson, { ...paint, who: { of: 'staff' } })
    const state = play(
      freshState(game),
      game,
      projects.plan('paint'),
      projects.pick('staff:dev'),
      projects.start(),
      projects.plan('lesson'),
      projects.pick('staff:ana'),
      projects.start(),
    )
    expect(holds(state, game, projects.done({ project: 'paint' }))).toBe(true)
    expect([statValue(state, game, 'morale', 'staff:ana'), statValue(state, game, 'morale', 'staff:dev')]).toEqual([40, 50])
    expect(slice(state).asked).toBeUndefined()
  })

  it('counts the targets that have gone together, so the list stays short', () => {
    const quick: ProjectDef = { id: 'sweep', name: 'Sweep', on: { of: 'street', as: 'street' }, turns: 1, done: [{ remove: '$street' }] }
    const game = load(quick)
    let state = freshState(game)
    for (const street of ['street:mill', 'street:high']) state = play(state, game, projects.plan('sweep', street), projects.start(), turn)
    expect(slice(state).ended).toEqual([{ project: 'sweep', done: 2, failed: 0 }])
    expect(holds(state, game, projects.done({ project: 'sweep', gte: 2 }))).toBe(true)
  })

  it('reports a field that asks who is on it before anyone is', () => {
    const problems = loadGame([town, { data: { projects: { projects: [{ ...paint, when: projects.onThis('staff:ana') }] } } }], {
      id: 'town',
      title: 'Town',
      plugins: [projects()],
    }).problems
    expect(problems.map((one) => one.what).join()).toContain("its when can't ask who is on it")
  })
})

it('puts the projects on its panel while that is open, without the offers once one is planned', () => {
  const game = loadChecked([town, { actions: [{ id: 'open', effects: [projects.open()] }], data: { projects: { projects: [paint] } } }], {
    id: 'town',
    title: 'Town',
    plugins: [projects()],
  })
  const start = freshState(game)
  expect(shown(start, game).panel).toBeNull()
  const open = play(start, game, { type: 'action', id: 'open' })
  expect(shown(open, game).panel?.offers.map((offer) => offer.id)).toEqual(['paint'])
  const planned = shown(play(open, game, projects.plan('paint')), game)
  expect([planned.panel?.offers, planned.panel?.plan?.id, planned.offers.length]).toEqual([[], 'paint', 1])
})
