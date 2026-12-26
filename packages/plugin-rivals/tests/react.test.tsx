import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { createRunner, loadGame, type Content } from '@ifloom/engine'
import { freshState } from '@ifloom/engine/testing'
import { GameProvider } from '@ifloom/react'
import { rivals } from '../src/index.ts'
import { RivalList, rivalsUi } from '../src/react/index.tsx'

const town: Content = {
  kinds: [{ id: 'cafe', label: 'Café', unique: true }],
  entities: [{ id: 'kettle', of: 'cafe', name: 'The Kettle', traits: rivals.rival({ moves: ['bake'] }) }],
  actions: [{ id: 'wait', effects: [{ turn: true }] }],
  data: { rivals: { moves: [{ id: 'bake', score: 1, text: '$rival bakes all night.' }] } },
}

function drawn(turns: number) {
  const { game } = loadGame([town], { id: 'town', title: 'Town', plugins: [rivals()] })
  const runner = createRunner(game, freshState(game))
  for (let n = 0; n < turns; n += 1) runner.apply({ type: 'action', id: 'wait' })
  return renderToString(
    <GameProvider runner={runner} plugins={[rivalsUi]}>
      <RivalList />
    </GameProvider>,
  )
}

describe('the React UI', () => {
  it('lists what the rivals did last turn, and says when there is nothing', () => {
    expect(drawn(0)).toContain('Nothing you’ve heard of.')
    expect(drawn(2).match(/The Kettle bakes all night\./g)).toHaveLength(1)
  })

  it('is a module for the game’s plugins list, with a section and a panel', () => {
    expect(rivalsUi.id).toBe('rivals')
    expect(rivalsUi.layout?.sidebar).toHaveLength(1)
    expect(Object.keys(rivalsUi.panels ?? {})).toEqual(['rivals'])
  })
})
