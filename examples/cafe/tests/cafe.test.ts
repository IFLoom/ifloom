/** The Corner Café, played a few weeks: the management shape needs entities, `each`, `count` and a turn. */
import { describe, expect, it } from 'vitest'
import { apply, entitiesOf, holds, linkedTo, startingState, statValue, view, type Command, type GameState } from '@ifloom/engine'
import { cornerCafe } from '../src/game.ts'

const { game, problems } = cornerCafe()

function play(state: GameState, ...commands: Command[]): GameState {
  for (const command of commands) {
    const out = apply(state, game, command)
    expect(out.reason).toBeUndefined()
    state = out.state
  }
  return state
}

const act = (id: string): Command => ({ type: 'action', id })
const open = (): GameState => play(startingState(game), { type: 'choose', id: 'begin' })

describe('The Corner Café', () => {
  it('loads with no places, characters or clock, and shows its staff and menu', () => {
    expect(problems).toEqual([])
    const shown = view(open(), game)
    expect(shown.stats.map((stat) => stat.text)).toEqual(['£120', '20'])
    expect(shown.entities.find((kind) => kind.id === 'staff')!.entries.map((entry) => entry.name)).toEqual(['Ana'])
    expect(shown.entities.find((kind) => kind.id === 'dish')!.plural).toBe('Menu')
    expect(shown.entities.find((kind) => kind.id === 'dish')!.entries.map((entry) => entry.stats.map((stat) => stat.text))).toEqual([
      ['£4', '2'],
      ['£6', '3'],
    ])
    expect(shown.actions.map((action) => action.id)).toEqual(['end-week', 'lunch', 'afternoon', 'soup', 'hire'])
  })

  it('hires in play: each new member of staff gets their own numbers and the next id', () => {
    let state = play(open(), act('hire'))
    expect(view(state, game).scene.body).toContain('Wages are 12 a week already.')
    state = play(state, { type: 'choose', id: 'dev' }, act('hire'), { type: 'choose', id: 'fen' })
    expect(entitiesOf(state, game, 'staff')).toEqual(['staff:ana', 'staff:#1', 'staff:#2'])
    // Ana is declared, so the save keeps only what changed about her; Dev was hired in play, with his own numbers.
    expect(state.entities.staff['#1']).toEqual({ name: 'Dev', stats: { skill: 2, morale: 80, wage: 8 } })
    expect(holds(state, game, { count: 'staff', gte: 3 })).toBe(true)
    state = play(state, act('hire'), { type: 'choose', id: 'dev' })
    expect(apply(state, game, act('hire')).reason).toBe('There is no room behind the counter.')
  })

  it('ends a week: takings in, wages out, everyone a little more tired, and the turn moves on', () => {
    const before = open()
    const after = play(before, act('end-week'))
    expect(after.turn).toBe(1)
    // Ten covers, plus Ana's skill twice, plus reputation over five: 24, at £26 a cover, over ten.
    expect(after.stats.coins).toBe(120 + Math.round((24 * 26) / 10) - 12)
    expect(statValue(after, game, 'morale', 'staff:ana')).toBe(52)
  })

  it('loses staff whose morale runs out, and says so when nobody is left', () => {
    let state = open()
    for (let week = 0; week < 6; week += 1) state = play(state, act('end-week'))
    expect(entitiesOf(state, game, 'staff')).toEqual([])
    expect(state.notices.map((notice) => notice.title)).toContain('Nobody to open up tomorrow.')
    // With nobody in the kitchen nothing sells, but nobody is paid either.
    const coins = state.stats.coins
    expect(play(state, act('end-week')).stats.coins).toBe(coins)
  })

  it('keeps a team that is looked after, and a happy team earns a review once', () => {
    let state = play(open(), act('hire'), { type: 'choose', id: 'dev' })
    state = play(state, act('lunch'))
    expect(state.stats.reputation).toBe(30)
    expect(state.notices.map((notice) => notice.title)).toEqual(['A glowing review in the local paper.'])
    for (let week = 0; week < 6; week += 1) state = play(state, act('lunch'), act('end-week'))
    expect(entitiesOf(state, game, 'staff')).toEqual(['staff:ana', 'staff:#1'])
    expect(state.stats.reputation).toBe(30)
  })

  it('sends home whoever is most tired, once a week, and nobody else', () => {
    let state = play(open(), act('hire'), { type: 'choose', id: 'dev' })
    const morale = () => [statValue(state, game, 'morale', 'staff:ana'), statValue(state, game, 'morale', 'staff:#1')]
    expect(morale()).toEqual([60, 80])
    state = play(state, act('afternoon'))
    expect(morale()).toEqual([80, 80])
    expect(state.notices.map((notice) => notice.title)).toContain('Ana takes the afternoon off.')
    expect(apply(state, game, act('afternoon')).reason).toBe('Someone has gone home already this week.')
  })

  it('gives a raise to one of the staff, once a week each, from their own row', () => {
    const state = play(open(), act('hire'), { type: 'choose', id: 'dev' })
    const rows = (now: typeof state) => view(now, game).entities.find((kind) => kind.id === 'staff')!.entries
    expect(rows(state).map((row) => row.actions.map((action) => action.label))).toEqual([['Give a raise'], ['Give a raise', 'Teach the soup']])
    const after = play(state, rows(state)[0]!.actions[0]!.command)
    expect([statValue(after, game, 'wage', 'staff:ana'), statValue(after, game, 'wage', 'staff:#1')]).toEqual([14, 8])
    expect(rows(after).map((row) => row.actions[0]!.disabled)).toEqual(['Ana had a raise this week.', undefined])
  })

  it('sells only what someone can cook, and one cook can teach another', () => {
    const cooks = (now: GameState, ref: string) =>
      view(now, game)
        .entities.find((kind) => kind.id === 'staff')!
        .entries.find((row) => row.ref === ref)!
        .links[0]!.entries.map((dish) => [dish.name, dish.stats[0]!.text])
    let state = play(open(), act('hire'), { type: 'choose', id: 'dev' })
    expect(cooks(state, 'staff:ana')).toEqual([
      ['Cheese on toast', '9 weeks'],
      ['Soup of the day', '6 weeks'],
    ])
    expect(cooks(state, 'staff:#1')).toEqual([['Cheese on toast', '0 weeks']])
    const taught = play(state, { type: 'action', id: 'teach-soup', of: 'staff:#1' }, act('end-week'))
    expect(cooks(taught, 'staff:#1')).toEqual([
      ['Cheese on toast', '1 week'],
      ['Soup of the day', '1 week'],
    ])
    // Untaught, Dev alone sells only the toast: 14 covers and reputation's 4, at £8 a cover, over ten.
    state = { ...state, removed: ['staff:ana'] }
    expect(linkedTo(state, game, 'cooks', 'dish:soup', 'toward')).toEqual([])
    expect(apply(state, game, { type: 'action', id: 'teach-soup', of: 'staff:#1' }).reason).toBe('Nobody knows it well enough to teach.')
    expect(play(state, act('end-week')).stats.coins).toBe(120 + Math.round((18 * 8) / 10) - 8)
  })

  it('says when the till holds less than it did a month before', () => {
    let state = play(open(), act('hire'), { type: 'choose', id: 'nobody' })
    for (let week = 0; week < 4; week += 1) state = play(state, act('lunch'), act('end-week'))
    const till = view(state, game).statsById.coins!
    // What it held as each week began: the first, then the four since.
    expect(till.history).toHaveLength(5)
    expect([till.history![0], till.history!.at(-1)]).toEqual([120, till.value])
    const low = play({ ...state, history: { coins: { player: [999, 999, 999, 999, 999] } } }, act('end-week'))
    expect(low.notices.map((notice) => notice.title)).toContain('There is less in the till than a month ago.')
    expect(state.notices.map((notice) => notice.title)).not.toContain('There is less in the till than a month ago.')
  })

  it('sells to the regulars that leaflets bring in, a street at a time', () => {
    const state = play(open(), act('hire'), { type: 'choose', id: 'nobody' })
    const street = (now: GameState, id: string) =>
      view(now, game)
        .entities.find((kind) => kind.id === 'street')!
        .entries.find((entry) => entry.id === id)!
    const told = play(state, street(state, 'mill').actions[0]!.command)
    expect([street(told, 'mill').stats[0]!.value, street(told, 'high').stats[0]!.value]).toEqual([10, 0])
    expect(told.stats.coins).toBe(state.stats.coins! - 8)
    expect([street(told, 'mill').actions[0]!.disabled, street(told, 'high').actions[0]!.disabled]).toEqual([
      'That street has had this week’s leaflets.',
      undefined,
    ])
    // One more cover for every ten regulars.
    expect(play(told, act('end-week')).stats.coins).toBeGreaterThan(play(state, act('end-week')).stats.coins! - 8)
  })

  it('writes the news in the book, and keeps the name of someone who has left', () => {
    let state = play(open(), act('hire'), { type: 'choose', id: 'dev' })
    const book = () => view(state, game).plugins.journal!.entries.map(({ title, text, turn }) => [turn, title, text])
    expect(book()).toEqual([[0, 'Dev starts', 'Dev starts behind the counter, on £8 a week.']])
    for (let week = 0; week < 9; week += 1) state = play(state, act('end-week'))
    expect(entitiesOf(state, game, 'staff')).toEqual([])
    const titles = book().map(([, title]) => title)
    expect(titles).toContain('Ana leaves')
    expect(titles).toContain('Dev leaves')
    expect(book().at(-1)).toEqual([0, 'Dev starts', 'Dev starts behind the counter, on £8 a week.'])
  })

  it('sends staff out on a stall, which keeps them busy and may not come off', () => {
    const state = play(open(), act('hire'), { type: 'choose', id: 'dev' })
    const work = (now: GameState) => view(now, game).plugins.projects!
    const [stall, repaint] = work(state).offers
    const planned = play(state, stall!.targets.find((street) => street.name === 'Mill Lane')!.plan.command)
    const ana = work(planned).plan!.people[0]!
    expect([work(planned).plan!.chance, ana.name]).toEqual([35, 'Ana'])
    const sent = play(planned, ana.choice.command)
    // Ana's skill of 5, at 8 a point.
    expect(work(sent).plan!.chance).toBe(75)
    const out = play(sent, work(sent).plan!.start.command)
    expect(out.stats.coins).toBe(state.stats.coins! - 20)
    // The front needs two, and one of them is on Mill Lane.
    expect(work(play(out, repaint!.plan!.command)).plan!.people.map((one) => one.choice.disabled)).toEqual(['Busy on something else.', undefined])
    const over = play(out, act('end-week'))
    const came = statValue(over, game, 'regulars', 'street:mill') === 25
    expect(view(over, game).plugins.journal!.entries[0]!.title).toBe(came ? 'A stall on Mill Lane' : 'Rained off')
  })

  it('has a rival across the road, which opens after a month and goes after the regulars', () => {
    let state = play(open(), act('hire'), { type: 'choose', id: 'nobody' })
    const heard = () => view(state, game).plugins.rivals!.last.map((one) => one.text)
    for (let week = 0; week < 3; week += 1) {
      state = play(state, act('lunch'), act('end-week'))
      expect(heard()).toEqual([])
    }
    // Nobody to poach, so all it can do is do itself up.
    state = play(state, act('lunch'), act('end-week'))
    expect(heard()).toEqual(['The Copper Kettle has new chairs again.'])
    const regulars = () => entitiesOf(state, game, 'street').reduce((sum, ref) => sum + statValue(state, game, 'regulars', ref), 0)
    for (const id of ['mill', 'high', 'green']) state = play(state, { type: 'action', id: 'leaflet', of: `street:${id}` })
    let poached = 0
    for (let week = 0; week < 6; week += 1) {
      const before = regulars()
      state = play(state, act('lunch'), act('end-week'))
      const buns = heard()[0]!.includes('free buns')
      if (buns) poached += 1
      expect(regulars() < before).toBe(buns)
    }
    expect(poached).toBeGreaterThan(0)
  })

  it('reads reputation in levels, and says when word gets round', () => {
    expect(view(open(), game).statsById.reputation.level).toEqual({ level: 0, name: null, next: 40, progress: 0.5 })
    let state = play(open(), act('hire'), { type: 'choose', id: 'dev' })
    state = play({ ...state, stats: { ...state.stats, reputation: 35 } }, act('lunch'))
    expect(state.stats.reputation).toBe(45)
    expect(state.notices.map((notice) => notice.title)).toContain('Word gets round: Reputation is now level 1.')
  })
})
