import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { formatStat, statOf, type StatView, type View } from '@ifloom/engine'
import { Button } from '../components/ui/button.tsx'
import { useGame } from './context.tsx'
import { hueGiven } from './hue.ts'
import { overridable, usePart } from './overrides.tsx'
import { useWords, type Say } from './words.ts'

/**
 * A line on a `StatChart`, one of the player's stats by its id, or an object that says whose stat it is.
 *
 * `of` is an entity, and with `toward` the stat is the one on its link to that other entity. `label` names the line, and
 * it's the stat's own label if left out.
 *
 * An entity with a `ui.hue` gives its line that colour, as on a `RegionMap`, unless another line has it too. The rest
 * take the theme's chart colours, by their place in the list.
 */
export type ChartLine = string | { stat: string; of?: string; toward?: string; label?: string }

/** A note under a `StatChart` at the turn something happened, counting turns as `view.turn` does. */
export type ChartMark = {
  /** The turn it happened in, from 0 for the first. */
  turn: number
  /** The words for it, such as `'The new menu'`. */
  label: string
}

/** The props of `StatChart`. */
export type StatChartProps = {
  /** The lines, eight at most, on one scale. Each stat needs a `history`, and one without is left out. */
  stats: readonly ChartLine[]
  /** Notes on what happened when, marked along the bottom and listed under the chart. Those before the chart starts are left out. */
  marks?: readonly ChartMark[]
  /** The lowest and highest numbers on the scale. Round numbers around the lines if left out. */
  range?: readonly [number, number]
  /** Classes added to the `stat-chart` part. */
  className?: string
}

/** As many lines as there are colours that stay apart, `--chart-1` to `--chart-8`. */
const MOST_LINES = 8

type Line = {
  id: string
  label: string
  /** Its place in the list, which keeps its colour when another line goes. */ at: number
  hues: (number | undefined)[]
  values: number[]
  say: (value: number) => string
}

/** The stat a line names, from the view, so one the player can't see is left out. */
function statFor(view: View, line: ChartLine): { stat: StatView; label: string } | undefined {
  const { stat: id, of, toward, label } = typeof line === 'string' ? { stat: line } : line
  if (of === undefined) {
    const stat = view.stats.find((one) => one.key === id)
    return stat && { stat, label: label ?? stat.label }
  }
  const entity = view.entities.flatMap((kind) => kind.entries).find((entry) => entry.ref === of)
  const far = entity?.links.flatMap((link) => link.entries).find((entry) => entry.ref === toward && entry.stats.some((one) => one.key === id))
  const stat = (toward === undefined ? entity?.stats : far?.stats)?.find((one) => one.key === id)
  if (!entity || !stat) return undefined
  return { stat, label: label ?? `${[entity.name, ...(far ? [far.name] : [])].join(' – ')}, ${stat.label.toLowerCase()}` }
}

/** Round numbers from below `low` to above `high`, a few steps apart: 1, 2 or 5 of some power of ten. */
function ticks(low: number, high: number): number[] {
  const spread = high - low || Math.max(1, Math.abs(high) / 2)
  const rough = spread / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((times) => times * power).find((size) => size >= rough)!
  const first = Math.floor(low / step)
  const last = Math.max(first + 1, Math.ceil(high / step))
  // Counted in whole steps, so 0.1 three times over is 0.3.
  return Array.from({ length: last - first + 1 }, (_, n) => Number(((first + n) * step).toPrecision(12)))
}

/** When a point was: now, last turn, so many turns ago, or what the game started with, before its first turn. */
function whenOf(words: Say, ago: number, turn: number): string {
  if (ago > turn) return words('chartStart')
  return ago === 0 ? words('chartNow') : ago === 1 ? words('chartLast') : words('chartAgo', { n: ago })
}

function StatChartImpl({ stats, marks = [], range, className }: StatChartProps) {
  const { view, runner } = useGame()
  const words = useWords()
  const [asTable, setAsTable] = useState(false)
  /** The point the pointer or the arrow keys are on, as turns ago. */
  const [at, setAt] = useState<number | null>(null)
  const chart = usePart('stat-chart', 'flex flex-col gap-2 text-sm', className)
  const key = usePart('stat-chart-key', 'flex flex-col gap-0.5')
  const entry = usePart('stat-chart-line', 'flex items-center gap-2')
  const swatch = usePart('stat-chart-swatch', 'inline-block h-0.5 w-4 shrink-0 rounded-full')
  const change = usePart('stat-chart-change', 'text-xs text-muted-foreground')
  const scale = usePart('stat-chart-scale', '-my-2 flex h-36 shrink-0 flex-col-reverse justify-between text-right text-xs text-muted-foreground tabular-nums')
  const plot = usePart('stat-chart-plot', 'relative h-32 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring')
  const span = usePart('stat-chart-span', 'flex justify-between text-xs text-muted-foreground')
  const tip = usePart(
    'stat-chart-tip',
    'pointer-events-none absolute top-0 z-10 flex w-max flex-col gap-0.5 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-card',
  )
  const notes = usePart('stat-chart-marks', 'flex flex-col gap-0.5 text-xs text-muted-foreground')
  const table = usePart('stat-chart-table', 'w-full border-collapse text-xs tabular-nums')
  const button = usePart('button', '')

  const lines = stats.flatMap((line, place): Line[] => {
    const found = statFor(view, line)
    if (!found?.stat.history) return []
    const { stat, label } = found
    const def = statOf(runner.game, stat.key)
    return [
      {
        id: typeof line === 'string' ? line : [line.stat, line.of, line.toward].join(' '),
        label,
        at: place,
        // The far end first: one entity's links are told apart by who they're to.
        hues: typeof line === 'string' ? [] : [line.toward, line.of].map((ref) => (ref === undefined ? undefined : hueGiven(view, ref))),
        values: [...stat.history!, stat.value],
        say: (value) => formatStat(def, value),
      },
    ]
  })
  const drawn = lines.slice(0, MOST_LINES)
  // The longest history sets how far back the chart goes. One with no past yet has nothing to draw.
  const back = Math.max(0, ...drawn.map((line) => line.values.length - 1))
  if (!drawn.length || !back) return null

  const all = drawn.flatMap((line) => line.values)
  const steps = range ? [range[0], (range[0] + range[1]) / 2, range[1]] : ticks(Math.min(...all), Math.max(...all))
  const [low, high] = [steps[0]!, steps.at(-1)!]
  const left = (ago: number) => ((back - ago) / back) * 100
  const top = (value: number) => (1 - Math.min(1, Math.max(0, (value - low) / (high - low || 1)))) * 100
  const valueAt = (line: Line, ago: number): number | undefined => line.values[line.values.length - 1 - ago]
  const colour = (index: number): { 'style': CSSProperties; 'data-chart-hue'?: string } => {
    const { hues, at: place } = drawn[index]!
    const hue = hues.find((one, end) => one !== undefined && drawn.every((line, other) => other === index || line.hues[end] !== one))
    return hue === undefined
      ? { style: { '--chart': `var(--chart-${(place % MOST_LINES) + 1})` } as CSSProperties }
      : { 'style': { '--ifloom-chart-hue': hue } as CSSProperties, 'data-chart-hue': '' }
  }
  // What a turn did is in the value it ended on, so this turn's is at now.
  const noted = marks.map((mark) => ({ ...mark, ago: view.turn - mark.turn })).filter(({ ago }) => ago >= 0 && ago <= back)

  /** What a line did over the chart, such as "up £40 from 4 turns ago". */
  const moved = ({ values, say }: Line): string => {
    const by = Math.round((values.at(-1)! - values[0]!) * 100) / 100
    const when = whenOf(words, values.length - 1, view.turn)
    if (!by) return words('chartSame', { when })
    return words(by > 0 ? 'chartUp' : 'chartDown', { by: say(Math.abs(by)), when })
  }
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / (box.width || 1)))
    setAt(back - Math.round(share * back))
  }
  const step = (event: KeyboardEvent) => {
    const by = event.key === 'ArrowLeft' ? 1 : event.key === 'ArrowRight' ? -1 : 0
    if (!by) return
    event.preventDefault()
    // The arrows are the chart's while it has the focus, not a minigame's.
    event.stopPropagation()
    setAt((from) => Math.min(back, Math.max(0, (from ?? 0) + by)))
  }
  const shown = at === null ? null : Math.min(at, back)

  return (
    <div {...chart}>
      <ul {...key}>
        {drawn.map((line, index) => (
          <li key={line.id} {...entry} data-stat={line.id}>
            <span {...swatch} {...colour(index)} aria-hidden />
            <span>
              {line.label} <strong>{line.say(line.values.at(-1)!)}</strong> <span {...change}>{moved(line)}</span>
            </span>
          </li>
        ))}
      </ul>
      {asTable ? (
        <table {...table}>
          <thead>
            <tr>
              <th />
              {drawn.map((line) => (
                <th key={line.id} scope="col" className="py-0.5 pl-3 text-right font-normal">
                  {line.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: back + 1 }, (_, ago) => (
              <tr key={ago} className="border-t">
                <th scope="row" className="py-0.5 text-left font-normal">
                  {whenOf(words, ago, view.turn)}
                </th>
                {drawn.map((line) => {
                  const value = valueAt(line, ago)
                  return (
                    <td key={line.id} className="py-0.5 pl-3 text-right">
                      {value === undefined ? '' : line.say(value)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="flex gap-2 py-2">
          <div {...scale} aria-hidden>
            {steps.map((value) => (
              <span key={value}>{drawn[0]!.say(value)}</span>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div
              {...plot}
              role="img"
              aria-label={drawn.map((line) => `${line.label} ${line.say(line.values.at(-1)!)}, ${moved(line)}`).join('. ')}
              tabIndex={0}
              onPointerMove={point}
              onPointerDown={point}
              onPointerLeave={() => setAt(null)}
              onKeyDown={step}
              onBlur={() => setAt(null)}
            >
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
                {steps.map((value) => (
                  <line key={value} x1="0" x2="100" y1={top(value)} y2={top(value)} vectorEffect="non-scaling-stroke" className="stroke-border" />
                ))}
                {shown === null ? null : (
                  <line x1={left(shown)} x2={left(shown)} y1="0" y2="100" vectorEffect="non-scaling-stroke" className="stroke-muted-foreground" />
                )}
                {drawn.map((line, index) => (
                  <polyline
                    key={line.id}
                    points={line.values.map((value, n) => `${left(line.values.length - 1 - n)},${top(value)}`).join(' ')}
                    vectorEffect="non-scaling-stroke"
                    className="fill-none stroke-2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    data-chart-line=""
                    {...colour(index)}
                  />
                ))}
              </svg>
              {drawn.map((line, index) => {
                const value = valueAt(line, shown ?? 0)
                return value === undefined ? null : (
                  <span
                    key={line.id}
                    className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background"
                    data-chart-dot=""
                    {...colour(index)}
                    style={{ ...colour(index).style, left: `${left(shown ?? 0)}%`, top: `${top(value)}%` }}
                  />
                )
              })}
              {noted.map((mark, index) => (
                <span
                  key={index}
                  className="pointer-events-none absolute bottom-0 size-2 -translate-x-1/2 translate-y-1/2 rotate-45 border border-background bg-foreground"
                  data-chart-mark={mark.turn}
                  style={{ left: `${left(mark.ago)}%` }}
                />
              ))}
              {shown === null ? null : (
                <div
                  {...tip}
                  role="status"
                  style={left(shown) > 50 ? { right: `calc(${100 - left(shown)}% + 0.5rem)` } : { left: `calc(${left(shown)}% + 0.5rem)` }}
                >
                  <span className="text-muted-foreground">{whenOf(words, shown, view.turn)}</span>
                  {drawn.map((line, index) => {
                    const value = valueAt(line, shown)
                    return value === undefined ? null : (
                      <span key={line.id} className="flex items-center gap-1.5">
                        <span {...swatch} {...colour(index)} aria-hidden />
                        <strong>{line.say(value)}</strong> {line.label}
                      </span>
                    )
                  })}
                  {noted
                    .filter((mark) => mark.ago === shown)
                    .map((mark, index) => (
                      <span key={index}>{mark.label}</span>
                    ))}
                </div>
              )}
            </div>
            <div {...span} aria-hidden>
              <span>{whenOf(words, back, view.turn)}</span>
              <span>{words('chartNow')}</span>
            </div>
          </div>
        </div>
      )}
      {noted.length ? (
        <ul {...notes}>
          {noted.map((mark, index) => (
            <li key={index}>
              {whenOf(words, mark.ago, view.turn)}: {mark.label}
            </li>
          ))}
        </ul>
      ) : null}
      <Button {...button} variant="outline" size="sm" className="self-start" onClick={() => setAsTable(!asTable)}>
        {words(asTable ? 'showChart' : 'showNumbers')}
      </Button>
    </div>
  )
}

/**
 * Renders stats' past values as lines on one scale, each named with its value now and how far it has moved.
 *
 * The pointer or the arrow keys read out any turn, and a button swaps the lines for a table. Each stat keeps its past with
 * `history` in content. It renders nothing until there's a past to show.
 */
export const StatChart = overridable('StatChart', StatChartImpl)
