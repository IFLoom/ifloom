import { describe, expect, it } from 'vitest'
import { describeProblem } from '../../src/check.ts'
import { holds } from '../../src/condition.ts'
import { startingState } from '../../src/intake.ts'
import { linkedTo } from '../../src/links.ts'
import { loadGame, type Content } from '../../src/loader.ts'
import { apply, applyEffects } from '../../src/reduce.ts'
import { statValue, type StatDef } from '../../src/stats.ts'
import type { Effect, GameState } from '../../src/types.ts'
import { view } from '../../src/view.ts'

/** Streets, and the cafés that split each one's custom between them. */
const street = (custom: Partial<StatDef> = {}, more: Partial<Content> = {}) =>
  loadGame(
    [
      {
        name: 'street',
        kinds: [
          { id: 'street', label: 'Street', unique: true },
          { id: 'cafe', label: 'Café', unique: true },
        ],
        links: [{ id: 'trade', from: 'street', to: 'cafe', label: 'Custom' }],
        stats: [{ id: 'custom', label: 'Custom', of: 'trade', share: 100, format: '{n}%', ...custom }],
        entities: [
          { id: 'high', of: 'street', name: 'High Street', links: { trade: { corner: { custom: 50 }, station: { custom: 30 }, park: { custom: 20 } } } },
          { id: 'mill', of: 'street', name: 'Mill Lane', links: { trade: ['corner', 'station', 'park'] } },
          { id: 'quay', of: 'street', name: 'The Quay' },
          ...['corner', 'station', 'park', 'new'].map((id) => ({ id, of: 'cafe', name: id })),
        ],
        ...more,
      },
    ],
    { id: 'street', title: 'Street' },
  )
type Loaded = ReturnType<typeof street>['game']
const shares = (state: GameState, game: Loaded, of = 'street:high') =>
  linkedTo(state, game, 'trade', of).map((cafe) => Number(statValue(state, game, 'custom', of, cafe).toFixed(6)))
const custom = (toward: string, change: object, of = 'street:high'): Effect => ({ stat: 'custom', of, toward: `cafe:${toward}`, ...change }) as Effect
const join = (toward: string, to = true, of = 'street:high'): Effect => ({ link: 'trade', of, toward: `cafe:${toward}`, to })

describe('shares of a whole', () => {
  it('start as content gives them, or equal when it gives none', () => {
    const { game, problems } = street()
    const state = startingState(game)
    expect(problems).toEqual([])
    expect(shares(state, game)).toEqual([50, 30, 20])
    expect(shares(state, game, 'street:mill')).toEqual([33.333333, 33.333333, 33.333333])
    expect(shares(state, game, 'street:quay')).toEqual([])
  })

  it('take from the others in proportion, and give back the same way', () => {
    const { game } = street()
    const raised = applyEffects(startingState(game), game, [custom('corner', { by: 25 })])
    expect(shares(raised, game)).toEqual([75, 15, 10])
    expect(shares(applyEffects(raised, game, [custom('corner', { to: 50 })]), game)).toEqual([50, 30, 20])
    // Another street's are its own.
    expect(shares(raised, game, 'street:mill')).toEqual([33.333333, 33.333333, 33.333333])
  })

  it('stay from 0 to the total, and split equally from nothing', () => {
    const { game } = street()
    const all = applyEffects(startingState(game), game, [custom('corner', { by: 500 })])
    expect(shares(all, game)).toEqual([100, 0, 0])
    expect(shares(applyEffects(all, game, [custom('corner', { by: -10 })]), game)).toEqual([90, 5, 5])
    expect(shares(applyEffects(all, game, [custom('station', { by: 80, upTo: 40 })]), game)).toEqual([60, 40, 0])
    expect(holds(all, game, { stat: 'custom', of: 'street:high', toward: 'cafe:corner', gte: 100 })).toBe(true)
  })

  it('pass to the others when a link is parted or a café closes, and a new one starts with none', () => {
    const { game } = street()
    const state = startingState(game)
    expect(shares(applyEffects(state, game, [join('station', false)]), game)).toEqual([71.428571, 28.571429])
    expect(shares(applyEffects(state, game, [{ remove: 'cafe:corner' }]), game)).toEqual([60, 40])
    expect(shares(applyEffects(state, game, [join('new')]), game)).toEqual([50, 30, 20, 0])
    // Beside links that have only ever been equal, too.
    expect(shares(applyEffects(state, game, [join('new', true, 'street:mill')]), game, 'street:mill')).toEqual([33.333333, 33.333333, 33.333333, 0])
    // The first holds it all, and keeps it when a second comes.
    const one = applyEffects(state, game, [join('new', true, 'street:quay')])
    expect(shares(one, game, 'street:quay')).toEqual([100])
    expect(shares(applyEffects(one, game, [custom('new', { by: -30 }, 'street:quay')]), game, 'street:quay')).toEqual([100])
    expect(shares(applyEffects(one, game, [join('park', true, 'street:quay')]), game, 'street:quay')).toEqual([100, 0])
    // Making a link that's there changes nothing.
    expect(applyEffects(state, game, [join('corner')])).toEqual(state)
  })

  it('go to a street made in play as they are given, or equally', () => {
    const { game } = street()
    const made = applyEffects(startingState(game), game, [
      { create: 'street', with: { id: 'dock', name: 'Dock Road', links: { trade: { corner: { custom: 60 }, park: { custom: 40 } } } } },
      { create: 'street', with: { id: 'lane', name: 'Back Lane', links: { trade: ['corner', 'park'] } } },
    ])
    expect(shares(made, game, 'street:dock')).toEqual([60, 40])
    expect(shares(made, game, 'street:lane')).toEqual([50, 50])
  })

  it('still add up as whole numbers', () => {
    const { game } = street({ round: 'round' })
    expect(shares(startingState(game), game, 'street:mill')).toEqual([34, 33, 33])
    // A write moves the shares underneath, not the rounded ones.
    let state = startingState(game)
    let seed = 7
    for (let turn = 0; turn < 400; turn += 1) {
      seed = (seed * 16807) % 2147483647
      state = applyEffects(state, game, [custom(['corner', 'station', 'park'][seed % 3]!, { by: ((seed % 1000) - 500) / 9 })])
      const now = shares(state, game)
      expect(now.reduce((a, b) => a + b, 0)).toBe(100)
      expect(now.every((share) => Number.isInteger(share) && share >= 0 && share <= 100)).toBe(true)
    }
  })

  it('are in the view with their range, and every one that moved is in view.changes', () => {
    const { game, problems } = street(
      { round: 'round' },
      {
        changes: { stats: ['custom'] },
        actions: [
          { id: 'sale', label: 'Have a sale', effects: [custom('corner', { by: 25 })] },
          { id: 'close', label: 'Close', effects: [{ remove: 'cafe:park' }] },
        ],
      },
    )
    expect(problems).toEqual([])
    const state = startingState(game)
    const high = view(state, game).entities.find((kind) => kind.id === 'street')!.entries[0]!
    expect(high.links[0]!.entries.map((far) => far.stats[0])).toMatchObject([{ text: '50%', min: 0, max: 100 }, { text: '30%' }, { text: '20%' }])
    const moved = (id: string) =>
      view(apply(state, game, { type: 'action', id }).state, game)
        .changes.filter((change) => change.of === 'street:high')
        .map((change) => [change.name, change.text])
    expect(moved('sale')).toEqual([
      ['High Street · corner', '+25%'],
      ['High Street · station', '-15%'],
      ['High Street · park', '-10%'],
    ])
    expect(moved('close')).toEqual([
      ['High Street · corner', '+13%'],
      ['High Street · station', '+7%'],
    ])
  })

  it('are reported when they cannot work', () => {
    const problems = (stat: Partial<StatDef>, more?: Partial<Content>) =>
      street(stat, more).problems.map((one) => describeProblem(one).replace('street · ', ''))
    const range = (field: string) => `stat custom · has a share, which runs from 0 to its total, so it takes no ${field}`
    expect(problems({ min: 5, start: 10 })).toEqual([range('min'), range('start')])
    expect(problems({ share: 0 })).toEqual(['stat custom · share is a total above 0'])
    expect(problems({ share: 90 })).toEqual(['entity street:high · link "trade" has shares of "custom" that add up to 100, not 90'])
    const both: Partial<Content> = { links: [{ id: 'trade', from: 'street', to: 'street', both: true }], entities: [] }
    expect(problems({}, both)).toEqual([`stat custom · has a share on "trade", which is both ways: neither end is the one it's split for`])
    expect(problems({ of: 'cafe' }, { entities: [] })).toEqual([
      'stat custom · has a share, which is split between the links of one entity: its of has to name a link',
    ])
  })
})
