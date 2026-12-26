import { useState, type CSSProperties } from 'react'
import type { StatView } from '@ifloom/engine'
import { useGame } from './context.tsx'
import { EntityCard } from './entities.tsx'
import { hueGiven, shareOf } from './hue.ts'
import { overridable, usePart } from './overrides.tsx'
import { Picture } from './picture.tsx'
import { useWords } from './words.ts'

/** The props of `LinkBoard`. */
export type LinkBoardProps = {
  /** The listed kinds whose entities are on the board, by id. */
  kinds: readonly string[]
  /** The sorts of link shown as lines, by id. Every labelled one if left out. */
  links?: readonly string[]
  /** The stat on the links that makes a line thicker the higher it is. Every line is the same if left out. */
  stat?: string
  /** The board's shape, as CSS writes an aspect ratio. `'4/3'` if left out. */
  aspect?: string
  /** Classes added to the `link-board` part. */
  className?: string
}

/** Where a card with no place of its own goes: evenly round a circle, from the top. */
function round(at: number, of: number): readonly [number, number] {
  const angle = (at / of) * 2 * Math.PI - Math.PI / 2
  return [50 + 34 * Math.cos(angle), 50 + 38 * Math.sin(angle)]
}

function LinkBoardImpl({ kinds, links, stat, aspect = '4/3', className }: LinkBoardProps) {
  const { view } = useGame()
  const words = useWords()
  const [chosen, setChosen] = useState<string | null>(null)
  const board = usePart('link-board', 'flex flex-col gap-3 text-sm', className)
  const frame = usePart('link-board-view', 'relative w-full overflow-hidden rounded-xl border bg-muted')
  const card = usePart(
    'link-board-card',
    'absolute flex max-w-[30%] -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center gap-1 rounded-lg border-2 bg-card px-2 py-1 text-center text-xs leading-tight font-medium text-card-foreground shadow-card outline-none focus-visible:ring-3 focus-visible:ring-ring aria-pressed:border-foreground',
  )
  const image = usePart('entity-image', 'size-10 rounded object-cover')
  const lineList = usePart('link-board-list', 'flex flex-col gap-0.5 text-xs text-muted-foreground')
  const hint = usePart('link-board-hint', 'text-muted-foreground')

  const entries = view.entities.filter((kind) => kinds.includes(kind.id)).flatMap((kind) => kind.entries)
  if (!entries.length) return null
  const loose = entries.filter((entry) => !entry.ui?.at)
  const places = new Map(entries.map((entry) => [entry.ref, entry.ui?.at ?? round(loose.indexOf(entry), loose.length)]))
  // A two-way link is in both ends' lists, and is one line. Two that each go one way are two.
  const seen = new Set<string>()
  const lines = entries.flatMap((entry) =>
    entry.links
      .filter((link) => !links || links.includes(link.id))
      .flatMap((link) =>
        link.entries.flatMap((far) => {
          if (!places.has(far.ref) || (link.both && seen.has(`${link.id} ${far.ref} ${entry.ref}`))) return []
          seen.add(`${link.id} ${entry.ref} ${far.ref}`)
          return [{ id: `${link.id} ${entry.ref} ${far.ref}`, link, from: entry, far, by: far.stats.find((one) => one.key === stat) }]
        }),
      ),
  )
  const width = (by: StatView | undefined) => (stat === undefined || !by ? 2 : 1 + shareOf(by) * 7)
  const picked = entries.find((entry) => entry.ref === chosen)
  const touches = (line: (typeof lines)[number]) => line.from.ref === picked?.ref || line.far.ref === picked?.ref

  return (
    <div {...board}>
      <div {...frame} style={{ aspectRatio: aspect }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          {lines.map((line) => {
            const [x1, y1] = places.get(line.from.ref)!
            const [x2, y2] = places.get(line.far.ref)!
            return (
              <line
                key={line.id}
                {...{ x1, y1, x2, y2 }}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeWidth={width(line.by)}
                className="stroke-muted-foreground/60 data-[on=true]:stroke-primary data-[on=false]:stroke-muted-foreground/25"
                data-link={line.link.id}
                data-on={picked ? touches(line) : undefined}
              />
            )
          })}
        </svg>
        {entries.map((entry) => {
          const [left, top] = places.get(entry.ref)!
          const hue = hueGiven(view, entry.ref)
          return (
            <button
              key={entry.ref}
              type="button"
              {...card}
              aria-pressed={entry.ref === picked?.ref}
              data-entity={entry.ref}
              data-region-hue={hue === undefined ? undefined : ''}
              style={{ left: `${left}%`, top: `${top}%`, ...(hue === undefined ? {} : { '--ifloom-region-hue': hue }) } as CSSProperties}
              onClick={() => setChosen(entry.ref === chosen ? null : entry.ref)}
            >
              {entry.image ? <Picture {...image} src={entry.image} alt="" /> : null}
              {entry.name}
            </button>
          )
        })}
      </div>
      {picked ? <EntityCard entity={picked} /> : <p {...hint}>{words('boardHint')}</p>}
      {/* The same links in words: a line says nothing to a screen reader, nor how thick it is to anyone. */}
      <ul {...lineList}>
        {lines.map(({ id, link, from, far }) => (
          <li key={id} data-link={link.id}>
            {from.name} · {link.label}: {far.name}
            {far.stats.length ? ` (${far.stats.map((one) => `${one.label.toLowerCase()} ${one.text}`).join(', ')})` : null}
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Renders entities as cards on a board with a line between each two that are linked, and the same links in words under
 * it. Choosing a card picks out its lines and shows its `EntityCard`.
 *
 * A card sits at its `ui.at`. Those without one share a circle evenly, so they move up as one comes or goes. What the
 * player has chosen isn't in the save.
 */
export const LinkBoard = overridable('LinkBoard', LinkBoardImpl)
