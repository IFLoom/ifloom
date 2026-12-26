/**
 * @ifloom/plugin-calendar/react: the calendar plugin's React UI, for a game
 * drawn with `@ifloom/react`. List `calendarUi` in the game's `plugins` to
 * have the clock say the day and the period with their parts marked, or draw
 * it yourself from `useCalendar`.
 */
import type { ComponentProps } from 'react'
import { useGame, usePart } from '@ifloom/react'
import { overridable, type Override, pluginKit, type PluginUi, usePlugin } from '@ifloom/react/kit'
import type { CalendarView } from '../index.ts'

/** The calendar plugin's UI, declared once: its id, for `usePlugin` and `calendarUi`. */
const CALENDAR = pluginKit('calendar')

declare module '@ifloom/react' {
  interface OverridableComponents {
    CalendarClock: Override<ComponentProps<typeof CalendarClock>>
  }
}

/**
 * Returns the calendar plugin's view from the running game, or null in a game without the plugin. It re-renders when
 * the view changes.
 *
 * The view has the day, the weekday, the period and the curfew. `CalendarClock` renders from it.
 */
export function useCalendar(): CalendarView | null {
  return usePlugin(CALENDAR).view ?? null
}

function CalendarClockImpl({ className }: { className?: string }) {
  const { view } = useGame()
  const calendar = useCalendar()
  const attrs = usePart('clock', 'text-sm text-muted-foreground', className)
  // The whole line the plugins wrote, as the core `Clock` has it, so another plugin's label still shows.
  const when = view.when || calendar?.label
  if (!when) return null
  return (
    <p
      {...attrs}
      data-day={calendar?.day}
      data-date={calendar?.date ?? undefined}
      data-weekday={calendar?.weekday}
      data-period={calendar?.period}
      data-curfew={calendar?.curfew ? '' : undefined}
    >
      {when}
    </p>
  )
}

/**
 * Renders the game's time, such as "Day 3 · Wednesday morning", from `view.when`. A preset styles its `clock` part.
 *
 * It carries `data-day`, `data-weekday` and `data-period` attributes, `data-date` with a start date, and `data-curfew` while the curfew binds.
 * `calendarUi` renders it in place of the core `Clock`.
 */
export const CalendarClock = overridable('CalendarClock', CalendarClockImpl)

/**
 * The calendar plugin's React UI, for `plugins` on `mountGame` or `GameProvider`. It replaces the core `Clock` with
 * `CalendarClock`, in the sidebar and in the top bar on a phone.
 */
export const calendarUi: PluginUi = {
  ...CALENDAR,
  components: { Clock: ({ Default: _default, ...props }) => <CalendarClock {...props} /> },
}
