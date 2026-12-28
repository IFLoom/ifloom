// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRunner, loadGame, type Content } from '@ifloom/engine'
import { freshState } from '@ifloom/engine/testing'
import type { ReactNode } from 'react'
import { GameProvider, GameShell, JournalList } from '../src/index.ts'

afterEach(cleanup)

const town: Content = {
  journalTags: [
    { id: 'news', name: 'News' },
    { id: 'diary', name: 'Diary' },
  ],
  journal: [
    { id: 'leaflets', title: 'Paper everywhere', text: 'Leaflets through every door.', tag: 'news' },
    { id: 'tired', text: 'My feet hurt.', tag: 'diary' },
  ],
}

function playing(content: Content, ...actions: string[]) {
  const { game } = loadGame(
    [
      content,
      {
        actions: [
          { id: 'post', effects: [{ journal: 'leaflets' }, { journal: 'tired' }] },
          { id: 'wait', effects: [{ turn: true }] },
          { id: 'read', effects: [{ panel: 'journal', with: { tag: 'news' } }] },
        ],
      },
    ],
    { id: 'town', title: 'Town' },
  )
  const runner = createRunner(game, freshState(game))
  for (const id of actions) runner.apply({ type: 'action', id })
  return runner
}

const drawn = (list: ReactNode, ...actions: string[]) =>
  render(<GameProvider runner={playing(town, ...actions)}>{list}</GameProvider>).container.textContent ?? ''

describe('JournalList', () => {
  it('lists the entries under the date each was written, newest first', () => {
    const text = drawn(<JournalList />, 'post', 'wait', 'post')
    expect(text.match(/Turn \d/g)).toEqual(['Turn 2', 'Turn 1'])
    expect(text.match(/My feet hurt/g)).toHaveLength(2)
    expect(text).toContain('Paper everywhere')
  })

  it('lists one tag, and only the newest', () => {
    const text = drawn(<JournalList tag="news" limit={1} />, 'post', 'wait', 'post')
    expect(text).not.toContain('My feet hurt')
    expect(text.match(/Turn \d/g)).toEqual(['Turn 2'])
  })

  it('says when nothing is written', () => {
    expect(drawn(<JournalList />)).toBe('Nothing written yet.')
  })
})

describe('the default layout', () => {
  it('has a section that opens the journal, only in a game with entries to write', () => {
    render(<GameShell runner={playing(town, 'post')} />)
    fireEvent.click(screen.getByRole('button', { name: 'Journal' }))
    expect(screen.getByRole('dialog').textContent).toContain('My feet hurt.')
    cleanup()
    render(<GameShell runner={playing({}, 'wait')} />)
    expect(screen.queryByRole('button', { name: 'Journal' })).toBeNull()
  })

  it('opens the journal panel with the tag content gives it', () => {
    render(<GameShell runner={playing(town, 'post', 'read')} />)
    const panel = screen.getByRole('dialog', { name: 'Journal' })
    expect(panel.textContent).toContain('Leaflets through every door.')
    expect(panel.textContent).not.toContain('My feet hurt.')
  })
})
