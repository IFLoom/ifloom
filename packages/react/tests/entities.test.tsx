// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import { createRunner, loadGame, startingState } from '@ifloom/engine'
import { EntityTable, GameShell } from '../src/index.ts'
import { storyOf } from './layouts.tsx'

afterEach(cleanup)

/** A café with no places: two members of staff, each with their own numbers, and a way to hire a third. */
function cafe() {
  const { game, problems } = loadGame(
    [
      { name: 'base', actions: [] },
      {
        name: 'cafe',
        kinds: [{ id: 'staff', label: 'Member of staff', plural: 'Staff' }],
        stats: [
          { id: 'morale', label: 'Morale', of: 'staff', start: 60 },
          { id: 'wage', label: 'Wage', of: 'staff', start: 10, format: '£{n}' },
        ],
        entities: [
          { id: 'ana', of: 'staff', name: 'Ana', stats: { wage: 12 } },
          { id: 'ben', of: 'staff', name: 'Ben', description: 'New this week.', image: 'staff/ben' },
        ],
        actions: [{ id: 'hire', label: 'Hire someone', effects: [{ create: 'staff', with: { name: 'Cleo', stats: { morale: 90 } } }] }],
      },
    ],
    { id: 'cafe', title: 'The Café' },
  )
  expect(problems).toEqual([])
  return game
}

describe('EntityTable', () => {
  it('draws a table per kind, a row each, and a row for one hired in play', () => {
    const game = cafe()
    const runner = createRunner(game, startingState(game))
    render(<GameShell runner={runner} layout={storyOf(<EntityTable />)} />)
    const staff = document.querySelector('[data-kind="staff"]') as HTMLElement
    expect(within(staff).getByText('Staff')).toBeTruthy()
    const rows = () => [...staff.querySelectorAll('tbody tr')].map((row) => [...row.querySelectorAll('td')].map((cell) => cell.textContent))
    expect(rows()).toEqual([
      ['Ana', '60', '£12'],
      ['BenNew this week.', '60', '£10'],
    ])
    expect(staff.querySelector('[data-entity="staff:ben"] img')?.getAttribute('src')).toBe('art/staff/ben.jpg')
    expect(staff.querySelector('[data-entity="staff:ana"] img')).toBeNull()
    act(() => void runner.apply({ type: 'action', id: 'hire' }))
    expect(rows()).toEqual([
      ['Ana', '60', '£12'],
      ['BenNew this week.', '60', '£10'],
      ['Cleo', '90', '£10'],
    ])
    expect(staff.querySelector('[data-entity="staff:#1"]')).toBeTruthy()
    expect(staff.querySelector('[data-part="entity-actions"]')).toBeNull()
    // No places: no location panel.
    expect(screen.queryByText('The Café', { selector: 'h3' })).toBeNull()
  })

  it('says who each entity is linked to under its name, with the stats on the link', () => {
    const { game, problems } = loadGame(
      [
        {
          name: 'cafe',
          kinds: [{ id: 'staff', label: 'Staff' }],
          links: [{ id: 'knows', from: 'staff', to: 'staff', both: true, label: 'Knows' }],
          stats: [{ id: 'trust', label: 'Trust', of: 'knows', start: 50, format: '{n}%' }],
          entities: [
            { id: 'ana', of: 'staff', name: 'Ana', links: { knows: ['ben', 'cleo'] } },
            { id: 'ben', of: 'staff', name: 'Ben' },
            { id: 'cleo', of: 'staff', name: 'Cleo' },
            { id: 'dev', of: 'staff', name: 'Dev' },
          ],
        },
      ],
      { id: 'cafe', title: 'The Café' },
    )
    expect(problems).toEqual([])
    render(<GameShell runner={createRunner(game, startingState(game))} layout={storyOf(<EntityTable />)} />)
    const links = (id: string) => document.querySelector(`[data-entity="staff:${id}"] [data-part="entity-links"]`)?.textContent
    expect([links('ana'), links('ben'), links('dev')]).toEqual(['Knows: Ben (trust 50%), Cleo (trust 50%)', 'Knows: Ana (trust 50%)', undefined])
  })

  it('puts the actions on each entity in its row, and does the one pressed', () => {
    const { game } = loadGame(
      [
        {
          name: 'cafe',
          kinds: [{ id: 'staff', label: 'Staff' }],
          stats: [{ id: 'wage', label: 'Wage', of: 'staff', start: 10 }],
          entities: ['ana', 'ben'].map((id) => ({ id, of: 'staff', name: id })),
          actions: [
            { id: 'raise', each: { of: 'staff', as: 'one' }, label: 'Pay $one more', once: { per: 'turn' }, effects: [{ stat: 'wage', of: '$', by: 2 }] },
          ],
        },
      ],
      { id: 'cafe', title: 'The Café' },
    )
    const runner = createRunner(game, startingState(game))
    render(<GameShell runner={runner} layout={storyOf(<EntityTable />)} />)
    const row = (id: string) => within(document.querySelector(`[data-entity="staff:${id}"]`) as HTMLElement)
    act(() => row('ben').getByRole('button', { name: 'Pay ben more' }).click())
    expect(row('ben').getByText('12')).toBeTruthy()
    expect(row('ana').getByText('10')).toBeTruthy()
    expect((row('ben').getByRole('button') as HTMLButtonElement).disabled).toBe(true)
    expect((row('ana').getByRole('button') as HTMLButtonElement).disabled).toBe(false)
  })
})
