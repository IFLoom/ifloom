import { describe, expect, it } from 'vitest'
import { createRunner, loadGame, startingState, type Content } from '@ifloom/engine'
import { replayFile } from '../src/index.ts'

const content: Content = {
  name: 'well',
  introScene: 'well',
  stats: [{ id: 'coins', label: 'Coins', start: 3 }],
  scenes: [
    {
      id: 'well',
      title: 'The well',
      body: [{ text: 'Coins glint at the bottom.' }],
      choices: [
        {
          id: 'toss',
          label: 'Toss one in',
          blocked: [{ when: { stat: 'coins', lte: 0 }, reason: 'Nothing left to toss.' }],
          effects: [{ stat: 'coins', by: -1 }],
        },
      ],
    },
  ],
}
const wells = (start = 3) => loadGame([{ ...content, stats: [{ id: 'coins', label: 'Coins', start }] }], { id: 'well', title: 'Well' }).game

function played(times: number) {
  const game = wells()
  const runner = createRunner(game, startingState(game, { seed: 5 }))
  for (let n = 0; n < times; n += 1) expect(runner.apply({ type: 'choose', id: 'toss' }).ok).toBe(true)
  return { game, runner }
}

describe('ifloom replay', () => {
  it('plays an exported play to the state in the file, and prints the last screens', () => {
    const { game, runner } = played(3)
    const out = replayFile(game, runner.exportPlay(), { screens: 2 })
    expect(out.ok).toBe(true)
    expect(out.text.match(/# The well/g)).toHaveLength(2)
    expect(out.text.match(/^> /gm)).toHaveLength(1)
    expect(out.text).toContain('Played 3 commands, to the state in the file.')
    expect(replayFile(game, runner.exportPlay(), { screens: 1 }).text.match(/# The well/g)).toHaveLength(1)
  })

  it('plays a bare command log', () => {
    const { game, runner } = played(1)
    expect(replayFile(game, JSON.stringify(runner.log()))).toMatchObject({ ok: true, text: expect.stringContaining('Played 1 command.') })
  })

  it('says where it stops, and what came out different', () => {
    const { game, runner } = played(2)
    const log = runner.log()
    const file = JSON.parse(runner.exportPlay())
    const short = { ...file, log: { ...log, start: { ...log.start, stats: { coins: 1 } } } }
    const stopped = replayFile(game, JSON.stringify(short))
    expect(stopped.ok).toBe(false)
    expect(stopped.text).toContain('refused: Nothing left to toss.')
    expect(stopped.text).toContain('Stopped at command 2 of 2')
    const other = { ...file, state: { ...file.state, stats: { coins: 9 } } }
    expect(replayFile(game, JSON.stringify(other))).toMatchObject({ ok: false, text: expect.stringContaining("different from the file's in: stats.") })
  })

  it('refuses a file it cannot play, saying why', () => {
    const { game, runner } = played(1)
    const { log: _log, ...save } = JSON.parse(runner.exportPlay())
    expect(replayFile(game, 'not json')).toEqual({ ok: false, text: 'That file is not JSON.' })
    expect(replayFile(game, '{}').text).toContain('neither a save')
    expect(replayFile(game, JSON.stringify(save)).text).toContain('no command log')
    expect(replayFile(game, JSON.stringify({ ...runner.log(), game: 'pond' })).text).toContain('played in "pond"')
  })
})
