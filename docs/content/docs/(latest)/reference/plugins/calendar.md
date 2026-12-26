---
title: "Calendar"
description: "The calendar plugin gives a game days, weekdays and periods of the day, a bed and a curfew, and sets how long a turn is."
---
`@ifloom/plugin-calendar` gives a game days, weekdays and periods of the day, a bed to go to and an optional curfew. It also sets how long a [turn](/docs/reference/state#turn) is: one period, one day or one week. The calendar needs no other plugin, and the [places](/docs/reference/plugins/places) and [cast](/docs/reference/plugins/cast) plugins read its conditions for opening hours and schedules. [Turns and time](/docs/explanation/turns-and-time#the-calendar-makes-a-turn-a-period-a-day-or-a-week) explains how the calendar's clock and the engine's turn keep step, [Add a plugin](/docs/how-to/add-a-plugin) installs it, and [Set up days and times of day](/docs/how-to/set-up-the-clock) builds a day with it.

In the showcase: `examples/showcase/src/game.ts`, which lists `calendar({ start: { day: 1, period: 'night' } })` first among its plugins.

```ts
import { calendar, type CalendarOptions, type CalendarState, type CalendarView, type PeriodDef } from '@ifloom/plugin-calendar'
```

## calendar

The plugin's factory, which returns the plugin with the id `calendar`. Every field of its result is in [`calendar`](/docs/api/plugin-calendar#calendar), and its helpers are listed under [Functions](#functions).

With no options, a day has five periods, a week has seven days, a turn is a day, and a new game starts on day 1 in the morning. List the calendar first in the game's `plugins`. The engine runs plugins' `onTurn` hooks in the order `plugins` lists them, and the calendar's hook moves the clock, so plugins listed after it see the new day.

The calendar's `onTurn` hook runs on every turn, however the turn ended. It moves the clock to the start of the next unit of [`turn`](#calendaroptions): the next period, the first period of the next day, or the first period of the next week counted from `start.day`. With `turn: false` the clock stays put. The game's [`rules.onTurn`](/docs/reference/rules#onturn) runs before every plugin's `onTurn`, so it sees the clock as the turn ended, and [`rules.onTurnDone`](/docs/reference/rules#onturndone) sees the new day.

`read` and `write` on the plugin come from [`DefinedPlugin`](/docs/reference/plugin-api#definedplugin). `write` puts the clock somewhere without ending a turn, for tests and tools.

```ts
import { loadGame, startingState, type Content } from '@ifloom/engine'
import { calendar } from '@ifloom/plugin-calendar'

declare const town: Content

const clock = calendar()
const { game } = loadGame([town], { id: 'small-town', title: 'Small Town', plugins: [clock] })

clock.read(startingState(game), game) // { day: 1, period: 'morning' }
```

### CalendarOptions

The calendar's settings, all optional. Every field is in [`CalendarOptions`](/docs/api/plugin-calendar#calendaroptions). The options are code, so a mod can't change them.

| Field | Meaning |
|---|---|
| `turn` | The length of a turn, `'period'`, `'day'` or `'week'`, and `'day'` if left out. A `week` turn starts each time the clock enters a new block of `week` days counted from `start.day`. With `false`, passing time ends no turn and a turn ends without moving the clock. |
| `sleep` | The settings of the [`calendar/sleep`](#calendarsleep) command. `from` lists the periods the player can go to bed in, the last three if left out, and `wake` is the period the next day starts in, the first if left out. With `false`, the calendar has no sleep command. |
| `curfew` | A [condition](/docs/reference/conditions). While it holds, the calendar refuses a command that would pass time over the end of the day (see [`calendar/pass`](#calendarpass)). The curfew always binds if left out, and never with `false`. |
| `weekend` | The days of the week that are the weekend, counting from 0, and the last two days of the week if left out. |

A curfew the player can lift reads a kv key:

```ts
import { calendar } from '@ifloom/plugin-calendar'

export const clock = calendar({ turn: 'week', curfew: { kv: 'nightOwl', is: false } })
```

### Dates

`start.date` gives day 1 a real date, written year first as `'1986-09-01'`. The clock then says it, and the weekday is the date's own, so a game that starts on 3 September 1986 starts on a Wednesday:

```ts
import { calendar } from '@ifloom/plugin-calendar'

export const clock = calendar({ start: { date: '1986-09-03' } }) // "Wednesday morning · 3 September 1986"
export const weekly = calendar({ start: { date: '1986-09-01' }, turn: 'week' }) // "Week of 1 September 1986"
```

The save still keeps only the day, so a game can gain dates in an update and every save has them. Months have their real lengths, leap years included. The player's time zone changes nothing. Dates need a week of seven days, and without a `start.date` nothing about the calendar changes.

Content tests the date with [`calendar/date`](#calendardate), and prints it with [`{{calendar/date}}`](#values). A button that passes a week or more says the date it ends on, `until 8 September 1986`.

### PeriodDef

A period of the day, one entry of the `periods` option. Every field is in [`PeriodDef`](/docs/api/plugin-calendar#perioddef).

A bare string in `periods` is a period with only an id. The `label` is the default for the string `calendar/period.<id>`, so a game or a translation can still reword it (see [Strings](#strings)). Period ids are unique, and the calendar reports two that share one.

```ts
import { calendar } from '@ifloom/plugin-calendar'

export const clock = calendar({ periods: ['dawn', 'day', { id: 'dusk', label: 'after dark' }] })
```

## Conditions

Each condition is a [plugin call](/docs/reference/custom#plugincall), written by the helper beside it. A calendar condition works anywhere a condition goes, such as a block's `when`, a `blocked` entry, a lock or a character's schedule.

### calendar/period

Holds in one of the named periods.

```ts fragment
{ 'calendar/period': { period: ['evening', 'night'] } } // calendar.period('evening', 'night')
```

### calendar/weekday

Holds on one of the named days of the week, counting from 0. In a seven-day week, 0 is Monday.

```ts fragment
{ 'calendar/weekday': { day: [0, 1, 2, 3, 4] } } // calendar.weekday(0, 1, 2, 3, 4)
```

### calendar/weekend

Holds on one of the [`weekend`](#calendaroptions) days.

```ts fragment
{ 'calendar/weekend': true } // calendar.weekend()
```

### calendar/day

Holds while the day is in the [range](/docs/reference/common#range). Days count from 1 everywhere, as the player reads them, so `calendar.day({ gte: 7 })` holds from the day the header calls Day 7.

```ts fragment
{ 'calendar/day': { gte: 7 } } // calendar.day({ gte: 7 })
```

### calendar/curfew

Holds while the [curfew](#calendaroptions) binds. It has no helper.

```ts fragment
{ 'calendar/curfew': true }
```

### calendar/before

Holds while the clock is earlier than a moment: a `day`, counting from 1, and a `period` of that day, the day's first if left out. It compares the day and the period together, so `calendar.before(1, 'evening')` holds through day 1's afternoon and fails from its evening on. A `period` the calendar doesn't have, or a `day` before 1, is reported by the content checker.

```ts fragment
{ 'calendar/before': { day: 1, period: 'evening' } } // calendar.before(1, 'evening')
```

`day` is an [`Amount`](/docs/reference/amounts#amount), so it can be a day kept during play, as `calendar.before({ kv: 'backOn' })`, or today, as `calendar.before({ value: 'calendar/day' }, 'evening')`, for a [stretch of any day](/docs/how-to/set-up-the-clock#hold-for-a-stretch-of-the-day).

### calendar/after

Holds once the clock is at a moment or later, so it holds exactly when [`calendar/before`](#calendarbefore) on the same moment fails. `calendar.after(3)` holds from day 3's first period on.

```ts fragment
{ 'calendar/after': { day: 1, period: 'evening' } } // calendar.after(1, 'evening')
```

### calendar/date

Holds `on` one date, or `from` one `until` another, both included. Either end can be left out. It needs a calendar with a [start date](#dates).

```ts fragment
{ 'calendar/date': { on: '1986-12-25' } } // calendar.date({ on: '1986-12-25' })
{ 'calendar/date': { from: '1986-12-01', until: '1986-12-24' } } // calendar.date({ from: '1986-12-01', until: '1986-12-24' })
```

A date is written in full, year first, and isn't an [amount](/docs/reference/amounts). When a turn is a week, the clock is on the first day of each week as it begins, so give an event a span of days rather than `on` a single one.

The content checker reports a date that isn't one, such as 30 February, and a `calendar/date` in a game whose calendar has no start date.

## Effects

### calendar/pass

Passes that many periods, 1 if `by` is left out, and ends a turn at each boundary of [`turn`](#calendaroptions) it crosses. The calendar counts the boundaries, ends that many turns as one [`turn`](/docs/reference/effects#turn) effect with `by`, then puts the clock exactly where it was sent. A count that isn't a number, or is negative, passes nothing, and a fraction is rounded down.

```ts fragment
{ 'calendar/pass': { by: 2 } } // calendar.pass(2)
```

With the default `turn: 'day'` and five periods, a pass ends one turn for each new day it reaches:

- From day 1 in the morning, `calendar.pass(2)` lands on day 1 in the evening and ends no turn.
- From day 1 at night, `calendar.pass(4)` lands on day 2 in the evening and ends one turn.
- From day 2 in the evening, `calendar.pass(11)` lands on day 4 at night and ends two turns.

A button whose effects pass time carries a note in its [`price.notes`](/docs/reference/view#price) saying where the clock will be: `until evening` the same day, `until tomorrow morning` the next, and `until Wednesday afternoon` further on.

While the curfew binds, the calendar's [`guard`](/docs/reference/plugin-api#guard) refuses a command whose passes, from [`effectsOf`](/docs/reference/actions#effectsof), add up past the day's last period. The refusal is soft, `That would run past dawn.`, so the button stays pressable and carries the line as its `warning`, and the engine refuses it all the same. At night, `calendar.pass(1)` is allowed and `calendar.pass(3)` isn't. The guard never refuses [`calendar/sleep`](#calendarsleep) or [`calendar/wake`](#calendarwake), so an activity can [end in bed](/docs/how-to/set-up-the-clock#cut-an-activity-short-at-bedtime) when the day runs out.

A [lock with `effect`](/docs/reference/locks#lock) set to `'calendar/pass'` stops every command that passes time, bed included. It doesn't stop a `{ turn: true }` effect, and `effect: 'turn'` doesn't stop `calendar/pass`, because the turns a pass ends are applied inside it.

```ts
import type { Lock } from '@ifloom/engine/plugin'

export const locks: Lock[] = [{ when: { kv: 'ill' }, deny: ['*'], effect: 'calendar/pass', reason: 'You feel too ill.' }]
```

### calendar/set

Puts the clock on a day, a period or both, and ends no turn. A field left out stays as it is, and a period the calendar doesn't have leaves the period unchanged. It has no helper. The [debug](/docs/reference/plugins/debug) plugin's `debug/time` command sets the clock through it.

```ts fragment
{ 'calendar/set': { day: 3, period: 'evening' } }
```

### calendar/wake

Passes time to the [`wake`](#calendaroptions) period of the next day, as [`calendar/sleep`](#calendarsleep) does, and ends turns as [`calendar/pass`](#calendarpass) does. It's the effect a choice runs to send the player to bed, such as a night scene's last choice. It has no bedtime check, the curfew's guard never warns against it, and a button that runs it carries the price `until tomorrow morning`. A calendar built with `sleep: false` wakes in its first period.

```ts
import type { Choice } from '@ifloom/engine'
import { calendar } from '@ifloom/plugin-calendar'

export const turnIn: Choice = { id: 'sleep', label: 'Turn in for the night', effects: [{ scene: null }, calendar.wake()] }
```

### calendar/until

Passes time until it's the named period, and none if it already is, ending turns as [`calendar/pass`](#calendarpass) does. From the night, the next evening is tomorrow's. It suits an action that fills the time until something opens, and a journey that arrives in the morning wherever it set off from. A button that runs it carries its price, such as `until evening`, and the [content checker](/docs/reference/checks) reports a period the calendar doesn't have.

```ts
import type { ActionDef } from '@ifloom/engine'
import { calendar } from '@ifloom/plugin-calendar'

export const loiter: ActionDef = { id: 'loiter', label: 'Wait for the market to open', effects: [calendar.until('afternoon')] }
```

## Commands

### calendar/sleep

Goes to bed. It passes time to the [`wake`](#calendaroptions) period of the next day and ends turns as [`calendar/pass`](#calendarpass) does. Its [`effectsOf`](/docs/reference/plugin-api#effectsof) is that pass, so the bed button carries the price `until tomorrow morning`, and a lock on `calendar/pass` stops it too.

```ts fragment
{ 'calendar/sleep': true } // calendar.sleep()
```

The calendar refuses it, in this order:

1. With `There is no such thing to do.` ([`noSuchAction`](/docs/reference/strings#refusals)) when the calendar was built with `sleep: false`. The content checker also reports content that names it.
2. With `Finish this first.` ([`finishFirst`](/docs/reference/strings#refusals)) while a scene is open.
3. With `Too early.` (`calendar/tooEarly`) in a period that isn't in `sleep.from`.

A lock names the command `calendar/sleep`, or `calendar/*`.

## Queries

Other plugins ask these through their context's [`query`](/docs/reference/plugin-queries#query), and content can't. The calendar declares all four in its `QueryRegistry`, so they're typed in a game that imports it. A plugin that doesn't import it gives the answer's type, as in [Queries and partners](/docs/reference/plugin-queries#queries).

| Key | Meaning |
|---|---|
| `calendar/now` | The clock as a copy of [`CalendarState`](#calendarstate), `{ day, period }`. |
| `calendar/periods` | The period ids, in order. |
| `calendar/label` | The calendar's line for a day and a period, `{ day: 3, period: 'morning' }`, as the view's `label` is for now. Either one left out is now's, so with neither it's the line for now. |
| `calendar/bedtime` | `true` in a period [`calendar/sleep`](#calendarsleep) can be used from, and always `false` with `sleep: false`. |

A market-stall plugin shuts at night when the game has a calendar, and stays open when it hasn't:

```ts
import { definePlugin } from '@ifloom/engine/plugin'

export const stall = definePlugin<{ stock: number }>({
  id: 'stall',
  version: 1,
  start: () => ({ stock: 5 }),
  conditions: {
    open: (_state, _args, { query }) => {
      const now = query<{ day: number; period: string }>('calendar/now')
      return now ? now.period !== 'night' && now.period !== 'late' : true
    },
  },
})
```

## Values

Prose prints these as tokens.

| Key | Meaning |
|---|---|
| `{{calendar/day}}` | The day, from 1. |
| `{{calendar/moment}}` | The whole clock as one number, the periods since day 1 began. |
| `{{calendar/weekday}}` | The weekday's name, such as `Monday`. |
| `{{calendar/period}}` | The period's word, such as `morning`, or its [`label`](#perioddef). |
| `{{calendar/date}}` | The date, such as `3 September 1986`. It and the two below are empty with no [start date](#dates). |
| `{{calendar/month}}` | The month's name. |
| `{{calendar/year}}` | The year. |

On a new game, `Day {{calendar/day}}, a {{calendar/weekday}} {{calendar/period}}.` prints `Day 1, a Monday morning.`

`calendar/moment` is for a deadline set during play. An effect keeps the moment it falls due in a kv key, and a [`value`](/docs/reference/conditions#value) condition compares the clock with it. This order is ready three periods after the player places it:

```ts
import type { ActionDef, TriggerDef } from '@ifloom/engine'

export const order: ActionDef = {
  id: 'order-cake',
  label: 'Order a cake',
  effects: [{ kv: 'cakeDue', to: { value: 'calendar/moment' } }, { kv: 'cakeDue', by: 3 }],
}

export const ready: TriggerDef = {
  id: 'cake-ready',
  when: { all: [{ kv: 'cakeDue' }, { value: 'calendar/moment', gte: { kv: 'cakeDue' } }] },
  effects: [{ notify: 'Your cake is ready' }],
}
```

## State

### CalendarState

The clock a save keeps at `state.plugins.calendar`, the day from 1 and the period's id. Every field is in [`CalendarState`](/docs/api/plugin-calendar#calendarstate).

The save keeps only the clock, and the calendar reads its periods and week from its options. A UI reads [`CalendarView`](#calendarview) instead.

## View

### CalendarView

The calendar as the player sees it, in `view.plugins.calendar`. Every field is in [`CalendarView`](/docs/api/plugin-calendar#calendarview).

`label` is the whole line, `Day 3 · Wednesday morning`, from the `calendar/label` string. `date` is the day's [date](#dates) as `'1986-09-03'` and `dateLabel` its words, both `null` with no start date. `curfew` is `true` in the day's last period while the curfew binds and no scene is open, which is a UI's cue to offer bed.

The calendar's [`label`](/docs/reference/plugin-api#label) provider gives the same line to [`view.when`](/docs/reference/view#view), ahead of the labels of plugins listed after it. With places listed second, `view.when` reads `Day 1 · Monday morning · High Street`.

```ts fragment
{ day: 1, weekday: 'Monday', weekdayIndex: 0, period: 'morning', periodLabel: 'morning', date: null, dateLabel: null, label: 'Day 1 · Monday morning', curfew: false }
```

[Render the clock](/docs/how-to/render/world-plugins#render-the-clock) renders it in Plain JS, React and Vue.

## React UI

The React UI is optional: the `@ifloom/plugin-calendar/react` subpath renders the calendar for a game that uses [`@ifloom/react`](/docs/reference/react), and a game rendered another way never loads it. [Show plugins in the React UI](/docs/how-to/react/show-plugin-uis) adds it to a game.

### calendarUi

The calendar's [`PluginUi`](/docs/reference/react/kit#pluginui), listed in `mountGame`'s `plugins`. It renders [`CalendarClock`](#calendarclock) in place of the React UI's own [`Clock`](/docs/reference/react/components#clock). Its type is in [`calendarUi`](/docs/api/plugin-calendar#calendarui).

### CalendarClock

Renders `view.when` as the React UI's `Clock` does, in the side column and in the top bar on a phone. Its props are in [`CalendarClock`](/docs/api/plugin-calendar#calendarclock).

It sets `data-date` when the calendar has [dates](#dates), and `data-day`, `data-weekday`, `data-period`, and `data-curfew` while the curfew binds, so a stylesheet can colour the night. A game replaces it as `CalendarClock` in [`components`](/docs/reference/react/components#components). Its part is `clock`.

```css
[data-part="clock"][data-period="night"] { color: var(--primary); }
```

### useCalendar

Returns the calendar's [`CalendarView`](#calendarview) from the running game, or `null` in a game without the plugin. It re-renders when the view changes. Its signature is in [`useCalendar`](/docs/api/plugin-calendar#usecalendar).

::include[../../../../../snippets/react/use-calendar.tsx]

## Functions

The helpers are properties of `calendar` and write its calls, typed:

- **`calendar.sleep()`** returns the [`calendar/sleep`](#calendarsleep) command as a [`CommandRef`](/docs/reference/custom#commandref).
- **`calendar.pass(n)`** returns the [`calendar/pass`](#calendarpass) effect, one period if `n` is left out.
- **`calendar.wake()`** returns the [`calendar/wake`](#calendarwake) effect.
- **`calendar.until(period)`** returns the [`calendar/until`](#calendaruntil) effect.
- **`calendar.period(...ids)`**, **`calendar.weekday(...days)`**, **`calendar.weekend()`**, **`calendar.day(range)`**, **`calendar.before(day, period)`**, **`calendar.after(day, period)`** and **`calendar.date({ on, from, until })`** return the [conditions](#conditions).

```ts
import type { ActionDef } from '@ifloom/engine'
import { calendar } from '@ifloom/plugin-calendar'

export const jog: ActionDef = { id: 'jog', label: 'Go for a jog', when: calendar.period('morning', 'evening'), effects: [calendar.pass()] }
```

## Checks

When the game loads, the calendar reports problems with its options, each on `base` with `where` as `options <option>`:

| Problem | Cause |
|---|---|
| `options periods · a calendar needs at least one period` | `periods` is empty. |
| `options periods · two periods share an id` | Two periods have the same id. |
| `options start · days count from 1` | `start.day` is less than 1. |
| `options start · "1987-02-30" is no date: write it as 1986-09-01` | `start.date` isn't a real date, year first. |
| `options start · a date needs a week of 7 days, not 10` | `start.date` is beside a `week` of another length. |
| `options start · no period called "noon"` | `start.period` names a period the calendar doesn't have. |
| `options sleep · no period called "pm"` | `sleep.wake` or an entry of `sleep.from` names a period the calendar doesn't have. |
| `options weekend · no day 9 in a week of 7` | A weekend day is outside the week. |
| `options curfew · unknown kind "pet"` | The `curfew` condition names something the game doesn't have. |

A `calendar/before` or `calendar/after` condition whose `period` the calendar doesn't have gives `no period called "teatime"` where it's written. One of those or a `calendar/set` with a `day` before 1 gives `no day 0: days count from 1`.

## Strings

A game, a pack or a translation rewords these by their full key in its [strings](/docs/reference/strings#stringkey-and-strings). `{day}` counts from 1, and `{weekday}` and `{period}` are the player's words. `calendar/sleep` also uses the engine's `finishFirst`.

| Key | Meaning |
|---|---|
| `calendar/tooEarly` | `Too early.`, the refusal of bed outside `sleep.from`. |
| `calendar/pastDawn` | `That would run past dawn.`, the curfew's refusal. |
| `calendar/until` | `until {period}`, the price note for a pass that ends the same day. |
| `calendar/tomorrow` | `until tomorrow {period}`, the price note for a pass that ends the next day. |
| `calendar/later` | `until {weekday} {period}`, the price note for a longer pass. |
| `calendar/laterDate` | `until {date}`, the price note for a pass of a week or more, with a [start date](#dates). |
| `calendar/label` | `Day {day} · {weekday} {period}`, the view's `label` and the calendar's part of `view.when`. With a start date it's `{weekday} {period} · {date}`, or `Week of {week}` when a turn is a week, `{week}` being the date the week began. |
| `calendar/date` | `{dayOfMonth} {month} {year}`, how a date is written, with a start date. |
| `calendar/month.<n>` | `January` to `December` for 1 to 12, with a start date. |
| `calendar/period.<id>` | The period's word, its `label` or else its id. |
| `calendar/weekday.<n>` | `Monday` to `Sunday` for 0 to 6 in a seven-day week, and `Day <n + 1> of the week` in a week of any other length. |

## Caveats

- `rules.onTurn` sees the clock before the calendar moves it, so a rule for the day that has just begun belongs in `rules.onTurnDone`.
- `calendar/pass` applied from an `onTurn` hook moves the clock but ends no turn, because a `turn` effect does nothing while a turn is ending.
- Day 1 is the first day of the week unless the calendar has a [start date](#dates), but a `week` turn counts from `start.day`. With `start: { day: 4 }` and `turn: 'week'`, the game starts on a Thursday and each turn runs from Thursday to Wednesday.
- When one pass ends several turns, only the first turn's `rules.onTurn` sees the clock where the pass began. Each later one sees the clock at the start of the unit the turn before moved it to.
