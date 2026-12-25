import { describe, expect, it } from 'vitest'
import { amountOf } from '../../src/amount.ts'
import { describeProblem } from '../../src/check.ts'
import { explain, explainText } from '../../src/explain.ts'
import { holds, type Condition } from '../../src/condition.ts'
import { loadState, startingState } from '../../src/intake.ts'
import { linkedTo } from '../../src/links.ts'
import { loadGame, type Content, type Pack } from '../../src/loader.ts'
import { SCHEMA } from '../../src/upgrade.ts'
import { apply, applyEffects } from '../../src/reduce.ts'
import { statValue } from '../../src/stats.ts'
import type { Effect, GameState } from '../../src/types.ts'
import { view } from '../../src/view.ts'

/** A café: who can cook what, who knows whom, and which tables stand side by side. */
const cafeContent: Content = {
  name: 'cafe',
  kinds: [
    { id: 'staff', label: 'Staff', unique: true },
    { id: 'dish', label: 'Dish', unique: true },
  ],
  links: [
    { id: 'cooks', from: 'staff', to: 'dish', label: 'Cooks' },
    { id: 'knows', from: 'staff', to: 'staff', both: true, label: 'Knows' },
    { id: 'admires', from: 'staff', to: 'staff' },
  ],
  stats: [
    { id: 'coins', label: 'Coins', max: 999 },
    { id: 'skill', label: 'Skill', of: 'staff', start: 5 },
    { id: 'practice', label: 'Practice', of: 'cooks', start: 10 },
    { id: 'trust', label: 'Trust', of: 'knows', start: 50, levels: { at: [60, 90], names: ['Wary', 'Friendly', 'Close'] } },
    // As good at a dish as they are at cooking, and as they've practised it.
    { id: 'quality', label: 'Quality', of: 'cooks', derive: { sum: ['practice', { stat: 'skill', of: '$' }] }, format: '{n}%' },
  ],
  entities: [
    { id: 'ana', of: 'staff', name: 'Ana', links: { cooks: ['soup', 'cake'], knows: { ben: { trust: 70 } } } },
    { id: 'ben', of: 'staff', name: 'Ben', links: { cooks: { soup: { practice: 30 } }, admires: 'ana' } },
    { id: 'cleo', of: 'staff', name: 'Cleo' },
    { id: 'soup', of: 'dish', name: 'Soup' },
    { id: 'cake', of: 'dish', name: 'Cake' },
  ],
}
const cafe = (...more: Content[]) => loadGame([cafeContent, ...more], { id: 'cafe', title: 'Café' })
/** The café with a mod's pack over it, so the pack can redeclare what the café has. */
const laid = (pack: Partial<Pack>) => loadGame([cafeContent], { id: 'cafe', title: 'Café' }, { packs: [{ id: 'mod', schema: SCHEMA, ...pack }] })
/** Content as it comes without types. */
const untyped = <T>(value: unknown): T => value as T
const problemsOf = (content: unknown) => cafe({ name: 'more', ...untyped<Content>(content) }).problems.map(describeProblem)
const linked = (link: string, of: string, toward: string): Condition => ({ link, of, toward })
const join = (link: string, of: string, toward: string, to = true): Effect => ({ link, of, toward, to })

describe('links between entities', () => {
  it('start from content, one way or two', () => {
    const { game, problems } = cafe()
    const state = startingState(game)
    expect(problems).toEqual([])
    expect(state.links).toEqual({})
    expect(holds(state, game, linked('cooks', 'staff:ana', 'dish:soup'))).toBe(true)
    expect(holds(state, game, linked('cooks', 'staff:cleo', 'dish:soup'))).toBe(false)
    // Written on Ana, and there from both.
    expect(holds(state, game, linked('knows', 'staff:ben', 'staff:ana'))).toBe(true)
    expect(holds(state, game, linked('admires', 'staff:ben', 'staff:ana'))).toBe(true)
    expect(holds(state, game, linked('admires', 'staff:ana', 'staff:ben'))).toBe(false)
    expect(linkedTo(state, game, 'cooks', 'staff:ana')).toEqual(['dish:soup', 'dish:cake'])
    expect(linkedTo(state, game, 'cooks', 'dish:soup', 'toward')).toEqual(['staff:ana', 'staff:ben'])
    expect(linkedTo(state, game, 'nothing', 'staff:ana')).toEqual([])
    expect(explainText(explain(state, game, linked('cooks', 'staff:cleo', 'dish:soup')))).toContain('staff:cleo is not linked to dish:soup by cooks')
  })

  it('are made and parted in play, and the save keeps only what changed', () => {
    const { game } = cafe()
    const start = startingState(game)
    const made = applyEffects(start, game, [join('cooks', 'staff:cleo', 'dish:cake'), join('cooks', 'staff:ana', 'dish:cake', false)])
    expect(made.links).toEqual({ cooks: { 'staff:cleo': { 'dish:cake': {} }, 'staff:ana': { 'dish:cake': null } } })
    expect(linkedTo(made, game, 'cooks', 'dish:cake', 'toward')).toEqual(['staff:cleo'])
    // Parting one play made leaves nothing, and what already holds changes nothing.
    expect(applyEffects(made, game, [join('cooks', 'staff:cleo', 'dish:cake', false)]).links).toEqual({ cooks: { 'staff:ana': { 'dish:cake': null } } })
    expect(applyEffects(start, game, [join('cooks', 'staff:ana', 'dish:soup'), join('cooks', 'staff:cleo', 'dish:soup', false)]).links).toEqual({})
    const loaded = loadState(JSON.parse(JSON.stringify(made)), game)
    expect(loaded.ok && loaded.value.links).toEqual(made.links)
  })

  it('keep a two-way link once, whichever end names it', () => {
    const { game } = cafe()
    const a = applyEffects(startingState(game), game, [
      join('knows', 'staff:cleo', 'staff:ana'),
      { stat: 'trust', of: 'staff:ana', toward: 'staff:cleo', by: 5 },
    ])
    expect(a.links).toEqual({ knows: { 'staff:ana': { 'staff:cleo': { stats: { trust: 55 } } } } })
    expect(statValue(a, game, 'trust', 'staff:cleo', 'staff:ana')).toBe(55)
    expect(linkedTo(a, game, 'knows', 'staff:ana')).toEqual(['staff:ben', 'staff:cleo'])
    expect(applyEffects(a, game, [join('knows', 'staff:ana', 'staff:cleo', false)]).links).toEqual({})
  })

  it('refuse an entity that is not there, the wrong kind, or itself', () => {
    const { game } = cafe()
    const state = startingState(game)
    const none = [
      join('cooks', 'staff:zed', 'dish:soup'),
      join('cooks', 'dish:soup', 'staff:ana'),
      join('knows', 'staff:ana', 'staff:ana'),
      join('nope', 'staff:ana', 'dish:soup'),
    ]
    for (const effect of none) expect(applyEffects(state, game, [effect]).links).toEqual({})
  })

  it('go with an entity that is removed', () => {
    const { game } = cafe()
    const made = applyEffects(startingState(game), game, [
      { stat: 'practice', of: 'staff:ana', toward: 'dish:soup', to: 40 },
      { stat: 'practice', of: 'staff:ben', toward: 'dish:soup', to: 50 },
      { remove: 'staff:ana' },
    ])
    expect(made.links).toEqual({ cooks: { 'staff:ben': { 'dish:soup': { stats: { practice: 50 } } } } })
    expect(linkedTo(made, game, 'cooks', 'dish:soup', 'toward')).toEqual(['staff:ben'])
    expect(linkedTo(made, game, 'knows', 'staff:ben')).toEqual([])
    expect(applyEffects(made, game, [{ remove: 'dish:soup' }]).links).toEqual({})
  })

  it('are given to an entity made in play, with a stat to start from', () => {
    const { game, problems } = cafe({
      name: 'hiring',
      actions: [
        {
          id: 'hire',
          label: 'Hire',
          effects: [
            {
              each: { of: 'staff', where: linked('cooks', '$', 'dish:cake'), as: 'boss' },
              effects: [{ create: 'staff', with: { name: 'Dev', links: { cooks: { soup: { practice: 25 } }, knows: ['$boss'], admires: { $boss: {} } } } }],
            },
          ],
        },
      ],
    })
    expect(problems.map(describeProblem)).toEqual([])
    const result = apply(startingState(game), game, { type: 'action', id: 'hire' })
    const state = result.state as GameState
    const hired = Object.keys(state.entities.staff!).map((id) => `staff:${id}`)[0]!
    expect(statValue(state, game, 'practice', hired, 'dish:soup')).toBe(25)
    expect(linkedTo(state, game, 'knows', hired)).toEqual(['staff:ana'])
    expect(linkedTo(state, game, 'admires', hired)).toEqual(['staff:ana'])
  })
})

describe('a stat on a link', () => {
  it('reads as content or its start has it, and is written like any other', () => {
    const { game } = cafe()
    const state = startingState(game)
    const read = (on: GameState, id: string, of: string, toward: string) => statValue(on, game, id, of, toward)
    expect(read(state, 'practice', 'staff:ana', 'dish:soup')).toBe(10)
    expect(read(state, 'practice', 'staff:ben', 'dish:soup')).toBe(30)
    expect(read(state, 'trust', 'staff:ben', 'staff:ana')).toBe(70)
    const after = applyEffects(state, game, [
      { stat: 'practice', of: 'staff:ben', toward: 'dish:soup', by: 90 },
      { stat: 'trust', of: 'staff:ben', toward: 'staff:ana', by: 30, upTo: 80 },
      { stat: 'coins', by: { stat: 'practice', of: 'staff:ana', toward: 'dish:soup' } },
    ])
    expect(read(after, 'practice', 'staff:ben', 'dish:soup')).toBe(100)
    expect(read(after, 'trust', 'staff:ana', 'staff:ben')).toBe(80)
    expect(after.stats.coins).toBe(10)
  })

  it('derives from the link and from its ends', () => {
    const { game } = cafe()
    expect(statValue(startingState(game), game, 'quality', 'staff:ben', 'dish:soup')).toBe(35)
  })

  it('reads 0 between two that are not linked, holds nothing there, and never links them', () => {
    const { game } = cafe()
    const state = startingState(game)
    const between = { of: 'staff:cleo', toward: 'staff:ana' }
    expect(amountOf(state, game, { stat: 'trust', ...between })).toBe(0)
    expect(holds(state, game, { stat: 'trust', ...between, lt: 50 })).toBe(false)
    expect(holds(state, game, { level: 'trust', ...between, lt: 1 })).toBe(false)
    expect(holds(state, game, { level: 'trust', of: 'staff:ana', toward: 'staff:ben' })).toBe(true)
    expect(applyEffects(state, game, [{ stat: 'trust', ...between, by: 10 }])).toEqual(state)
  })

  it('starts afresh when a link of content is parted and made again', () => {
    const { game } = cafe()
    const again = applyEffects(startingState(game), game, [join('knows', 'staff:ana', 'staff:ben', false), join('knows', 'staff:ana', 'staff:ben')])
    expect(statValue(again, game, 'trust', 'staff:ana', 'staff:ben')).toBe(50)
  })

  it('is in view.changes with both ends, but not when the command made the link', () => {
    const { game, problems } = cafe({
      name: 'talk',
      changes: { stats: ['trust'] },
      actions: [
        { id: 'chat', label: 'Chat', effects: [{ stat: 'trust', of: 'staff:ana', toward: 'staff:ben', by: 4 }] },
        { id: 'meet', label: 'Meet', effects: [join('knows', 'staff:cleo', 'staff:ben')] },
      ],
    })
    expect(problems).toEqual([])
    const state = startingState(game)
    const chat = apply(state, game, { type: 'action', id: 'chat' }).state
    expect(view(chat, game).changes).toEqual([
      { stat: 'trust', of: 'staff:ana', toward: 'staff:ben', from: 70, to: 74, by: 4, label: 'Trust', text: '+4', name: 'Ana · Ben' },
    ])
    expect(view(apply(state, game, { type: 'action', id: 'meet' }).state, game).changes).toEqual([])
  })
})

describe('a selection by link', () => {
  const count = (state: GameState, game: ReturnType<typeof cafe>['game'], linkedBy: unknown) =>
    amountOf(state, game, { count: untyped({ of: undefined, ...(linkedBy as object) }) })

  it('takes the entities at either end', () => {
    const { game } = cafe()
    const state = startingState(game)
    expect(count(state, game, { of: 'dish', linked: { link: 'cooks', of: 'staff:ana' } })).toBe(2)
    expect(count(state, game, { of: 'staff', linked: { link: 'cooks', toward: 'dish:soup' } })).toBe(2)
    expect(count(state, game, { of: 'staff', linked: { link: 'knows', of: 'staff:ben' } })).toBe(1)
    expect(count(state, game, { of: 'staff', linked: { link: 'nope', of: 'staff:ben' } })).toBe(0)
  })

  it("reads '$' as the entity of the selection around it, and orders by the link's stat", () => {
    const { game, problems } = cafe({
      name: 'best',
      triggers: [
        {
          id: 'teach',
          when: { turn: { gte: 1 } },
          // The best cook of each dish teaches Cleo it.
          effects: [
            {
              each: { of: 'dish', as: 'dish' },
              effects: [
                {
                  each: { of: 'staff', linked: { link: 'cooks', toward: '$dish' }, highest: { stat: 'practice', of: '$', toward: '$dish' }, take: 1 },
                  effects: [{ stat: 'practice', of: '$', toward: '$dish', by: 1 }, join('knows', '$', 'staff:cleo')],
                },
              ],
            },
          ],
        },
      ],
    })
    expect(problems.map(describeProblem)).toEqual([])
    const after = applyEffects(startingState(game), game, game.triggers![0].effects)
    expect(statValue(after, game, 'practice', 'staff:ben', 'dish:soup')).toBe(31)
    expect(statValue(after, game, 'practice', 'staff:ana', 'dish:cake')).toBe(11)
    expect(statValue(after, game, 'practice', 'staff:ana', 'dish:soup')).toBe(10)
    expect(linkedTo(after, game, 'knows', 'staff:cleo')).toEqual(['staff:ben', 'staff:ana'])
    // Everyone's own dishes, counted from inside another selection.
    expect(amountOf(startingState(game), game, { total: { count: { of: 'dish', linked: { link: 'cooks', of: '$' } } }, over: 'staff' })).toBe(3)
  })
})

describe('links in the view', () => {
  it("show under an entity with the other end's name and the link's stats", () => {
    const { game } = cafe()
    const staff = view(startingState(game), game).entities.find((kind) => kind.id === 'staff')!
    const ana = staff.entries.find((entry) => entry.ref === 'staff:ana')!
    expect(ana.links.map(({ id, label, entries }) => [id, label, entries.map((entry) => entry.name)])).toEqual([
      ['cooks', 'Cooks', ['Soup', 'Cake']],
      ['knows', 'Knows', ['Ben']],
    ])
    expect(ana.links[0].entries[0].stats.map((stat) => stat.text)).toEqual(['10', '15%'])
    expect(ana.links[1].entries[0].stats[0]).toMatchObject({ value: 70, level: { name: 'Friendly' } })
  })

  it('leave out an end, a link or a stat the player cannot see', () => {
    const { game, problems } = laid({
      links: [{ id: 'cooks', from: 'staff', to: 'dish', label: 'Cooks', listed: { stat: 'practice', of: '$', toward: '$toward', gte: 20 } }],
      stats: [{ id: 'trust', label: 'Trust', of: 'knows', start: 50, visible: { stat: 'skill', of: '$', gte: 9 } }],
      entities: [{ id: 'cake', of: 'dish', name: 'Cake', visible: { kv: 'cake' } }],
    })
    expect(problems).toEqual([])
    const entries = view(startingState(game), game).entities.find((kind) => kind.id === 'staff')!.entries
    expect(entries.map((entry) => entry.links[0].entries.map((far) => far.name))).toEqual([[], ['Soup'], []])
    expect(entries[0].links[1].entries).toEqual([{ ref: 'staff:ben', name: 'Ben', stats: [] }])
  })
})

describe('the content checker on links', () => {
  it('reports a declaration that cannot work', () => {
    expect(
      problemsOf({
        links: [
          { id: 'staff', from: 'staff', to: 'dish' },
          { id: 'near', from: 'staff', to: 'dish', both: true },
          { id: 'lost', from: 'staff', to: 'chair' },
        ],
      }),
    ).toEqual([
      // Read as the link, so the café's own stat on staff stops making sense too.
      'cafe · stat quality · derive: stat "skill" is on the link staff: name both ends, with of and toward',
      "more · link staff · shares its id with a kind: a stat's of could mean either",
      'more · link near · is one link from both ends, so from and to are one kind, not staff and dish',
      'more · link lost · unknown kind "chair"',
    ])
  })

  it('reports the links an entity is given', () => {
    const links = { nope: ['soup'], cooks: { pie: {}, soup: { trust: 1, quality: 2 } }, knows: ['dan'] }
    expect(
      problemsOf({
        entities: [
          { id: 'dan', of: 'staff', name: 'Dan', links },
          { id: 'pan', of: 'dish', name: 'Pan', links: { cooks: ['soup'] } },
        ],
      }),
    ).toEqual([
      'more · entity staff:dan · unknown link "nope"',
      'more · entity staff:dan · link "cooks" names unknown entity "dish:pie"',
      'more · entity staff:dan · no cooks stat named "trust"',
      'more · entity staff:dan · stat "quality" is derived: it is worked out, never written',
      'more · entity staff:dan · link "knows" can\'t link "staff:dan" to itself',
      'more · entity dish:pan · link "cooks" goes from staff, not dish',
    ])
    expect(problemsOf({ triggers: [{ id: 't', when: { turn: {} }, effects: [{ create: 'dish', with: { links: { cooks: ['soup'] } } }] }] })).toHaveLength(1)
  })

  it('reports ends that do not fit, and a stat read without both', () => {
    const when = (condition: unknown) => problemsOf({ triggers: [{ id: 't', when: condition, effects: [] }] }).map((line) => line.split(' · ').at(-1))
    expect(when({ link: 'cooks', of: 'dish:soup', toward: 'dish:soup' })).toEqual([
      'link "cooks" goes from staff to dish, so of can\'t be "dish:soup"',
      'link "cooks" can\'t link "dish:soup" to itself',
    ])
    expect(when({ stat: 'trust', of: 'staff:ana', gte: 5 })).toEqual(['stat "trust" is on the link knows: name both ends, with of and toward'])
    expect(when({ stat: 'skill', of: 'staff:ana', toward: 'staff:ben', gte: 5 })).toEqual(['stat "skill" isn\'t on a link, so it takes no toward'])
    expect(when({ count: { of: 'dish', linked: { link: 'cooks', toward: 'dish:soup' } } })).toEqual([
      'link "cooks" goes from staff to dish, so of can\'t be a dish',
    ])
    expect(when({ count: { of: 'dish', linked: { link: 'cooks' } } })).toEqual(['linked names one end of the link, of or toward'])
    expect(when({ count: { of: 'dish', linked: { link: 'cooks', of: '$home' } } })).toEqual([
      '"$home" names no one here: a selection around it gives the name, with as: "home"',
    ])
  })
})
