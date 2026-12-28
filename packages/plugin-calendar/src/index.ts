/**
 * A calendar: the periods of a day, the days of a week, a bed to go to and a
 * curfew to keep, and what a turn is in this game — a period, a day or a week.
 *
 * The engine's only clock is the turn. This plugin keeps a day and a period
 * of its own, moves them on whenever a turn ends, and ends turns itself when
 * content passes time with `{ 'calendar/pass': n }`.
 */
import {
  amountOf,
  callOf,
  holds,
  inRange,
  stringOf,
  type Amount,
  type CommandRef,
  type Condition,
  type Effect,
  type EffectRef,
  type GameState,
  type Range,
} from '@ifloom/engine'
import {
  arg,
  defineCalls,
  definePlugin,
  type CommandsOf,
  type ConditionsOf,
  type ContentStep,
  type DefinedPlugin,
  type EffectsOf,
  type PluginContext,
  type PluginProblem,
} from '@ifloom/engine/plugin'
import { SHAPES } from './shapes.ts'

/** A period of the day, one entry of `CalendarOptions.periods`. A bare string in `periods` is a period with only an id. */
export type PeriodDef = {
  /** The period's id, such as `'morning'`. */
  id: string
  /** The period's name as the player reads it. The id if left out. */
  label?: string
}

/** Settings for `calendar()`. Every field is optional and has the default its comment gives. */
export type CalendarOptions = {
  /** The periods of a day, in order. Morning, afternoon, evening, night and late if left out. */
  periods?: (string | PeriodDef)[]
  /** The number of days in a week. 7 if left out. */
  week?: number
  /** The days of the week that are the weekend, counting from 0. The last two days of the week if left out. */
  weekend?: number[]
  /**
   * The length of a turn, one `'period'`, one `'day'` or one `'week'`. `'day'` if left out.
   *
   * Passing time ends a turn at each boundary it crosses, and a turn ended any other way moves the clock to the start
   * of the next. With `false`, the clock and the turn run independently.
   */
  turn?: 'period' | 'day' | 'week' | false
  /**
   * The day and period a new game starts at. Days count from 1, so day 1 and the first period if left out.
   *
   * `date` is day 1's real date, written `'1986-09-01'`. Weekdays then follow it, and the clock says the date.
   */
  start?: { day?: number; period?: string; date?: string }
  /**
   * The settings of the `calendar/sleep` command. `false` leaves the command out.
   *
   * `from` lists the periods the player can sleep from, the last three if left out. `wake` is the period the player
   * wakes in the next day, the first if left out.
   */
  sleep?: { from?: string[]; wake?: string } | false
  /**
   * The curfew's condition. While it holds, the calendar warns against passing time over the end of the day, and the
   * engine refuses that command so the player goes to bed instead.
   *
   * The curfew always binds if left out, and never with `false`.
   */
  curfew?: Condition | false
}

/** The clock a save keeps for the calendar. The plugin reads the periods and the week from its options, so the save keeps only the day and period. */
export type CalendarState = {
  /** The day, counting from 1 as the player does. */
  day: number
  /** The id of the period the clock is in. */
  period: string
}

/** The calendar as the player sees it, in `view.plugins.calendar`. Its `label` is the line a UI's clock shows. */
export type CalendarView = {
  /** The day, counting from 1 as the player does. */
  day: number
  /** The weekday's name, such as `'Wednesday'`. In a week of other than 7 days, it reads "Day 3 of the week". */
  weekday: string
  /** The weekday's position in the week, counting from 0. */
  weekdayIndex: number
  /** The period's id, such as `'morning'`. */
  period: string
  /** The period's name as the player reads it, such as `'Morning'`. */
  periodLabel: string
  /** The day's date, such as `'1986-09-03'`. Null when the calendar has no start date. */
  date: string | null
  /** The date as the player reads it, such as `'3 September 1986'`, from the `calendar/date` string. Null with no start date. */
  dateLabel: string | null
  /** The calendar's whole line, such as "Day 3 · Wednesday morning", from the `calendar/label` string. */
  label: string
  /** True in the day's last period, with no scene open, while the curfew binds. A UI can offer bed then. */
  curfew: boolean
}

/**
 * What content writes for each of the plugin's calls (from `CALLS`), its
 * queries' answers and its view, so a call with a misspelled argument fails
 * to compile.
 */
declare module '@ifloom/engine' {
  interface ConditionRegistry extends ConditionsOf<typeof CALLS> {}
  interface EffectRegistry extends EffectsOf<typeof CALLS> {}
  interface CommandRegistry extends CommandsOf<typeof CALLS> {}
  interface QueryRegistry {
    /** Returns the calendar's day, from 1, and its period. */
    'calendar/now': () => { day: number; period: string }
    /** Returns the calendar's periods, in order. */
    'calendar/periods': () => string[]
    /** Returns true at a time the player could go to bed. */
    'calendar/bedtime': () => boolean
    /** Returns the calendar's whole line for a day, from 1, and a period, or for now. A past entry in a list is dated with it. */
    'calendar/label': (args?: { day?: number; period?: string }) => string
  }
  interface ViewRegistry {
    calendar: CalendarView
  }
}

const ID = 'calendar'

/** The plugin's calls, and what each takes. */
const CALLS = defineCalls(ID, {
  conditions: {
    /** In one of these periods: `{ period: ['morning', 'afternoon'] }`. */
    period: { period: arg.strings() },
    /** On one of these days of the week, from 0: `{ day: [0, 1, 2, 3, 4] }`. */
    weekday: { day: arg.numbers() },
    /** At the weekend. */
    weekend: {},
    /** The day, from 1, in a range: `{ gte: 7 }`. */
    day: { ...arg.bounds },
    /** The curfew binds right now. */
    curfew: {},
    /** On a date, or from one until another, both included: `{ from: '1986-12-01', until: '1986-12-24' }`. */
    date: { on: arg.string().optional(), from: arg.string().optional(), until: arg.string().optional() },
    /** Earlier than a moment: `{ day: 2, period: 'evening' }`, the day from 1 and its first period if left out. */
    before: { day: arg.amount(), period: arg.string().optional() },
    /** At or after a moment: `{ day: 2, period: 'evening' }`, the day from 1 and its first period if left out. */
    after: { day: arg.amount(), period: arg.string().optional() },
  },
  effects: {
    /** Time goes by that many periods, or one with no `by`. */
    pass: { by: arg.number().optional(1) },
    /** Put the clock somewhere. Ends no turn. */
    set: { day: arg.number().optional(), period: arg.string().optional() },
    /** Time goes by to the next day's waking period, as the sleep command passes it. */
    wake: {},
    /** Time goes by until it's this period, none if it already is: `{ period: 'evening' }`. */
    until: { period: arg.string() },
  },
  commands: {
    /** Go to bed. */
    sleep: {},
  },
  values: {
    /** The day, from 1. */
    day: {},
    /** The periods since day 1 began. */
    moment: {},
    /** The day of the week's name. */
    weekday: {},
    /** The period's name. */
    period: {},
    /** The date, as the `calendar/date` string writes it. */
    date: {},
    /** The month's name. */
    month: {},
    /** The year. */
    year: {},
  },
})
const DEFAULT_PERIODS: PeriodDef[] = [{ id: 'morning' }, { id: 'afternoon' }, { id: 'evening' }, { id: 'night' }, { id: 'late' }]
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAY_MS = 24 * 60 * 60 * 1000

/** A date, `'1986-09-01'`, as midnight in UTC, so a player's time zone changes nothing. Undefined when it isn't one. */
function midnight(date: unknown): number | undefined {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined
  const at = Date.parse(`${date}T00:00:00Z`)
  // `1987-02-30` reads as a day in March in some engines, and as nothing in others.
  return Number.isFinite(at) && isoOf(at) === date ? at : undefined
}
const isoOf = (at: number): string => new Date(at).toISOString().slice(0, 10)

/** The periods a `calendar/wake` and a `calendar/until` pass from a clock that many periods into the day. */
type Toward = { wake: (at: number) => number; until: (at: number, period: string) => number }

/**
 * How many periods of time the effects pass, in total, from a clock `at` that many periods into the day. A
 * `calendar/wake` or `calendar/until` passes from wherever the effects before it left the clock, and counts only when
 * `toward` is given.
 */
function passed(effects: readonly Effect[], at = 0, toward?: Toward): number {
  return effects.reduce((sum, effect) => {
    const call = callOf(effect)
    if (call?.name === CALLS.effects.pass.call) return sum + periodsIn(CALLS.effects.pass.read(call.with).by)
    if (call?.name === CALLS.effects.wake.call && toward) return sum + toward.wake(at + sum)
    if (call?.name === CALLS.effects.until.call && toward) return sum + toward.until(at + sum, CALLS.effects.until.read(call.with).period)
    return sum
  }, 0)
}

/** How many whole periods `by` passes: none for less than one. */
function periodsIn(by: number): number {
  return Math.max(0, Math.floor(by))
}

/** The calls that name a day. */
const DAY_CALLS: readonly string[] = ['calendar/day', 'calendar/before', 'calendar/after', 'calendar/set']
/** The arguments of those that are a day: a moment's `day`, or the bounds of a range of them. */
const DAY_ARGS: readonly string[] = ['day', 'gte', 'gt', 'lte', 'lt']

/** Content version 1 counted days from 0, so each day a pack writes as a number goes up by one. */
const daysFromOne: ContentStep = (pack, tools) =>
  tools.calls(pack, (call) => {
    if (!DAY_CALLS.includes(call.name) || typeof call.with !== 'object' || call.with === null) return call
    const args = Object.entries(call.with).map(([key, value]) => [key, DAY_ARGS.includes(key) && typeof value === 'number' ? value + 1 : value])
    return { name: call.name, with: Object.fromEntries(args) }
  })

/** Build a calendar. List it before other plugins, so theirs see the new day when a turn ends. */
function calendarPlugin(options: CalendarOptions = {}): DefinedPlugin<CalendarState, CalendarView> {
  const periods = (options.periods ?? DEFAULT_PERIODS).map((entry) => (typeof entry === 'string' ? { id: entry } : entry))
  const ids = periods.map((entry) => entry.id)
  const P = ids.length
  const week = options.week ?? 7
  const weekend = options.weekend ?? [week - 2, week - 1].filter((day) => day >= 0)
  const turn = options.turn ?? 'day'
  const startDay = options.start?.day ?? 1
  /** Day 1's date, when the calendar has one it can use: a week of another length has no real weekdays. */
  const dayOne = week === 7 ? midnight(options.start?.date) : undefined
  const sleep = options.sleep === false ? null : { from: options.sleep?.from ?? ids.slice(-3), wake: options.sleep?.wake ?? ids[0] }
  // The period the `calendar/wake` effect passes to, which a calendar with no sleep still has.
  const wakePeriod = sleep?.wake ?? ids[0]
  const curfew = options.curfew

  const index = (period: string) => Math.max(0, ids.indexOf(period))
  /** The clock as one count of periods since day 1 began. */
  const absolute = (clock: CalendarState) => (clock.day - 1) * P + index(clock.period)
  const fromAbsolute = (n: number): CalendarState => ({ day: Math.floor(n / P) + 1, period: ids[((n % P) + P) % P] })
  /** Which turn-unit a moment falls in: its period, its day, or its week counted from the start. */
  const unit = (n: number) => (turn === 'period' ? n : turn === 'day' ? Math.floor(n / P) : Math.floor((Math.floor(n / P) + 1 - startDay) / week))
  // 1 January 1970 was a Thursday, 3 days after a Monday.
  const firstWeekday = dayOne === undefined ? 0 : dayOne / DAY_MS + 3
  /** The day's place in the week, from 0. Day 1 is the first day of a week, or with a start date its real one. */
  const weekdayIndex = (day: number) => (((firstWeekday + day - 1) % week) + week) % week
  /** A day's date, as midnight in UTC. */
  const dateOf = (day: number) => (dayOne === undefined ? undefined : dayOne + (day - 1) * DAY_MS)
  /** The first day of the week-long turn a day is in. */
  const weekStart = (day: number) => startDay + Math.floor((day - startDay) / week) * week
  const curfewBinds = (state: GameState, context: PluginContext<CalendarState>) =>
    curfew === false ? false : curfew === undefined ? true : holds(state, context.game, curfew)

  /** Move the clock on by n periods, ending a turn at every boundary crossed. */
  function pass(state: GameState, n: number, context: PluginContext<CalendarState>): GameState {
    const from = absolute(context.slice)
    const target = from + n
    const turns = turn === false ? 0 : unit(target) - unit(from)
    const after = turns > 0 ? context.apply([{ turn: { by: turns } }], state) : state
    // The turns moved the clock to the start of each new unit; it lands exactly where it was sent.
    return context.set(fromAbsolute(target), after)
  }

  /** Periods from now to the next day's waking period. */
  const untilMorning = (clock: CalendarState) => (sleep ? untilWake(index(clock.period)) : 0)
  /** Periods from a period of the day, by its place, to the next day's waking period. */
  const untilWake = (at: number) => P - (((at % P) + P) % P) + index(wakePeriod)
  // To the next time it's `period`, none if it already is. A period the calendar lacks passes none.
  const untilPeriod = (at: number, period: string) => (ids.includes(period) ? (((index(period) - at) % P) + P) % P : 0)
  const toward: Toward = { wake: untilWake, until: untilPeriod }
  /** A moment, `{ day, period }`, as one count of periods; a period the calendar lacks is the day's first. */
  const moment = (day: number, period: string | undefined) => absolute({ day: Math.floor(day), period: period ?? ids[0] })

  const strings: Record<string, string> = {
    tooEarly: 'Too early.',
    pastDawn: 'That would run past dawn.',
    until: 'until {period}',
    tomorrow: 'until tomorrow {period}',
    later: 'until {weekday} {period}',
    label: dayOne === undefined ? 'Day {day} · {weekday} {period}' : turn === 'week' ? 'Week of {week}' : '{weekday} {period} · {date}',
  }
  if (dayOne !== undefined) {
    strings.date = '{dayOfMonth} {month} {year}'
    strings.laterDate = 'until {date}'
    MONTHS.forEach((month, n) => (strings[`month.${n + 1}`] = month))
  }
  for (const period of periods) strings[`period.${period.id}`] = period.label ?? period.id
  for (let n = 0; n < week; n += 1) strings[`weekday.${n}`] = week === 7 ? WEEKDAYS[n] : `Day ${n + 1} of the week`

  /** A day's date in words, whole and in parts. Each is empty for a calendar with no start date. */
  const dateWords = (context: PluginContext<CalendarState>, day: number) => {
    const at = dateOf(day)
    if (at === undefined) return { date: '', dayOfMonth: '', month: '', year: '' }
    const on = new Date(at)
    const parts = { dayOfMonth: on.getUTCDate(), month: stringOf(context.game, `${ID}/month.${on.getUTCMonth() + 1}`), year: on.getUTCFullYear() }
    return { ...parts, date: stringOf(context.game, `${ID}/date`, parts) }
  }

  const words = (context: PluginContext<CalendarState>, clock: CalendarState) => ({
    ...dateWords(context, clock.day),
    week: dateWords(context, weekStart(clock.day)).date,
    day: clock.day,
    weekday: stringOf(context.game, `${ID}/weekday.${weekdayIndex(clock.day)}`),
    period: stringOf(context.game, `${ID}/period.${clock.period}`),
  })

  /** The calendar's line for a day and a period, each now's when it isn't one the calendar has. */
  const lineAt = (day: unknown, period: unknown, context: PluginContext<CalendarState>): string =>
    stringOf(
      context.game,
      `${ID}/label`,
      words(context, {
        day: typeof day === 'number' && day >= 1 ? Math.floor(day) : context.slice.day,
        period: typeof period === 'string' && ids.includes(period) ? period : context.slice.period,
      }),
    )

  return definePlugin<CalendarState, CalendarView, typeof CALLS>({
    id: ID,
    version: 2,
    shapes: SHAPES,
    migrations: {
      // Version 1 counted days from 0.
      1: (old) => {
        const clock = old as CalendarState
        return { ...clock, day: clock.day + 1 }
      },
    },
    contentVersion: 2,
    contentMigrations: { 1: daysFromOne },
    calls: CALLS,
    strings,
    start: () => ({ day: startDay, period: options.start?.period ?? ids[0] }),
    conditions: {
      /** `{ 'calendar/period': { period: ['morning', 'afternoon'] } }`. */
      period: (_state, { period }, { slice }) => period.includes(slice.period),
      /** `{ 'calendar/weekday': { day: [0, 1, 2, 3, 4] } }`: Monday to Friday, in a seven-day week. */
      weekday: (_state, { day }, { slice }) => day.includes(weekdayIndex(slice.day)),
      /** `{ 'calendar/weekend': true }`. */
      weekend: (_state, _args, { slice }) => weekend.includes(weekdayIndex(slice.day)),
      /** `{ 'calendar/day': { gte: 7 } }`: the day, from 1, in a range. */
      day: (state, range, { slice, game }) => inRange(state, game, slice.day, range),
      /** `{ 'calendar/curfew': true }`: the curfew binds right now. */
      curfew: (state, _args, context) => curfewBinds(state, context),
      /** `{ 'calendar/before': { day: 2, period: 'evening' } }`: the clock is earlier than that moment. */
      before: (state, { day, period }, { slice, game }) => absolute(slice) < moment(amountOf(state, game, day), period),
      /** `{ 'calendar/after': { day: 2, period: 'evening' } }`: the clock is at that moment or later. */
      after: (state, { day, period }, { slice, game }) => absolute(slice) >= moment(amountOf(state, game, day), period),
      /** `{ 'calendar/date': { from: '1986-12-01', until: '1986-12-24' } }`: the date is in there, both ends included. */
      date: (_state, { on, from, until }, { slice }) => {
        const now = dateOf(slice.day)
        if (now === undefined || (on === undefined && from === undefined && until === undefined)) return false
        // A date that isn't one holds nothing, and the content checker reports it.
        const is = (date: string | undefined, holds: (at: number) => boolean) => {
          const at = midnight(date)
          return date === undefined || (at !== undefined && holds(at))
        }
        return is(on, (at) => now === at) && is(from, (at) => now >= at) && is(until, (at) => now <= at)
      },
    },
    effects: {
      /** `{ 'calendar/pass': { by: 2 } }`: time goes by that many periods, or one with no `by`. */
      pass: (state, { by }, context) => pass(state, periodsIn(by), context),
      /** `{ 'calendar/set': { day, period } }`: put the clock somewhere. Ends no turn. */
      // A period the calendar does not have leaves the period as it was.
      set: (_state, { day, period }, { slice, set }) =>
        set({
          day: day === undefined ? slice.day : Math.max(1, Math.floor(day)),
          period: period !== undefined && ids.includes(period) ? period : slice.period,
        }),
      /** `{ 'calendar/wake': {} }`: time goes by to the next day's waking period, as the sleep command passes it. */
      wake: (state, _args, context) => pass(state, untilWake(index(context.slice.period)), context),
      /** `{ 'calendar/until': { period: 'evening' } }`: time goes by until it's that period, none if it already is. */
      until: (state, { period }, context) => pass(state, untilPeriod(index(context.slice.period), period), context),
    },
    commands: {
      sleep: {
        whyNot: (state, _args, { slice, game }) => {
          // A calendar with `sleep: false` has no bed: there is no such thing to do.
          if (!sleep) return stringOf(game, 'noSuchAction')
          if (state.sceneId) return stringOf(game, 'finishFirst')
          return sleep.from.includes(slice.period) ? undefined : stringOf(game, `${ID}/tooEarly`)
        },
        run: (state, _args, context) => (sleep ? pass(state, untilMorning(context.slice), context) : state),
        effectsOf: (_state, _args, { slice }) => (sleep ? [CALLS.effects.pass({ by: untilMorning(slice) })] : []),
      },
    },
    queries: {
      now: (_state, _args, { slice }) => ({ ...slice }),
      periods: () => [...ids],
      /** Is it a time the player could go to bed? */
      bedtime: (_state, _args, { slice }) => Boolean(sleep?.from.includes(slice.period)),
      /** The calendar's line, as the view's `label` is now, for any day and period. */
      label: (_state, { day, period }, context) => lineAt(day, period, context),
    },
    values: {
      day: (_state, _args, { slice }) => slice.day,
      /** The whole clock as one number: the periods since day 1 began, for a moment set in play to compare with. */
      moment: (_state, _args, { slice }) => absolute(slice),
      weekday: (_state, _args, context) => words(context, context.slice).weekday,
      period: (_state, _args, context) => words(context, context.slice).period,
      date: (_state, _args, context) => dateWords(context, context.slice.day).date,
      month: (_state, _args, context) => dateWords(context, context.slice.day).month,
      year: (_state, _args, context) => dateWords(context, context.slice.day).year,
    },
    // A turn ended by anything else moves the clock to the start of the next one.
    onTurn: (state, { slice, set }) => {
      if (turn === false) return state
      const now = absolute(slice)
      if (turn === 'period') return set(fromAbsolute(now + 1))
      if (turn === 'day') return set({ day: slice.day + 1, period: ids[0] })
      return set({ day: weekStart(slice.day) + week, period: ids[0] })
    },
    guard: (state, { command, effects }, context) => {
      // Sleep is the way past dawn, not something to be warned off.
      if (command.type === 'custom' && command.name === CALLS.commands.sleep.call) return undefined
      const n = passed(effects)
      if (n <= 0 || index(context.slice.period) + n < P) return undefined
      return curfewBinds(state, context) ? { reason: stringOf(context.game, `${ID}/pastDawn`), soft: true } : undefined
    },
    price: (_state, { effects }, context) => {
      const n = passed(effects, index(context.slice.period), toward)
      if (n <= 0) return undefined
      const after = fromAbsolute(absolute(context.slice) + n)
      const { weekday, period, date } = words(context, after)
      const days = after.day - context.slice.day
      // A weekday a week or more off is another week's, so with dates it says which.
      if (date && days >= week) return [stringOf(context.game, `${ID}/laterDate`, { date, weekday, period })]
      return [stringOf(context.game, days === 0 ? `${ID}/until` : days === 1 ? `${ID}/tomorrow` : `${ID}/later`, { weekday, period })]
    },
    label: (_state, context) => stringOf(context.game, `${ID}/label`, words(context, context.slice)),
    moment: (_state, { slice }) => ({ day: slice.day, period: slice.period }),
    // A save from before the game had a calendar has moments that aren't its own.
    momentLabel: (_state, { day, period }, context) => (typeof day === 'number' ? lineAt(day, period, context) : undefined),
    view: (state, context): CalendarView => {
      const { slice } = context
      const shown = words(context, slice)
      const at = dateOf(slice.day)
      return {
        day: shown.day,
        weekday: shown.weekday,
        weekdayIndex: weekdayIndex(slice.day),
        period: slice.period,
        periodLabel: shown.period,
        date: at === undefined ? null : isoOf(at),
        dateLabel: shown.date || null,
        label: stringOf(context.game, `${ID}/label`, shown),
        curfew: curfewBinds(state, context) && !state.sceneId && index(slice.period) === P - 1,
      }
    },
    references: {
      // A calendar with `sleep: false` has no sleep command, so content that names one is wrong.
      calls: (table, name, args) => {
        if (!sleep && table === 'commands' && name === 'sleep') return [{ problem: 'this calendar has no sleep (sleep: false), so no calendar/sleep' }]
        // A moment names a period of this calendar's.
        const period =
          (table === 'conditions' && (name === 'before' || name === 'after')) || (table === 'effects' && name === 'until') ? args.period : undefined
        const day = DAY_CALLS.includes(`${ID}/${name}`) ? args.day : undefined
        const dates = table === 'conditions' && name === 'date' ? [args.on, args.from, args.until].filter((date) => date !== undefined) : undefined
        return [
          ...(dates && dayOne === undefined ? [{ problem: 'this calendar has no dates: give its start a date' }] : []),
          ...(dates && !dates.length ? [{ problem: 'calendar/date needs on, from or until' }] : []),
          ...(dates ?? []).flatMap((date) =>
            typeof date === 'string' && midnight(date) === undefined ? [{ problem: `"${date}" is no date: write it as 1986-09-01` }] : [],
          ),
          ...(typeof args.from === 'string' && typeof args.until === 'string' && (midnight(args.from) ?? 0) > (midnight(args.until) ?? Infinity)
            ? [{ problem: `no date is from ${args.from} until ${args.until}: until is the later one` }]
            : []),
          ...(typeof day === 'number' && day < 1 ? [{ problem: `no day ${day}: days count from 1` }] : []),
          ...(typeof period === 'string' && !ids.includes(period) ? [{ problem: `no period called "${period}"` }] : []),
        ]
      },
      content: () => (curfew ? [{ list: 'options', id: 'curfew', refs: [{ when: curfew }] }] : []),
    },
    check: () => {
      const problems: PluginProblem[] = []
      const say = (id: string, what: string) => problems.push({ list: 'options', id, what })
      if (!P) say('periods', 'a calendar needs at least one period')
      if (new Set(ids).size !== P) say('periods', 'two periods share an id')
      const known = (id: string | undefined, where: string) => {
        if (id !== undefined && !ids.includes(id)) say(where, `no period called "${id}"`)
      }
      if (!(startDay >= 1)) say('start', 'days count from 1')
      known(options.start?.period, 'start')
      const { date } = options.start ?? {}
      if (date !== undefined && midnight(date) === undefined) say('start', `"${date}" is no date: write it as 1986-09-01`)
      else if (date !== undefined && week !== 7) say('start', `a date needs a week of 7 days, not ${week}`)
      if (sleep) {
        known(sleep.wake, 'sleep')
        for (const id of sleep.from) known(id, 'sleep')
      }
      for (const day of weekend) if (day < 0 || day >= week) say('weekend', `no day ${day} in a week of ${week}`)
      return problems
    },
  })
}

/** The command that goes to bed. */
const sleep = (): CommandRef => CALLS.commands.sleep()
/** Time going by: `n` periods. */
const pass = (n = 1): EffectRef => CALLS.effects.pass({ by: n })
/** True in any of these periods. */
const period = (...ids: string[]): Condition => CALLS.conditions.period({ period: ids })
/** True on any of these days of the week, from 0. */
const weekday = (...days: number[]): Condition => CALLS.conditions.weekday({ day: days })
/** True at the weekend. */
const weekend = (): Condition => CALLS.conditions.weekend()
/** The day, from 1, in a range: `calendar.day({ gte: 7 })`. */
const day = (range: Range): Condition => CALLS.conditions.day(range)
/** Earlier than a moment: `calendar.before(2, 'evening')`. */
const before = (onDay: Amount, period?: string): Condition => CALLS.conditions.before(period === undefined ? { day: onDay } : { day: onDay, period })
/** At or after a moment: `calendar.after(2, 'evening')`. */
const after = (onDay: Amount, period?: string): Condition => CALLS.conditions.after(period === undefined ? { day: onDay } : { day: onDay, period })
/** On a date, or between two, both included: `calendar.date({ from: '1986-12-01' })`. */
const date = (when: { on?: string; from?: string; until?: string }): Condition => CALLS.conditions.date(when)
/** Time going by to the next day's waking period. */
const wake = (): EffectRef => CALLS.effects.wake()
/** Time going by until it's this period: `calendar.until('evening')`. */
const until = (period: string): EffectRef => CALLS.effects.until({ period })

/**
 * Returns the calendar plugin, for the game's `plugins`. List it before other plugins, so their hooks see the new day
 * when a turn ends.
 *
 * Its helpers write its calls, such as `calendar.sleep()` and `calendar.day({ gte: 3 })`.
 */
export const calendar = Object.assign(calendarPlugin, {
  /** Returns the `calendar/sleep` command, which passes time to the waking period of the next day. */
  sleep,
  /** Returns the `calendar/pass` effect, which moves the clock on `n` periods (1 if left out). */
  pass,
  /** Returns the `calendar/period` condition, which holds in any of the periods named. */
  period,
  /** Returns the `calendar/weekday` condition, which holds on any of the days of the week named, counting from 0. */
  weekday,
  /** Returns the `calendar/weekend` condition, which holds on a day in `CalendarOptions.weekend`. */
  weekend,
  /** Returns the `calendar/day` condition, which holds while the day, counting from 1, is in the range. */
  day,
  /** Returns the `calendar/before` condition, which holds while the clock is earlier than the day (from 1) and period, the day's first if left out. */
  before,
  /** Returns the `calendar/after` condition, which holds once the clock is at or past the day (from 1) and period, the day's first if left out. */
  after,
  /**
   * Returns the `calendar/date` condition, which holds `on` a date, or `from` one `until` another, both included. Each
   * is written as `'1986-12-24'`, and the calendar needs a start date.
   */
  date,
  /** Returns the `calendar/wake` effect, which passes time to the next day's waking period, as `calendar.sleep()` does, for a choice's effects. */
  wake,
  /** Returns the `calendar/until` effect, which passes time until it's this period, none if it already is, such as `calendar.until('evening')`. */
  until,
})
