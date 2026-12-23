// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRunner, loadGame, startingState, type ActionDef, type Game } from '@ifloom/engine'
import { checkUiHints, GameShell } from '../src/index.ts'
import { Reading } from './layouts.tsx'

afterEach(cleanup)

const action = (id: string, group?: string): ActionDef => ({
  id,
  label: id,
  effects: [{ kv: id, to: true }],
  ...(group === undefined ? {} : { ui: { group } }),
})

function market(actions: ActionDef[]): Game {
  return loadGame([{ name: 'market', actions, strings: { 'ui.group.food': 'Food and drink' } }], { id: 'market', title: 'Market' }).game
}

function show(game: Game, keys = false) {
  const runner = createRunner(game, startingState(game))
  render(<GameShell runner={runner} layout={Reading} keys={keys} />)
  return runner
}

const labels = (root: Element) => [...root.querySelectorAll('[data-part="choice-label"] > .flex-1')].map((label) => label.textContent)

describe('ui.group on an action', () => {
  const grouped = [action('soup', 'food'), action('wait'), action('sweep', 'Work'), action('tea', 'food')]

  it('lists each group under its heading, in the order they first come, after the actions with none', () => {
    show(market(grouped))
    const groups = document.querySelector('[data-part="action-groups"]')!
    expect(labels(groups)).toEqual(['wait', 'soup', 'tea', 'sweep'])
    expect(labels(screen.getByRole('region', { name: 'Food and drink' }))).toEqual(['soup', 'tea'])
    // With no string for it, the id is the heading.
    expect(labels(screen.getByRole('region', { name: 'Work' }))).toEqual(['sweep'])
  })

  it('leaves the list as it is when no action has one', () => {
    show(market([action('wait'), action('sweep')]))
    expect(document.querySelector('[data-part="action-groups"]')).toBeNull()
    expect(labels(document.querySelector('[data-part="actions"]')!)).toEqual(['wait', 'sweep'])
  })

  it('numbers the buttons in the order they are shown', () => {
    const runner = show(market(grouped), true)
    expect([...document.querySelectorAll('[data-choice-key]')].map((button) => button.getAttribute('data-choice-key'))).toEqual(['1', '2', '3', '4'])
    fireEvent.keyDown(window, { key: '3' })
    expect(runner.state.kv).toMatchObject({ tea: true })
  })

  it('is checked for being an id', () => {
    expect(checkUiHints(market(grouped))).toEqual([])
    expect(checkUiHints(market([action('soup', 'Food and drink')]))).toEqual([
      'action soup: ui.group is an id of letters, digits, "-" and "_", worded by the string ui.group.<id>',
    ])
  })
})
