import { describe, expect, it } from 'vitest'
import {
  checkGame,
  apply,
  applyEffects as applyBuilt,
  buildEffects,
  holds,
  loadGame,
  loadState,
  startingState,
  upgradePack,
  view,
  whyNot,
  SCHEMA,
  type Game,
  type Content,
  type GameRules,
  type GameState,
} from '@ifloom/engine'
import { loadChecked, play } from '@ifloom/engine/testing'
import { calendar, type CalendarOptions, type CalendarView } from '../src/index.ts'

/** A house with no map: a nap, an afternoon out, a long walk, and bed. */
function house(
  options: CalendarOptions = {},
  { locks, ...rules }: GameRules & Pick<Content, 'locks'> = {},
  actions: Content['actions'] = [],
): { game: Game; clock: ReturnType<typeof calendar> } {
  const clock = calendar(options)
  const game = loadChecked(
    [
      {
        name: 'base',
        actions: [
          // A calendar with no sleep has no bed to offer.
          ...(options.sleep === false ? [] : [{ id: 'bed', label: 'Bed', command: calendar.sleep() }]),
        ],
        ...(locks ? { locks } : {}),
      },
      {
        name: 'house',
        actions: [
          { id: 'nap', label: 'Nap', effects: [calendar.pass(1)] },
          { id: 'outing', label: 'Go out', effects: [calendar.pass(2), { kv: 'out', to: true }] },
          { id: 'walk', label: 'Long walk', effects: [calendar.pass(3)] },
          { id: 'rest', effects: [{ turn: true }] },
          ...actions,
        ],
        prose: { diary: 'Day {{calendar/day}}, a {{calendar/weekday}} {{calendar/period}}.' },
      },
    ],
    {
      id: 'house',
      title: 'The House',
      plugins: [clock],
      rules,
    },
  )
  return { game, clock }
}

/** Apply effects as content writes them, short forms and all. */
const applyEffects = (state: GameState, game: Game, refs: Parameters<typeof buildEffects>[1]) => applyBuilt(state, game, buildEffects(game, refs))
const act = (id: string) => ({ type: 'action' as const, id })
const button = (game: Game, state: GameState, id: string) => view(state, game).actions.find((entry) => entry.id === id)!

describe('the calendar', () => {
  it('starts on day 1 in the first period, and says so in the view and the header', () => {
    const { game, clock } = house()
    const state = startingState(game)
    expect(clock.read(state, game)).toEqual({ day: 1, period: 'morning' })
    const shown = view(state, game)
    expect(shown.when).toBe('Day 1 · Monday morning')
    expect(shown.plugins.calendar).toEqual({
      day: 1,
      weekday: 'Monday',
      weekdayIndex: 0,
      period: 'morning',
      periodLabel: 'morning',
      date: null,
      dateLabel: null,
      label: 'Day 1 · Monday morning',
      curfew: false,
    } satisfies CalendarView)
    expect(game.prose!.line('diary', state)).toBe('Day 1, a Monday morning.')
  })

  it('passes time, ending a turn at each new day when a turn is a day', () => {
    const { game, clock } = house()
    let state = play(startingState(game), game, act('outing'))
    expect(clock.read(state, game)).toEqual({ day: 1, period: 'evening' })
    expect(state.turn).toBe(0)
    state = clock.write(state, { day: 1, period: 'night' })
    state = applyEffects(state, game, [calendar.pass(4)])
    expect(clock.read(state, game)).toEqual({ day: 2, period: 'evening' })
    expect(state.turn).toBe(1)
    state = applyEffects(state, game, [calendar.pass(11)])
    expect(clock.read(state, game)).toEqual({ day: 4, period: 'night' })
    expect(state.turn).toBe(3)
  })

  it('ends a turn every period, or every week, when that is what a turn is', () => {
    const periodic = house({ turn: 'period' })
    const one = applyEffects(startingState(periodic.game), periodic.game, [calendar.pass(3)])
    expect(one.turn).toBe(3)
    const weekly = house({ turn: 'week' })
    let state = applyEffects(startingState(weekly.game), weekly.game, [calendar.pass(5 * 6)])
    expect(weekly.clock.read(state, weekly.game)).toEqual({ day: 7, period: 'morning' })
    expect(state.turn).toBe(0)
    state = applyEffects(state, weekly.game, [calendar.pass(5)])
    expect(state.turn).toBe(1)
    const still = house({ turn: false })
    expect(applyEffects(startingState(still.game), still.game, [calendar.pass(20)]).turn).toBe(0)
  })

  it('moves the clock on when content ends a turn itself: a week of turns, a week on', () => {
    const { game, clock } = house({ turn: 'week' })
    let state = play(startingState(game), game, act('nap'), act('rest'))
    expect(state.turn).toBe(1)
    expect(clock.read(state, game)).toEqual({ day: 8, period: 'morning' })
    state = play(state, game, act('rest'))
    expect(clock.read(state, game)).toEqual({ day: 15, period: 'morning' })
    const daily = house()
    expect(daily.clock.read(play(startingState(daily.game), daily.game, act('nap'), act('rest')), daily.game)).toEqual({ day: 2, period: 'morning' })
  })

  it('shows the game’s onTurn the clock as the turn ended, as `before`', () => {
    const seen: string[] = []
    const { game, clock } = house(
      {},
      {
        onTurn: (state, { before }) => {
          seen.push(`${state.turn}: ${JSON.stringify(clock.read(before, game))}`)
          return state
        },
      },
    )
    play(clock.write(startingState(game), { day: 1, period: 'night' }), game, calendar.sleep())
    expect(seen).toEqual(['1: {"day":1,"period":"night"}'])
  })

  it('goes to bed only late enough, and wakes the next morning a turn on', () => {
    const { game, clock } = house()
    expect(whyNot(startingState(game), game, calendar.sleep())).toBe('Too early.')
    const state = play(clock.write(startingState(game), { day: 3, period: 'evening' }), game, calendar.sleep())
    expect(clock.read(state, game)).toEqual({ day: 4, period: 'morning' })
    expect(state.turn).toBe(1)
    const late = house({ sleep: { from: ['late'], wake: 'afternoon' } })
    expect(whyNot(late.clock.write(startingState(late.game), { day: 1, period: 'night' }), late.game, calendar.sleep())).toBe('Too early.')
    const woke = play(late.clock.write(startingState(late.game), { day: 1, period: 'late' }), late.game, calendar.sleep())
    expect(late.clock.read(woke, late.game)).toEqual({ day: 2, period: 'afternoon' })
  })

  it('warns against running past dawn, refuses it, and never warns against bed', () => {
    const { game, clock } = house()
    const night = clock.write(startingState(game), { day: 1, period: 'night' })
    expect(button(game, night, 'nap').warning).toBeUndefined()
    expect(button(game, night, 'walk').warning).toBe('That would run past dawn.')
    expect(apply(night, game, act('walk')).reason).toBe('That would run past dawn.')
    expect(button(game, night, 'bed').warning).toBeUndefined()
    const late = clock.write(startingState(game), { day: 1, period: 'late' })
    expect((view(late, game).plugins.calendar as CalendarView).curfew).toBe(true)
    const free = house({ curfew: { kv: 'nightOwl', is: false } })
    const owl = { ...free.clock.write(startingState(free.game), { day: 1, period: 'night' }), kv: { nightOwl: true } }
    expect(apply(owl, free.game, act('walk')).ok).toBe(true)
  })

  it('prices a button by where the clock will be', () => {
    const { game, clock } = house()
    expect(button(game, startingState(game), 'outing').price).toEqual({ notes: ['until evening'], text: 'until evening' })
    expect(button(game, clock.write(startingState(game), { day: 1, period: 'night' }), 'nap').price).toEqual({ notes: ['until late'], text: 'until late' })
    expect(button(game, clock.write(startingState(game), { day: 1, period: 'evening' }), 'bed').price).toEqual({
      notes: ['until tomorrow morning'],
      text: 'until tomorrow morning',
    })
    // Further than tomorrow, the day by name.
    const far = {
      ...game,
      actions: [...(game.actions ?? []).map(({ label: _label, ...action }) => action), { id: 'trek', label: 'Trek', effects: [calendar.pass(11)] }],
    }
    expect(button(far, clock.write(startingState(far), { day: 1, period: 'morning' }), 'trek').price).toEqual({
      notes: ['until Wednesday afternoon'],
      text: 'until Wednesday afternoon',
    })
  })

  it('answers conditions on the period, the weekday, the weekend and the day', () => {
    const { game, clock } = house()
    const saturday = clock.write(startingState(game), { day: 6, period: 'evening' })
    expect(holds(saturday, game, calendar.period('evening', 'night'))).toBe(true)
    expect(holds(saturday, game, calendar.period('morning'))).toBe(false)
    expect(holds(saturday, game, calendar.weekday(5))).toBe(true)
    expect(holds(saturday, game, calendar.weekend())).toBe(true)
    expect(holds(clock.write(saturday, { day: 3, period: 'evening' }), game, calendar.weekend())).toBe(false)
    expect(holds(saturday, game, calendar.day({ gte: 6 }))).toBe(true)
    expect(holds(saturday, game, calendar.day({ lt: 6 }))).toBe(false)
  })

  it('compares the clock with a moment, before or at and after it', () => {
    const { game, clock } = house()
    const at = (day: number, period: string) => clock.write(startingState(game), { day, period })
    const evening = calendar.before(2, 'evening')
    expect([at(1, 'late'), at(2, 'afternoon'), at(2, 'evening'), at(3, 'morning')].map((state) => holds(state, game, evening))).toEqual([
      true,
      true,
      false,
      false,
    ])
    expect([at(2, 'afternoon'), at(2, 'evening'), at(3, 'morning')].map((state) => holds(state, game, calendar.after(2, 'evening')))).toEqual([
      false,
      true,
      true,
    ])
    // A day alone is its first period.
    expect([at(3, 'late'), at(4, 'morning')].map((state) => holds(state, game, calendar.after(4)))).toEqual([false, true])
    const named = { ...game, actions: [...(game.actions ?? []), { id: 'tea', label: 'Tea', when: calendar.before(2, 'teatime') }] }
    expect(checkGame(named).problems.map((problem) => `${problem.where}: ${problem.what}`)).toContain('action tea: no period called "teatime"')
  })

  it('sends a choice to bed with the wake effect, priced as bed is', () => {
    const { game, clock } = house()
    const tucked = {
      ...game,
      scenes: [{ id: 'night', body: [{ text: 'It is late.' }], choices: [{ id: 'sleep', label: 'Sleep', effects: [{ scene: null }, calendar.wake()] }] }],
    }
    const evening = { ...clock.write(startingState(tucked), { day: 3, period: 'evening' }), sceneId: 'night' }
    expect(view(evening, tucked).scene.choices[0].price?.text).toBe('until tomorrow morning')
    // No bedtime check and no curfew warning: the choice is the way to bed.
    expect(view(evening, tucked).scene.choices[0].warning).toBeUndefined()
    const woke = play(evening, tucked, { type: 'choose', id: 'sleep' })
    expect(clock.read(woke, tucked)).toEqual({ day: 4, period: 'morning' })
    expect(woke.turn).toBe(1)
    const late = house({ sleep: false })
    const out = applyEffects(late.clock.write(startingState(late.game), { day: 1, period: 'afternoon' }), late.game, [calendar.wake()])
    expect(late.clock.read(out, late.game)).toEqual({ day: 2, period: 'morning' })
  })

  it('passes time until a period, none when it is that period already, priced and checked', () => {
    const { game, clock } = house()
    const at = (day: number, period: string) => clock.write(startingState(game), { day, period })
    const until = (state: ReturnType<typeof at>) => clock.read(applyEffects(state, game, [calendar.until('evening')]), game)
    expect(until(at(2, 'morning'))).toEqual({ day: 2, period: 'evening' })
    expect(until(at(2, 'evening'))).toEqual({ day: 2, period: 'evening' })
    // From the night, the next evening is tomorrow's.
    expect(until(at(2, 'night'))).toEqual({ day: 3, period: 'evening' })
    const waiting = { ...game, actions: [...(game.actions ?? []), { id: 'loiter', label: 'Loiter', effects: [calendar.until('evening')] }] }
    expect(view(at(2, 'morning'), waiting).actions.find((action) => action.id === 'loiter')?.price?.text).toBe('until evening')
    const odd = { ...game, actions: [...(game.actions ?? []), { id: 'wait', label: 'Wait', effects: [calendar.until('teatime')] }] }
    expect(checkGame(odd).problems.map((problem) => problem.what)).toContain('no period called "teatime"')
  })

  it('has no bed when it has no sleep, and sets only a period it has', () => {
    const { game, clock } = house({ sleep: false, curfew: false })
    expect(whyNot(startingState(game), game, calendar.sleep())).toBe('There is no such thing to do.')
    // Content that names the bed is reported: this calendar has none.
    const named = { ...game, actions: [...(game.actions ?? []), { id: 'nap', label: 'Nap', command: calendar.sleep() }] }
    expect(checkGame(named).problems.map((problem) => `${problem.where}: ${problem.what}`)).toContain(
      'action nap: this calendar has no sleep (sleep: false), so no calendar/sleep',
    )
    const set = applyEffects(startingState(game), game, [{ 'calendar/set': { day: 4, period: 'teatime' } }])
    expect(clock.read(set, game)).toEqual({ day: 4, period: 'morning' })
    const short = house({ week: 1 })
    expect(view(startingState(short.game), short.game).when).toBe('Day 1 · Day 1 of the week morning')
  })

  it('counts days from 1 in every call, and the same in the value', () => {
    const { game } = house()
    const first = startingState(game)
    expect(holds(first, game, calendar.day({ lte: 1 }))).toBe(true)
    expect(holds(first, game, { value: 'calendar/day', lte: 1 })).toBe(true)
    expect(holds(first, game, calendar.after(1))).toBe(true)
    expect(holds(first, game, calendar.after(2))).toBe(false)
    const early = { ...game, actions: [{ id: 'tea', label: 'Tea', when: calendar.before(0) }] }
    expect(checkGame(early).problems.map((problem) => `${problem.where}: ${problem.what}`)).toContain('action tea: no day 0: days count from 1')
  })

  it('carries saves and packs from when days were counted from 0', () => {
    const { game, clock } = house()
    const now = clock.write(startingState(game), { day: 4, period: 'night' })
    const old = { ...now, plugins: { ...now.plugins, calendar: { version: 1, state: { day: 3, period: 'night' } } } }
    expect(loadState(old, game)).toEqual({ ok: true, value: now })
    const written = {
      id: 'mod:tea',
      schema: SCHEMA,
      plugins: { calendar: 1 },
      actions: [
        {
          id: 'tea',
          label: 'Tea',
          when: { all: [{ 'calendar/day': { gte: 2, lt: 9 } }, { 'calendar/after': { day: 1, period: 'evening' } }, { 'calendar/weekday': { day: [0] } }] },
          effects: [{ 'calendar/set': { day: 5 } }],
        },
      ],
    }
    expect(upgradePack(written, game.plugins!)).toMatchObject({
      ok: true,
      value: {
        plugins: { calendar: 2 },
        actions: [
          {
            when: { all: [{ 'calendar/day': { gte: 3, lt: 10 } }, { 'calendar/after': { day: 2, period: 'evening' } }, { 'calendar/weekday': { day: [0] } }] },
            effects: [{ 'calendar/set': { day: 6 } }],
          },
        ],
      },
    })
  })

  it('gives the moment as one number, for a deadline set in play', () => {
    const due = { value: 'calendar/moment', gte: { kv: 'due' } } as const
    const { game } = house({ curfew: false }, {}, [
      {
        id: 'order',
        effects: [
          { kv: 'due', to: { value: 'calendar/moment' } },
          { kv: 'due', by: 3 },
          { kv: 'back', to: { value: 'calendar/day' } },
          { kv: 'back', by: 2 },
        ],
      },
      { id: 'step', effects: [calendar.pass(1)] },
    ])
    expect(checkGame(game).problems).toEqual([])
    const step = (from: GameState) => apply(from, game, act('step')).state
    let state = apply(startingState(game), game, act('order')).state
    expect(state.kv).toMatchObject({ due: 3, back: 3 })
    for (const holdsNow of [false, false, false, true, true]) {
      expect(holds(state, game, due)).toBe(holdsNow)
      state = step(state)
    }
    // Day 2 now: the day to be back is worked out from the key.
    expect(holds(state, game, calendar.before({ kv: 'back' }))).toBe(true)
    for (let n = 0; n < 5; n += 1) state = step(state)
    expect(holds(state, game, calendar.after({ kv: 'back' }))).toBe(true)
  })

  it('takes its own periods, week and words', () => {
    const { game, clock } = house({ periods: ['dawn', { id: 'dusk', label: 'after dark' }], week: 3, weekend: [2], start: { day: 2, period: 'dusk' } })
    const state = startingState(game)
    expect(clock.read(state, game)).toEqual({ day: 2, period: 'dusk' })
    expect(view(state, game).when).toBe('Day 2 · Day 2 of the week after dark')
    const renamed = { ...game, strings: { ...game.strings, 'calendar/weekday.1': 'Moonday', 'calendar/label': '{weekday}, {period}' } }
    expect(view(state, renamed).when).toBe('Moonday, after dark')
  })

  it('stops what passes time with a lock by effect', () => {
    const { game } = house({}, { locks: [{ when: { kv: 'ill' }, deny: ['*'], effect: 'calendar/pass', reason: 'You feel too ill.' }] })
    const ill = { ...startingState(game), kv: { ill: true } }
    expect(whyNot(ill, game, act('nap'))).toBe('You feel too ill.')
    expect(whyNot(ill, game, act('rest'))).toBeUndefined()
  })

  it('reports a calendar set up wrong when the game loads', () => {
    const { problems } = loadGame([], {
      id: 'bad',
      title: 'Bad',
      plugins: [calendar({ periods: ['am', 'am'], start: { period: 'noon' }, sleep: { from: ['pm'] }, weekend: [9], curfew: { kv: 'x', of: 'pet:cat' } })],
    })
    expect(problems.map((problem) => `${problem.where}: ${problem.what}`)).toEqual([
      'options curfew: unknown kind "pet"',
      'options periods: two periods share an id',
      'options start: no period called "noon"',
      'options sleep: no period called "pm"',
      'options weekend: no day 9 in a week of 7',
    ])
  })
})
