import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { createRunner, loadGame, type Content } from '@ifloom/engine'
import { freshState } from '@ifloom/engine/testing'
import { GameProvider } from '@ifloom/react'
import { journal } from '../src/index.ts'
import { JournalList, journalUi, type JournalListProps } from '../src/react/index.tsx'

const town: Content = {
  actions: [
    { id: 'post', effects: [journal.write('leaflets'), journal.write('tired')] },
    { id: 'wait', effects: [{ turn: true }] },
  ],
  data: {
    journal: {
      tags: [
        { id: 'news', name: 'News' },
        { id: 'diary', name: 'Diary' },
      ],
      entries: [
        { id: 'leaflets', title: 'Paper everywhere', text: 'Leaflets through every door.', tag: 'news' },
        { id: 'tired', text: 'My feet hurt.', tag: 'diary' },
      ],
    },
  },
}

function drawn(props: JournalListProps, ...actions: string[]) {
  const { game } = loadGame([town], { id: 'town', title: 'Town', plugins: [journal()] })
  const runner = createRunner(game, freshState(game))
  for (const id of actions) runner.apply({ type: 'action', id })
  return renderToString(
    <GameProvider runner={runner} plugins={[journalUi]}>
      <JournalList {...props} />
    </GameProvider>,
  )
}

describe('the React UI', () => {
  it('lists the entries under the date each was written, newest first', () => {
    const html = drawn({}, 'post', 'wait', 'post')
    expect(html.match(/Turn \d/g)).toEqual(['Turn 2', 'Turn 1'])
    expect(html.match(/My feet hurt/g)).toHaveLength(2)
    expect(html).toContain('Paper everywhere')
  })

  it('lists one tag, and only the newest', () => {
    const html = drawn({ tag: 'news', limit: 1 }, 'post', 'wait', 'post')
    expect(html).not.toContain('My feet hurt')
    expect(html.match(/Turn \d/g)).toEqual(['Turn 2'])
  })

  it('says when nothing is written', () => {
    expect(drawn({})).toContain('Nothing written yet.')
  })

  it('is a module for the game’s plugins list, with a section and a panel', () => {
    expect(journalUi.id).toBe('journal')
    expect(journalUi.layout?.sidebar).toHaveLength(1)
    expect(Object.keys(journalUi.panels ?? {})).toEqual(['journal'])
  })
})
