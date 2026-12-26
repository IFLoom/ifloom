// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createRunner, loadGame, startingState, type EntityDef } from '@ifloom/engine'
import { GameShell, RegionMap, checkUiHints, type RegionMapProps } from '../src/index.ts'
import { storyOf } from './layouts.tsx'

afterEach(cleanup)

/** Three streets, and two shops that share the custom of each. */
function town(streets: Partial<Record<'high' | 'mill' | 'canal', EntityDef['ui']>> = {}) {
  const { game, problems } = loadGame(
    [
      {
        name: 'town',
        kinds: [
          { id: 'street', label: 'Street', plural: 'Streets', unique: true },
          { id: 'shop', label: 'Shop', plural: 'Shops', unique: true },
        ],
        links: [{ id: 'custom', from: 'street', to: 'shop', label: 'Shops at' }],
        stats: [
          { id: 'mood', label: 'Mood', of: 'street', start: 50 },
          { id: 'share', label: 'Share', of: 'custom', start: 0, format: '{n}%' },
        ],
        entities: [
          { id: 'baker', of: 'shop', name: 'Baker', ui: { hue: 30 } },
          { id: 'grocer', of: 'shop', name: 'Grocer' },
          {
            id: 'high',
            of: 'street',
            name: 'High Street',
            links: { custom: { 'shop:baker': { share: 70 }, 'shop:grocer': { share: 30 } } },
            ui: streets.high ?? { region: 'M0 0 L50 0 L50 50 Z' },
          },
          {
            id: 'mill',
            of: 'street',
            name: 'Mill Lane',
            links: { custom: { 'shop:baker': { share: 45 }, 'shop:grocer': { share: 52 } } },
            ui: streets.mill ?? { region: { path: 'M50 0 L99 0 L99 50 Z', label: [80, 20] } },
          },
          { id: 'canal', of: 'street', name: 'Canal Row', links: { custom: ['baker'] }, ui: streets.canal },
        ],
        actions: [
          { id: 'sweep', each: 'street', label: 'Sweep it', effects: [{ stat: 'mood', of: '$', by: 5 }] },
          { id: 'shut', effects: [{ remove: 'shop:baker' }] },
        ],
      },
    ],
    { id: 'town', title: 'Town' },
  )
  expect(problems).toEqual([])
  return game
}

function draw(props: Partial<RegionMapProps> = {}, game = town()) {
  render(<GameShell runner={createRunner(game, startingState(game))} layout={storyOf(<RegionMap kind="street" {...props} />)} />)
  return (id: string) => document.querySelector(`[data-region="street:${id}"]`) as SVGPathElement
}
const css = (element: Element, name: string) => (element as HTMLElement).style.getPropertyValue(`--ifloom-region-${name}`)

describe('RegionMap', () => {
  it('draws each entity with an outline, and shows the card of the one chosen', () => {
    const region = draw()
    expect(region('high').getAttribute('d')).toBe('M0 0 L50 0 L50 50 Z')
    expect(region('canal')).toBeNull()
    expect(screen.getByText('Choose a place on the map.')).toBeTruthy()
    fireEvent.click(region('high'))
    expect([region('high').getAttribute('aria-pressed'), region('mill').getAttribute('aria-pressed')]).toEqual(['true', 'false'])
    // Its outline is over every region, so no neighbour covers it.
    const drawn = [...region('high').closest('svg')!.children]
    expect(drawn.at(-1)!.getAttribute('data-part')).toBe('region-outline')
    expect(drawn.at(-1)!.getAttribute('d')).toBe(region('high').getAttribute('d'))
    const card = () => within(document.querySelector('[data-part="entity-card"]') as HTMLElement)
    expect(card().getByText('High Street')).toBeTruthy()
    expect(card().getByText('50')).toBeTruthy()
    // An action on the card changes the game, and the card stays open.
    act(() => card().getByRole('button', { name: 'Sweep it' }).click())
    expect(card().getByText('55')).toBeTruthy()
    // By keyboard too.
    fireEvent.keyDown(region('mill'), { key: 'Enter' })
    expect(card().getByText('Mill Lane')).toBeTruthy()
  })

  it('colours a region by a stat of its own, and says it', () => {
    const region = draw({ by: { stat: 'mood' } })
    expect(region('high').getAttribute('aria-label')).toBe('High Street: Mood 50')
    expect(css(region('high'), 'share')).toBe('0.5')
    expect(region('high').hasAttribute('data-region-hue')).toBe(false)
  })

  it('colours a region by who has most of it, and hatches one that is close', () => {
    const region = draw({ by: { link: 'custom', stat: 'share' } })
    expect(region('high').getAttribute('aria-label')).toBe('High Street: Baker 70%')
    expect([css(region('high'), 'hue'), css(region('high'), 'share')]).toEqual(['30', '0.7'])
    expect(region('mill').getAttribute('aria-label')).toBe('Mill Lane: contested, Grocer 52%, Baker 45%')
    // The grocer has no hue of its own, so it's given one.
    expect(css(region('mill'), 'hue')).toBe('138')
    expect([...document.querySelectorAll('[data-contested]')].map((hatch) => hatch.getAttribute('data-contested'))).toEqual(['street:mill'])
    expect(css(document.querySelector('pattern rect')!, 'hue')).toBe('30')
    expect([...document.querySelectorAll('[data-part="region-key-entry"]')].map((entry) => entry.textContent)).toEqual(['Baker', 'Grocer'])
    // Its label is where content puts it.
    expect((document.querySelector('[data-part="region-label"]') as HTMLElement).style.left).toBe('80%')
  })

  it('says when nobody holds a region, and when a narrow lead counts', () => {
    const region = draw({ by: { link: 'custom', stat: 'share' }, contested: 5 }, town({ canal: { region: 'M0 50 L50 50 L50 99 Z' } }))
    expect(region('canal').getAttribute('aria-label')).toBe('Canal Row: nobody')
    expect(region('mill').getAttribute('aria-label')).toBe('Mill Lane: Grocer 52%')
    expect(document.querySelector('[data-contested]')).toBeNull()
  })

  it('swaps for a list of every one of them, with the same buttons', () => {
    draw()
    act(() => screen.getByRole('button', { name: 'Show as a list' }).click())
    expect(document.querySelectorAll('[data-part="entity-row"]')).toHaveLength(3)
    expect(screen.getAllByRole('button', { name: 'Sweep it' })).toHaveLength(3)
    act(() => screen.getByRole('button', { name: 'Show the map' }).click())
    expect(document.querySelectorAll('[data-part="region"]')).toHaveLength(2)
  })

  it('zooms about its middle, and drags only once it has', () => {
    const region = draw()
    const svg = region('high').closest('svg')!
    const box = svg.parentElement!
    box.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect
    const drag = () => {
      fireEvent.pointerDown(region('high'), { pointerId: 1, clientX: 100, clientY: 50 })
      fireEvent.pointerMove(region('high'), { pointerId: 1, clientX: 140, clientY: 50 })
      fireEvent.pointerUp(region('high'), { pointerId: 1, clientX: 140, clientY: 50 })
      fireEvent.click(region('high'))
    }
    act(() => screen.getByRole('button', { name: 'Zoom in' }).click())
    const [x, y, width] = svg.getAttribute('viewBox')!.split(' ').map(Number)
    expect([x, y, width].map((n) => Math.round(n! * 10) / 10)).toEqual([16.7, 16.7, 66.7])
    drag()
    // A fifth of the map's width, at one and a half times: 13.3 to the left, and the drag chose nothing.
    expect(Number(svg.getAttribute('viewBox')!.split(' ')[0])).toBeCloseTo(3.33, 1)
    expect(region('high').getAttribute('aria-pressed')).toBe('false')
    act(() => screen.getByRole('button', { name: 'Zoom out' }).click())
    expect(svg.getAttribute('viewBox')).toBe('0 0 100 100')
    drag()
    expect(svg.getAttribute('viewBox')).toBe('0 0 100 100')
    expect(region('high').getAttribute('aria-pressed')).toBe('true')
  })

  it('hides a name that would cover another, but never the one chosen', () => {
    // Every name in one spot, and no layout in this DOM to say so.
    const real = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 60, 12)
    try {
      const region = draw({}, town({ high: { region: { path: 'M0 0 L50 0 L50 50 Z', label: [80, 20] } } }))
      const hidden = () => [...document.querySelectorAll('[data-crowded]')].map((one) => one.textContent)
      expect(hidden()).toHaveLength(1)
      for (const [id, other] of [
        ['high', 'Mill Lane'],
        ['mill', 'High Street'],
      ] as const) {
        fireEvent.click(region(id))
        expect(hidden()).toEqual([other])
      }
    } finally {
      HTMLElement.prototype.getBoundingClientRect = real
    }
  })

  it('keeps each holder’s colour as others leave, and says what pale and deep mean', () => {
    const game = town()
    const runner = createRunner(game, startingState(game))
    render(<GameShell runner={runner} layout={storyOf(<RegionMap kind="street" by={{ link: 'custom', stat: 'share' }} />)} />)
    const grocer = () => css(document.querySelector('[data-region="street:mill"]')!, 'hue')
    const before = grocer()
    act(() => void runner.apply({ type: 'action', id: 'shut' }))
    expect(grocer()).toBe(before)
    expect([...document.querySelectorAll('[data-part="region-key-entry"]')].map((one) => one.textContent)).toEqual(['Grocer'])
    cleanup()
    draw({ by: { stat: 'mood' } })
    expect([...document.querySelectorAll('[data-part="region-key-entry"]')].map((one) => one.textContent)).toEqual(['Mood', '0', '100'])
  })

  it('has its outlines checked', () => {
    expect(checkUiHints(town())).toEqual([])
    const wrong = checkUiHints(town({ high: { region: 'url(#x)' }, mill: { region: { path: 'M0 0 Z', label: [120, 3] } } }))
    expect(wrong.map((line) => line.split(': ').at(-1))).toEqual([
      'ui.region is an SVG path in a box 100 by 100, such as "M10 10 L40 12 L38 45 Z", or { path, label }',
      'ui.region label is a point [across, down], each from 0 to 100',
    ])
  })
})
