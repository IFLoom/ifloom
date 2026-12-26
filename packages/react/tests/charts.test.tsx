// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRunner, loadGame, startingState, type EntityDef } from '@ifloom/engine'
import type { ReactNode } from 'react'
import { GameShell, LinkBoard, StatChart, checkUiHints } from '../src/index.ts'
import { storyOf } from './layouts.tsx'

afterEach(cleanup)

/** A café whose till and mood move each week, with two cooks and two dishes. */
function cafe(ui: Partial<Record<'ana' | 'soup', EntityDef['ui']>> = {}) {
  const { game, problems } = loadGame(
    [
      {
        name: 'cafe',
        kinds: [
          { id: 'staff', label: 'Staff', unique: true },
          { id: 'dish', label: 'Dish' },
        ],
        links: [
          { id: 'cooks', from: 'staff', to: 'dish', label: 'Cooks' },
          { id: 'friends', from: 'staff', to: 'staff', both: true, label: 'Friends with' },
        ],
        stats: [
          { id: 'coins', label: 'Coins', start: 100, max: 9999, format: '£{n}', history: 3 },
          { id: 'mood', label: 'Mood', start: 50, history: 3 },
          { id: 'luck', label: 'Luck', start: 5 },
          { id: 'skill', label: 'Skill', of: 'staff', start: 1, history: 3 },
          { id: 'practice', label: 'Practice', of: 'cooks', max: 10, history: 3 },
        ],
        entities: [
          { id: 'ana', of: 'staff', name: 'Ana', links: { cooks: { soup: { practice: 10 }, toast: { practice: 0 } }, friends: ['dev'] }, ui: ui.ana },
          { id: 'dev', of: 'staff', name: 'Dev' },
          { id: 'soup', of: 'dish', name: 'Soup', ui: ui.soup },
          { id: 'toast', of: 'dish', name: 'Toast' },
        ],
        actions: [
          {
            id: 'week',
            label: 'End the week',
            effects: [{ stat: 'coins', by: 40 }, { stat: 'mood', by: -5 }, { turn: true }],
          },
        ],
      },
    ],
    { id: 'cafe', title: 'Café' },
  )
  expect(problems).toEqual([])
  return game
}

function show(children: ReactNode, weeks = 0, game = cafe()) {
  const runner = createRunner(game, startingState(game))
  const week = () => act(() => void runner.apply({ type: 'action', id: 'week' }))
  render(<GameShell runner={runner} layout={storyOf(children)} />)
  for (let n = 0; n < weeks; n += 1) week()
  return { week }
}
const part = (name: string) => document.querySelector(`[data-part="${name}"]`) as HTMLElement
const parts = (name: string) => [...document.querySelectorAll(`[data-part="${name}"]`)].map((one) => one.textContent)
const plot = () => screen.getByRole('img')

describe('StatChart', () => {
  it('draws a line for each stat with a past, and says what each did', () => {
    show(<StatChart stats={['coins', 'mood', 'luck', 'nobody']} />, 2)
    expect(parts('stat-chart-line')).toEqual(['Coins £180 up £80 from the start', 'Mood 40 down 10 from the start'])
    expect(plot().getAttribute('aria-label')).toBe('Coins £180, up £80 from the start. Mood 40, down 10 from the start')
    const lines = [...document.querySelectorAll('[data-chart-line]')]
    expect(lines.map((line) => line.getAttribute('points')!.split(' ').length)).toEqual([4, 4])
    // One scale of round numbers for both.
    expect([...part('stat-chart-scale').children].map((tick) => tick.textContent)).toEqual(['£0', '£50', '£100', '£150', '£200'])
  })

  it('takes its own entity’s colour, or that of its place in the list', () => {
    const colours = () =>
      [...document.querySelectorAll<SVGElement>('[data-chart-line]')].map(
        (line) => line.style.getPropertyValue('--ifloom-chart-hue') || line.style.getPropertyValue('--chart'),
      )
    const practice = (dish: string) => ({ stat: 'practice', of: 'staff:ana', toward: `dish:${dish}` })
    const game = cafe({ ana: { hue: 30 }, soup: { hue: 145 } })
    // A stat that isn't there keeps its place, so the one after it keeps its colour.
    show(<StatChart stats={['coins', 'nobody', 'mood', { stat: 'skill', of: 'staff:ana' }]} />, 2, game)
    expect(colours()).toEqual(['var(--chart-1)', 'var(--chart-3)', '30'])
    cleanup()
    // Two lines from one entity are told apart by the other end, and one with no colour there by its place.
    show(<StatChart stats={[practice('soup'), practice('toast')]} />, 2, game)
    expect(colours()).toEqual(['145', 'var(--chart-2)'])
  })

  it('reads out any turn by the arrow keys, and goes back to now without the focus', () => {
    show(<StatChart stats={['coins']} />, 2)
    expect(part('stat-chart-tip')).toBeNull()
    fireEvent.keyDown(plot(), { key: 'ArrowLeft' })
    expect(part('stat-chart-tip').textContent).toBe('last turn£180 Coins')
    fireEvent.keyDown(plot(), { key: 'ArrowLeft' })
    expect(part('stat-chart-tip').textContent).toBe('2 turns ago£140 Coins')
    for (let n = 0; n < 5; n += 1) fireEvent.keyDown(plot(), { key: 'ArrowLeft' })
    expect(part('stat-chart-tip').textContent).toBe('the start£100 Coins')
    fireEvent.blur(plot())
    expect(part('stat-chart-tip')).toBeNull()
  })

  it('swaps for a table, now first', () => {
    show(<StatChart stats={['coins', 'mood']} />, 1)
    fireEvent.click(screen.getByRole('button', { name: 'Show the numbers' }))
    const rows = [...part('stat-chart-table').querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent))
    expect(rows).toEqual([
      ['now', '£140', '45'],
      ['last turn', '£140', '45'],
      ['the start', '£100', '50'],
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Show the chart' }))
    expect(plot()).toBeTruthy()
  })

  it('marks what happened at the end of the turn it happened in, and drops what is older than the chart', () => {
    const marks = [
      { turn: 0, label: 'Opening day' },
      { turn: 4, label: 'The new menu' },
      { turn: 5, label: 'Today' },
      { turn: 9, label: 'Not yet' },
    ]
    show(<StatChart stats={['coins']} marks={marks} />, 5)
    expect([...part('stat-chart-marks').children].map((mark) => mark.textContent)).toEqual(['last turn: The new menu', 'now: Today'])
  })

  it("draws an entity's stat and a link's, named after them unless they are given a label", () => {
    show(
      <StatChart
        stats={[
          { stat: 'skill', of: 'staff:ana' },
          { stat: 'practice', of: 'staff:ana', toward: 'dish:soup' },
          { stat: 'skill', of: 'staff:dev', label: 'Dev' },
        ]}
      />,
    )
    expect(parts('stat-chart-line')).toEqual([
      'Ana, skill 1 the same as the start',
      'Ana – Soup, practice 10 the same as the start',
      'Dev 1 the same as the start',
    ])
  })

  it('draws on the scale it is given, and nothing for a stat with no past', () => {
    show(<StatChart stats={['mood']} range={[0, 100]} />)
    expect([...part('stat-chart-scale').children].map((tick) => tick.textContent)).toEqual(['0', '50', '100'])
    cleanup()
    show(<StatChart stats={['luck']} />, 2)
    expect(part('stat-chart')).toBeNull()
  })
})

describe('LinkBoard', () => {
  const lines = () => [...document.querySelectorAll('line[data-link]')] as SVGLineElement[]

  it('joins linked entities, once for a link seen from both ends, and says so in words', () => {
    show(<LinkBoard kinds={['staff', 'dish']} stat="practice" />)
    expect(parts('link-board-card')).toEqual(['Ana', 'Dev', 'Soup', 'Toast'])
    expect([...part('link-board-list').children].map((line) => line.textContent)).toEqual([
      'Ana · Cooks: Soup (practice 10)',
      'Ana · Cooks: Toast (practice 0)',
      'Ana · Friends with: Dev',
    ])
    // Thickest at the stat's highest, thinnest at its lowest, and plain for a link without it.
    expect(lines().map((line) => line.getAttribute('stroke-width'))).toEqual(['8', '1', '2'])
  })

  it('has a line and words for each way of a link that goes one way', () => {
    const { game } = loadGame(
      [
        {
          kinds: [{ id: 'staff', label: 'Staff', unique: true }],
          links: [{ id: 'trusts', from: 'staff', to: 'staff', label: 'Trusts' }],
          stats: [{ id: 'trust', label: 'Trust', of: 'trusts' }],
          entities: [
            { id: 'ana', of: 'staff', name: 'Ana', links: { trusts: { dev: { trust: 80 } } } },
            { id: 'dev', of: 'staff', name: 'Dev', links: { trusts: { ana: { trust: 20 } } } },
          ],
        },
      ],
      { id: 'cafe', title: 'Café' },
    )
    show(<LinkBoard kinds={['staff']} stat="trust" />, 0, game)
    expect([...part('link-board-list').children].map((line) => line.textContent)).toEqual(['Ana · Trusts: Dev (trust 80)', 'Dev · Trusts: Ana (trust 20)'])
  })

  it('draws only the links and kinds it is given', () => {
    show(<LinkBoard kinds={['staff']} links={['cooks']} />)
    expect(parts('link-board-card')).toEqual(['Ana', 'Dev'])
    expect(lines()).toEqual([])
    cleanup()
    show(<LinkBoard kinds={['nobody']} />)
    expect(part('link-board')).toBeNull()
  })

  it('picks out the lines of the card chosen, and shows that card', () => {
    show(<LinkBoard kinds={['staff', 'dish']} />)
    expect(screen.getByText('Choose a card to see more.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Soup' }))
    expect(lines().map((line) => line.dataset.on)).toEqual(['true', 'false', 'false'])
    expect(part('entity-card').dataset.entity).toBe('dish:soup')
    fireEvent.click(screen.getByRole('button', { name: 'Soup' }))
    expect(part('entity-card')).toBeNull()
  })

  it('puts a card where its hint says, and the rest round a circle', () => {
    show(<LinkBoard kinds={['dish']} />, 0, cafe({ soup: { at: [10, 90] } }))
    const [soup, toast] = [...document.querySelectorAll('[data-part="link-board-card"]')] as HTMLElement[]
    expect([soup!.style.left, soup!.style.top]).toEqual(['10%', '90%'])
    expect([toast!.style.left, toast!.style.top]).toEqual(['50%', '12%'])
  })

  it('reports a place that is not one', () => {
    expect(checkUiHints(cafe({ soup: { at: [10, 90] } }))).toEqual([])
    expect(checkUiHints(cafe({ soup: { at: [10, 190] } })).join()).toContain('ui.at is a point [across, down], each from 0 to 100')
  })
})
