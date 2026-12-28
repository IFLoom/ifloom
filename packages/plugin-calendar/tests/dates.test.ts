import { describe, expect, it } from 'vitest'
import {
  apply,
  applyEffects as applyBuilt,
  buildEffects,
  describeProblem,
  fillTokens,
  holds,
  loadGame,
  startingState,
  view,
  type Content,
  type EffectRef,
  type Game,
  type GameState,
} from '@ifloom/engine'
import { calendar, type CalendarOptions, type CalendarView } from '../src/index.ts'

const load = (options: CalendarOptions, content: Partial<Content> = {}) =>
  loadGame([{ name: 'house', ...content }], { id: 'house', title: 'The House', plugins: [calendar(options)] })
const dated = (date: string, options: CalendarOptions = {}) => load({ ...options, start: { ...options.start, date } }).game
const run = (state: GameState, game: Game, ...effects: EffectRef[]) => applyBuilt(state, game, buildEffects(game, effects))
const shown = (state: GameState, game: Game) => view(state, game).plugins.calendar as CalendarView
const on = (game: Game, day: number) => run(startingState(game), game, { 'calendar/set': { day } })

describe('a calendar with a start date', () => {
  it('says the date, and takes the weekday from it', () => {
    const game = dated('1986-09-03')
    const state = startingState(game)
    // A Wednesday, so the week doesn't start on day 1.
    expect(shown(state, game)).toMatchObject({ day: 1, weekday: 'Wednesday', weekdayIndex: 2, date: '1986-09-03', dateLabel: '3 September 1986' })
    expect(view(state, game).when).toBe('Wednesday morning · 3 September 1986')
    expect(holds(state, game, calendar.weekday(2))).toBe(true)
    expect(holds(on(game, 4), game, calendar.weekend())).toBe(true)
    expect(fillTokens(state, game, '{{calendar/date}}, {{calendar/month}}, {{calendar/year}}')).toBe('3 September 1986, September, 1986')
  })

  it('knows leap days, year ends and dates before 1970', () => {
    const leap = dated('1988-02-28')
    expect([1, 2, 3].map((day) => shown(on(leap, day), leap).date)).toEqual(['1988-02-28', '1988-02-29', '1988-03-01'])
    const known: [string, string][] = [
      ['1987-06-11', 'Thursday'],
      ['1989-05-17', 'Wednesday'],
      ['1969-07-20', 'Sunday'],
      ['2000-01-01', 'Saturday'],
    ]
    for (const [date, weekday] of known) {
      const game = dated(date)
      expect(shown(startingState(game), game).weekday).toBe(weekday)
    }
    const eve = dated('1999-12-31')
    expect(shown(on(eve, 2), eve).dateLabel).toBe('1 January 2000')
  })

  it('names the week when a turn is one, whatever day it is', () => {
    const game = dated('1986-09-01', { turn: 'week' })
    const state = startingState(game)
    expect(view(state, game).when).toBe('Week of 1 September 1986')
    expect(view(on(game, 5), game).when).toBe('Week of 1 September 1986')
    expect(view(run(state, game, { turn: { by: 78 } }), game).when).toBe('Week of 29 February 1988')
  })

  it('holds a condition on, from and until a date', () => {
    const game = dated('1986-12-01')
    const day = (n: number, when: Parameters<typeof calendar.date>[0]) => holds(on(game, n), game, calendar.date(when))
    expect([23, 24, 25].map((n) => day(n, { until: '1986-12-24' }))).toEqual([true, true, false])
    expect([23, 24, 25].map((n) => day(n, { from: '1986-12-24' }))).toEqual([false, true, true])
    expect([24, 25, 26].map((n) => day(n, { on: '1986-12-25' }))).toEqual([false, true, false])
    expect([24, 25, 28].map((n) => day(n, { from: '1986-12-25', until: '1986-12-27' }))).toEqual([false, true, false])
    // Nothing to compare, or nothing to compare with.
    expect(day(1, {})).toBe(false)
    expect(day(1, { from: 'soon' })).toBe(false)
    const plain = load({}).game
    expect(holds(startingState(plain), plain, calendar.date({ from: '1986-12-01' }))).toBe(false)
  })

  it('says which date a long wait ends on', () => {
    const { game } = load(
      { start: { date: '1986-09-01' }, curfew: false },
      { actions: [3, 7].map((days) => ({ id: `wait${days}`, label: 'Wait', effects: [calendar.pass(days * 5)] })) },
    )
    const state = startingState(game)
    expect(view(state, game).actions.map((action) => action.price?.notes)).toEqual([['until Thursday morning'], ['until 8 September 1986']])
    expect(shown(apply(state, game, { type: 'action', id: 'wait7' }).state, game).date).toBe('1986-09-08')
  })

  it('is written in the game’s own words', () => {
    const { game } = load(
      { start: { date: '1986-09-01' } },
      { strings: { 'calendar/date': 'le {dayOfMonth} {month} {year}', 'calendar/month.9': 'septembre', 'calendar/label': '{date}, {period}' } },
    )
    expect(view(startingState(game), game).when).toBe('le 1 septembre 1986, morning')
  })

  it('changes nothing without a date', () => {
    const { game } = load({})
    const state = startingState(game)
    expect(view(state, game).when).toBe('Day 1 · Monday morning')
    expect(shown(state, game)).toMatchObject({ date: null, dateLabel: null })
    expect(state.plugins.calendar).toEqual(startingState(dated('1986-09-03')).plugins.calendar)
  })

  it('is reported when it cannot work', () => {
    const problems = (options: CalendarOptions, when?: Parameters<typeof calendar.date>[0]) =>
      load(options, when ? { triggers: [{ id: 't', when: calendar.date(when), effects: [] }] } : {}).problems.map((one) =>
        describeProblem(one).split(' · ').at(-1),
      )
    expect(problems({ start: { date: '1987-02-30' } })).toEqual(['"1987-02-30" is no date: write it as 1986-09-01'])
    expect(problems({ start: { date: '1986-09-01' }, week: 10 })).toEqual(['a date needs a week of 7 days, not 10'])
    expect(problems({}, { from: '1986-09-01' })).toEqual(['this calendar has no dates: give its start a date'])
    expect(problems({ start: { date: '1986-09-01' } }, {})).toEqual(['calendar/date needs on, from or until'])
    expect(problems({ start: { date: '1986-09-01' } }, { until: 'Christmas' })).toEqual(['"Christmas" is no date: write it as 1986-09-01'])
  })
})

describe('the journal’s dates', () => {
  it('are the day and period an entry was written in, in the words the calendar has now', () => {
    const journal: Content['journal'] = [{ id: 'rain', text: 'It rained.' }]
    const game = load({ start: { date: '1986-09-01' } }, { journal }).game
    const first = run(startingState(game), game, { journal: 'rain' })
    const state = run(first, game, { 'calendar/set': { day: 2 } }, { journal: 'rain' })
    expect(state.journal.written[0]!.moment).toEqual({ day: 1, period: 'morning' })
    expect(view(state, game).journal.entries.map((entry) => entry.when)).toEqual(['Tuesday morning · 2 September 1986', 'Monday morning · 1 September 1986'])
    // The same save in a calendar without the date.
    const plain = load({}, { journal }).game
    expect(view(state, plain).journal.entries.at(-1)!.when).toBe('Day 1 · Monday morning')
  })

  it('are not made up for a moment another plugin wrote', () => {
    const game = load({}, { journal: [{ id: 'rain', text: 'It rained.' }] }).game
    const state = startingState(game)
    const other = { ...state, journal: { written: [{ n: 1, entry: 'rain', turn: 4, moment: { tide: 'high' } }], dropped: {} } }
    expect(view(other, game).journal.entries[0]!.when).toBe('Turn 5')
  })
})
