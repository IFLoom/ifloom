import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { createRunner, loadGame, type CommandRef, type Content } from '@ifloom/engine'
import { freshState, play } from '@ifloom/engine/testing'
import { GameProvider } from '@ifloom/react'
import { projects } from '../src/index.ts'
import { ProjectBoard, projectsUi } from '../src/react/index.tsx'

const town: Content = {
  kinds: [{ id: 'staff', label: 'Staff', unique: true }],
  entities: [
    { id: 'ana', of: 'staff', name: 'Ana' },
    { id: 'dev', of: 'staff', name: 'Dev' },
  ],
  data: { projects: { projects: [{ id: 'stall', name: 'A stall', who: { of: 'staff', max: 1 }, chance: 60, turns: 2 }] } },
}

const drawn = (...commands: CommandRef[]) => board({}, ...commands)

function board(props: { offers?: boolean }, ...commands: CommandRef[]) {
  const { game } = loadGame([town], { id: 'town', title: 'Town', plugins: [projects()] })
  const runner = createRunner(game, play(freshState(game), game, ...commands))
  return renderToString(
    <GameProvider runner={runner} plugins={[projectsUi]}>
      <ProjectBoard {...props} />
    </GameProvider>,
  )
}

describe('the React UI', () => {
  it('lists what is on offer', () => {
    expect(drawn()).toMatch(/A stall.*Plan it/s)
  })

  it('shows a plan with its people, its chance and why one is refused', () => {
    const html = drawn(projects.plan('stall'), projects.pick('staff:ana'))
    expect(html).toContain('60% chance')
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(html).toContain('Dev · There’s no room for anyone else.')
    expect(html).not.toContain('Plan it')
  })

  it('leaves out what is on offer when told to, and then shows only once something is planned', () => {
    expect(board({ offers: false })).toBe('')
    expect(board({ offers: false }, projects.plan('stall'))).toContain('60% chance')
  })

  it('shows what is under way', () => {
    const html = drawn(projects.plan('stall'), projects.pick('staff:ana'), projects.start())
    expect(html).toContain('2 turns to go')
    expect(html).toContain('Ana · 60% chance')
    expect(html).toContain('Call it off')
  })

  it('is a module for the game’s plugins list, with a section and a panel', () => {
    expect(projectsUi.id).toBe('projects')
    expect(projectsUi.layout?.sidebar).toHaveLength(1)
    expect(Object.keys(projectsUi.panels ?? {})).toEqual(['projects'])
  })
})
