import { useId, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { formatStat, statOf, type EntityView, type StatView } from '@ifloom/engine'
import { Button } from '../components/ui/button.tsx'
import { assetUrl } from './assets.ts'
import { useGame } from './context.tsx'
import { usePicturesShown } from './display.tsx'
import { EntityCard, EntityTable } from './entities.tsx'
import { hueOf, shareOf } from './hue.ts'
import { useMotion } from './motion.tsx'
import { overridable, usePart } from './overrides.tsx'
import { useWords } from './words.ts'

/** The props of `RegionMap`. */
export type RegionMapProps = {
  /** The listed kind whose entities are the regions, by id. Each with a `ui.region` is on the map. */
  kind: string
  /**
   * The number that colours each region. `{ stat }` is a stat of its own, from pale to deep.
   *
   * With `link`, a sort of link from the kind, it's that link's stat, and the region takes the colour of whoever has
   * the most of it. Every region looks the same if left out.
   */
  by?: { stat: string; link?: string }
  /**
   * The lead under which a region is contested, in the link's stat, and is hatched in the runner-up's colour. A tenth of
   * the stat's range if left out.
   */
  contested?: number
  /** The map's shape, as CSS writes an aspect ratio. `'1/1'` if left out. */
  aspect?: string
  /** A picture under the regions, stretched to fill the map. */
  background?: string
  /** Classes added to the `region-map` part. */
  className?: string
}

/** What a region is coloured by: who holds it, how strongly, and that in words. */
type Held = { hue?: number; share: number; holder?: string; rival?: { hue: number }; words: string }

/** How far in the map goes. */
const MOST_ZOOM = 8
/** How far a pointer moves, in pixels, before a press is a drag. */
const DRAG = 5

/** The part of the 100 by 100 drawing on show: its corner, and how many times larger than the whole it is. */
type Window = { x: number; y: number; zoom: number }
const WHOLE: Window = { x: 0, y: 0, zoom: 1 }

/** A window kept inside the drawing. */
function held({ x, y, zoom }: Window): Window {
  const by = Math.min(MOST_ZOOM, Math.max(1, zoom))
  const room = 100 - 100 / by
  return { x: Math.min(room, Math.max(0, x)), y: Math.min(room, Math.max(0, y)), zoom: by }
}

/** A window zoomed about a point given as shares of the map, so what's under it stays there. */
function zoomed(from: Window, zoom: number, [across, down]: [number, number] = [0.5, 0.5]): Window {
  const next = Math.min(MOST_ZOOM, Math.max(1, zoom))
  const shift = 100 / from.zoom - 100 / next
  return held({ x: from.x + shift * across, y: from.y + shift * down, zoom: next })
}

/** Room kept between two labels, in pixels. */
const GAP = 2

/**
 * The labels to leave out, so that none covers another: each is kept in turn unless it would lie over one kept before
 * it. The one chosen comes first, then the widest regions, whose labels have most room. Zooming in brings the rest back.
 */
function crowdedOut(labels: ReadonlyMap<string, HTMLElement>, first: readonly (string | null)[], sizes: Readonly<Record<string, number>>): string[] {
  const rank = (ref: string) => (first.includes(ref) ? Infinity : (sizes[ref] ?? 0))
  const kept: DOMRect[] = []
  const out: string[] = []
  for (const [ref, element] of [...labels].sort(([a], [b]) => rank(b) - rank(a))) {
    const box = element.getBoundingClientRect()
    const over = kept.some((one) => box.left < one.right + GAP && one.left < box.right + GAP && box.top < one.bottom + GAP && one.top < box.bottom + GAP)
    // Outside a browser nothing has a size, and nothing is over anything.
    if (box.width && over) out.push(ref)
    else kept.push(box)
  }
  return out.sort()
}

function RegionMapImpl({ kind, by, contested, aspect = '1/1', background, className }: RegionMapProps) {
  const { view, runner } = useGame()
  const words = useWords()
  const id = useId()
  const motion = useMotion()
  const pictures = usePicturesShown()
  const [chosen, setChosen] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const [asList, setAsList] = useState(false)
  const [on, setOn] = useState<Window>(WHOLE)
  const [centres, setCentres] = useState<Record<string, readonly [number, number]>>({})
  const [sizes, setSizes] = useState<Record<string, number>>({})
  const [crowded, setCrowded] = useState<readonly string[]>([])
  // The sizes of the map and its labels, empty while the map is folded away.
  const [laidOut, setLaidOut] = useState('')
  const paths = useRef(new Map<string, SVGPathElement>())
  const labels = useRef(new Map<string, HTMLElement>())
  const box = useRef<HTMLDivElement>(null)
  // Pointers down on the map, and whether the press has become a drag, which chooses nothing.
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const dragged = useRef(false)
  const settled = useRef<ReturnType<typeof setTimeout>>(undefined)

  const map = usePart('region-map', 'flex flex-col gap-3 text-sm', className)
  const tools = usePart('region-map-tools', 'flex flex-wrap gap-1.5')
  const button = usePart('button', '')
  const frame = usePart('region-map-view', 'relative w-full overflow-hidden rounded-xl border bg-muted')
  const region = usePart('region', `cursor-pointer stroke-background stroke-1 outline-none ${motion ? 'transition-[fill] duration-500' : ''}`)
  const hatch = usePart('region-hatch', 'pointer-events-none')
  const outline = usePart('region-outline', 'pointer-events-none fill-none stroke-foreground stroke-2 data-focused:stroke-ring data-focused:stroke-4')
  const label = usePart(
    'region-label',
    'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded bg-background/75 px-1 text-center text-xs leading-tight font-medium text-foreground',
  )
  const key = usePart('region-key', 'flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground')
  const keyEntry = usePart('region-key-entry', 'inline-flex items-center gap-1.5')
  const swatch = usePart('region-swatch', 'inline-block size-3 rounded-sm border')
  const hint = usePart('region-hint', 'text-muted-foreground')

  const entries = view.entities.find((one) => one.id === kind)?.entries ?? []
  const regions = entries.flatMap((entry) => {
    const spec = entry.ui?.region
    if (!spec) return []
    return [typeof spec === 'string' ? { entry, path: spec, at: undefined } : { entry, path: spec.path, at: spec.label }]
  })
  const outlines = regions.map(({ entry, path }) => `${entry.ref} ${path}`).join('\n')
  // A label goes in the middle of its region's box, unless content places it: only the browser can measure a path, and
  // only once it's on show.
  const onShow = laidOut !== ''
  useLayoutEffect(() => {
    const found: Record<string, readonly [number, number]> = {}
    const size: Record<string, number> = {}
    for (const [ref, element] of paths.current) {
      if (typeof element.getBBox !== 'function') continue
      const { x, y, width, height } = element.getBBox()
      if (!width && !height) continue
      found[ref] = [x + width / 2, y + height / 2]
      size[ref] = width * height
    }
    setCentres(found)
    setSizes(size)
  }, [outlines, asList, onShow])
  // How many labels fit depends on the map's size and on theirs, which the page or a font that loads late can change.
  const names = regions.map(({ entry }) => entry.name).join('\n')
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return
    const all = [box.current, ...labels.current.values()]
    const watch = new ResizeObserver(() => setLaidOut(box.current?.offsetWidth ? all.map((one) => `${one.offsetWidth}x${one.offsetHeight}`).join(' ') : ''))
    for (const one of all) watch.observe(one)
    return () => watch.disconnect()
  }, [asList, entries.length === 0, names, centres, on])
  useLayoutEffect(() => {
    const out = crowdedOut(labels.current, [chosen, focused], sizes)
    setCrowded((before) => (before.join('\n') === out.join('\n') ? before : out))
  }, [centres, sizes, on, laidOut, chosen, focused, names, asList])
  if (!entries.length) return null

  const holding = (entry: EntityView): Held => {
    const stat = (of: readonly StatView[]) => of.find((one) => one.key === by?.stat)
    if (!by) return { share: 0.5, words: '' }
    if (by.link === undefined) {
      const own = stat(entry.stats)
      return own ? { share: shareOf(own), words: `${own.label} ${own.text}` } : { share: 0, words: '' }
    }
    const ends = (entry.links.find((link) => link.id === by.link)?.entries ?? [])
      .flatMap((far) => {
        const has = stat(far.stats)
        return has ? [{ ref: far.ref, name: far.name, has }] : []
      })
      .filter(({ has }) => has.value > has.min)
      .sort((a, b) => b.has.value - a.has.value)
    const [first, second] = ends
    if (!first) return { share: 0, words: words('regionNobody') }
    const close = second && first.has.value - second.has.value < (contested ?? (first.has.max - first.has.min) / 10) ? second : undefined
    const says = (end: typeof first) => `${end.name} ${end.has.text}`
    return {
      hue: hueOf(view, runner.game, first.ref),
      share: shareOf(first.has),
      holder: first.ref,
      ...(close ? { rival: { hue: hueOf(view, runner.game, close.ref) } } : {}),
      words: close ? words('regionContested', { first: says(first), second: says(close) }) : says(first),
    }
  }
  const all = regions.map((one) => ({ ...one, held: holding(one.entry), centre: one.at ?? centres[one.entry.ref] }))
  // Everyone who has some of a region, for the key: a name beside each colour on the map.
  const holders =
    by?.link === undefined
      ? []
      : [
          ...new Map(
            entries
              .flatMap((entry) => entry.links.find((link) => link.id === by.link)?.entries ?? [])
              .filter((far) => far.stats.some((one) => one.key === by.stat && one.value > one.min))
              .map((far) => [far.ref, far.name] as const),
          ),
        ]
  // Else what pale and deep stand for, from the lowest the stat goes to the highest.
  const shade = by && by.link === undefined ? entries.flatMap((entry) => entry.stats).find((one) => one.key === by.stat) : undefined
  const card = entries.find((entry) => entry.ref === chosen)

  /** Where a pointer is, as shares of the map's width and height. */
  const placeOf = ({ x, y }: { x: number; y: number }): [number, number] => {
    const { left, top, width, height } = box.current!.getBoundingClientRect()
    return [(x - left) / (width || 1), (y - top) / (height || 1)]
  }
  const down = (event: PointerEvent) => {
    clearTimeout(settled.current)
    if (!pointers.current.size) dragged.current = false
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }
  const move = (event: PointerEvent) => {
    const before = pointers.current.get(event.pointerId)
    if (!before) return
    const now = { x: event.clientX, y: event.clientY }
    const other = [...pointers.current].find(([pointer]) => pointer !== event.pointerId)?.[1]
    if (other) {
      // Two fingers: closer or further apart is the zoom, about the point between them.
      const apart = (at: { x: number; y: number }) => Math.hypot(at.x - other.x, at.y - other.y) || 1
      dragged.current = true
      const about = placeOf({ x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 })
      setOn((from) => zoomed(from, from.zoom * (apart(now) / apart(before)), about))
    } else {
      if (!dragged.current && Math.hypot(now.x - before.x, now.y - before.y) < DRAG) return
      // Nothing to drag while the whole map shows, so the page scrolls instead.
      if (on.zoom === 1) return
      dragged.current = true
      const [fromX, fromY] = placeOf(before)
      const [toX, toY] = placeOf(now)
      setOn((from) => held({ ...from, x: from.x - ((toX - fromX) * 100) / from.zoom, y: from.y - ((toY - fromY) * 100) / from.zoom }))
    }
    pointers.current.set(event.pointerId, now)
  }
  const up = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId)
    // The click a drag ends with comes straight after. One later is a new one, as a screen reader sends with no press.
    clearTimeout(settled.current)
    if (dragged.current) settled.current = setTimeout(() => (dragged.current = false), 100)
  }

  const span = 100 / on.zoom
  /** A point of the drawing as a place on the map, in percent, or undefined when it's out of sight. */
  const shownAt = (at: readonly [number, number] | undefined): CSSProperties | undefined => {
    if (!at) return undefined
    const [left, top] = [((at[0] - on.x) / span) * 100, ((at[1] - on.y) / span) * 100]
    return left < 0 || left > 100 || top < 0 || top > 100 ? undefined : { left: `${left}%`, top: `${top}%` }
  }
  const zoomBy = (times: number) => setOn((from) => zoomed(from, from.zoom * times))

  return (
    <div {...map} data-kind={kind}>
      <div {...tools}>
        {asList ? null : (
          <>
            <Button {...button} variant="outline" size="sm" disabled={on.zoom >= MOST_ZOOM} onClick={() => zoomBy(1.5)}>
              {words('zoomIn')}
            </Button>
            <Button {...button} variant="outline" size="sm" disabled={on.zoom <= 1} onClick={() => zoomBy(1 / 1.5)}>
              {words('zoomOut')}
            </Button>
          </>
        )}
        <Button {...button} variant="outline" size="sm" onClick={() => setAsList(!asList)}>
          {words(asList ? 'showMap' : 'showList')}
        </Button>
      </div>
      {asList ? (
        <EntityTable kinds={[kind]} />
      ) : (
        <>
          <div
            {...frame}
            ref={box}
            // A finger still scrolls the page past the whole map, and drags one that's zoomed in.
            style={{ aspectRatio: aspect, touchAction: on.zoom > 1 ? 'none' : 'pan-x pan-y' }}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onPointerLeave={up}
          >
            <svg viewBox={`${on.x} ${on.y} ${span} ${span}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
              <defs>
                {all.map(({ entry, held: { rival } }, index) =>
                  rival ? (
                    <pattern key={entry.ref} id={`${id}-${index}`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                      <rect width="1.2" height="3" data-region-hue="" style={{ '--ifloom-region-hue': rival.hue } as CSSProperties} />
                    </pattern>
                  ) : null,
                )}
              </defs>
              {background && pictures ? <image href={assetUrl(background)} width="100" height="100" preserveAspectRatio="none" /> : null}
              {all.map(({ entry, path, held: { hue, share, holder, words: says }, centre }) => (
                <path
                  key={entry.ref}
                  ref={(element) => {
                    if (element) paths.current.set(entry.ref, element)
                    else paths.current.delete(entry.ref)
                  }}
                  {...region}
                  d={path}
                  vectorEffect="non-scaling-stroke"
                  role="button"
                  tabIndex={0}
                  aria-label={says ? `${entry.name}: ${says}` : entry.name}
                  aria-pressed={entry.ref === chosen}
                  data-region={entry.ref}
                  data-holder={holder}
                  data-region-hue={hue === undefined ? undefined : ''}
                  style={{ '--ifloom-region-share': share, ...(hue === undefined ? {} : { '--ifloom-region-hue': hue }) } as CSSProperties}
                  onClick={() => {
                    if (!dragged.current) setChosen(entry.ref)
                    dragged.current = false
                  }}
                  onKeyDown={(event: KeyboardEvent) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    event.preventDefault()
                    setChosen(entry.ref)
                  }}
                  onBlur={() => setFocused(null)}
                  onFocus={(event) => {
                    if (!event.currentTarget.matches(':focus-visible')) return
                    setFocused(entry.ref)
                    // Tabbed to while zoomed in elsewhere: bring it into sight.
                    if (centre && !shownAt(centre)) setOn((from) => held({ ...from, x: centre[0] - 50 / from.zoom, y: centre[1] - 50 / from.zoom }))
                  }}
                />
              ))}
              {all.map(({ entry, path, held: { rival } }, index) =>
                rival ? <path key={entry.ref} {...hatch} d={path} fill={`url(#${id}-${index})`} data-contested={entry.ref} /> : null,
              )}
              {/* Over every region, or a neighbour drawn later would cover the edge they share. */}
              {all.map(({ entry, path }) =>
                entry.ref === chosen || entry.ref === focused ? (
                  <path key={entry.ref} {...outline} d={path} vectorEffect="non-scaling-stroke" data-focused={entry.ref === focused ? '' : undefined} />
                ) : null,
              )}
            </svg>
            {all.map(({ entry, centre }) => {
              const at = shownAt(centre)
              return at ? (
                <span
                  key={entry.ref}
                  ref={(element) => {
                    if (element) labels.current.set(entry.ref, element)
                    else labels.current.delete(entry.ref)
                  }}
                  {...label}
                  data-crowded={crowded.includes(entry.ref) ? '' : undefined}
                  // Hidden and not left out, so it can still be measured.
                  style={crowded.includes(entry.ref) ? { ...at, visibility: 'hidden' } : at}
                  aria-hidden
                >
                  {entry.name}
                </span>
              ) : null
            })}
          </div>
          {holders.length ? (
            <ul {...key}>
              {holders.map(([ref, name]) => (
                <li key={ref} {...keyEntry}>
                  <span {...swatch} data-region-hue="" style={{ '--ifloom-region-hue': hueOf(view, runner.game, ref) } as CSSProperties} aria-hidden />
                  {name}
                </li>
              ))}
            </ul>
          ) : null}
          {shade && regions.length ? (
            <ul {...key}>
              <li {...keyEntry}>{shade.label}</li>
              {[0, 1].map((share) => (
                <li key={share} {...keyEntry}>
                  <span {...swatch} data-shade="" style={{ '--ifloom-region-share': share } as CSSProperties} aria-hidden />
                  {formatStat(statOf(runner.game, shade.key), share ? shade.max : shade.min)}
                </li>
              ))}
            </ul>
          ) : null}
          {card ? <EntityCard entity={card} /> : regions.length ? <p {...hint}>{words('regionHint')}</p> : null}
        </>
      )}
    </div>
  )
}

/**
 * Renders a listed kind's entities as regions of a map, each outlined by its `ui.region` hint. Choosing one shows its
 * `EntityCard` under the map, with its stats, links and actions.
 *
 * `by` colours the regions by a stat, or by who has most of a link's stat. Each region is a button that says its name
 * and what colours it, and the player can zoom, drag and swap the map for an `EntityTable`. What they've chosen isn't in
 * the save.
 */
export const RegionMap = overridable('RegionMap', RegionMapImpl)
