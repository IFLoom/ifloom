import { describe, expect, it } from 'vitest'
import {
  entitiesOf,
  holds,
  pluginQuery,
  loadGame,
  startingState,
  statValue,
  translatableFields,
  view,
  whyNot,
  fillTokens,
  writeEntity,
  type Game,
  type GameState,
  type Content,
} from '@ifloom/engine'
import { loadChecked, play } from '@ifloom/engine/testing'
import { calendar } from '@ifloom/plugin-calendar'
import { places } from '@ifloom/plugin-places'
import { cast, HERE, peopleOf, personOf, type CastView, type PersonDef } from '../src/index.ts'

const ava = cast.person({
  id: 'ava',
  name: 'Ava',
  fullName: 'Ava Marsh',
  description: 'Runs the café',
  ui: { hue: 20 },
  home: 'park',
  // At the counter in the day; by the river otherwise.
  schedule: [{ location: 'cafe', when: calendar.period('morning', 'afternoon') }],
  // By the river, once she is a friend, a different conversation.
  talk: [
    { scene: 'ava.river', when: { all: [cast.at('ava', 'park'), { stat: 'friendship', of: '$', gte: 25 }] }, label: 'Walk with Ava' },
    { scene: 'ava.hi' },
  ],
  call: { scene: 'ava.call', when: calendar.period('evening', 'night'), busy: 'She’s at the counter. Try this evening.' },
  storyline: 'ava',
})
const sam = cast.person({ id: 'sam', name: 'Sam', home: 'park', talk: 'sam.hi', stats: { friendship: 5 } })

const scene = (id: string) => ({ id, body: [{ prose: id }], choices: [{ id: 'bye', label: 'Bye', effects: [{ scene: null }] }] })

const town: Content = {
  name: 'town',
  stats: [{ id: 'friendship', label: 'Friendship', of: 'character' }],
  storylines: [{ id: 'ava', name: 'Ava' }],
  entities: [ava, sam],
  scenes: ['ava.hi', 'ava.river', 'ava.call', 'sam.hi'].map(scene),
  prose: {
    'ava.hi': 'Hi.',
    'ava.river': 'Ducks.',
    'ava.call': 'Hello?',
    'sam.hi': 'Hey.',
  },
}

/** The town's map, for the places plugin. */
const map: Content = {
  name: 'map',
  entities: [
    places.location({ id: 'street', name: 'Street', description: 'Town', exits: ['cafe', 'park'], body: [] }),
    places.location({ id: 'cafe', name: 'Café', description: 'Town', exits: ['street'], body: [] }),
    places.location({ id: 'park', name: 'Park', description: 'Town', exits: ['street'], body: [] }),
  ],
}

function game(withPlaces = true): { game: Game; clock: ReturnType<typeof calendar> } {
  const clock = calendar()
  // Without places, the town's map goes too: nobody is anywhere the player can be.
  const game = loadChecked(withPlaces ? [town, map] : [town], {
    id: 'town',
    title: 'Town',
    plugins: [clock, ...(withPlaces ? [places({ start: 'street' })] : []), cast()],
  })
  return { game, clock }
}

const shown = (state: GameState, g: Game) => view(state, g).plugins.cast as CastView

describe('a conversation that happens once', () => {
  it('is passed over once seen, so the next opens, then there is nothing more to say', () => {
    // Sam has one thing to tell you, then a word about the dog, then nothing.
    const chatty = cast.person({
      id: 'sam',
      name: 'Sam',
      home: 'park',
      talk: [
        { scene: 'sam.news', once: true },
        { scene: 'sam.hi', once: true },
      ],
    })
    const g = loadChecked(
      [{ ...town, entities: [ava, chatty], scenes: [...(town.scenes ?? []), scene('sam.news')], prose: { ...town.prose, 'sam.news': 'Guess what.' } }, map],
      {
        id: 'town',
        title: 'Town',
        plugins: [calendar(), places({ start: 'street' }), cast()],
      },
    )
    let state = play(startingState(g), g, places.go('park'), cast.talk('sam'))
    expect(state.sceneId).toBe('sam.news')
    state = play(state, g, { type: 'choose', id: 'bye' }, cast.talk('sam'))
    expect(state.sceneId).toBe('sam.hi')
    state = play(state, g, { type: 'choose', id: 'bye' })
    expect(whyNot(state, g, cast.talk('sam'))).toBe('Sam has nothing to say just now.')
  })
})

describe('a talk option that draws', () => {
  const chat = (n: string) => ({ ...scene(`sam.${n}`), drawnFrom: ['sam'] })
  const drawing = (talk: PersonDef['talk'], extra: Partial<PersonDef> = {}) =>
    loadChecked(
      [
        {
          ...town,
          entities: [ava, cast.person({ id: 'sam', name: 'Sam', home: 'park', talk, ...extra })],
          scenes: [...(town.scenes ?? []), chat('rain'), chat('dog')],
          prose: { ...town.prose, 'sam.rain': 'Wet.', 'sam.dog': 'Woof.' },
        },
        map,
      ],
      { id: 'town', title: 'Town', plugins: [calendar(), places({ start: 'street' }), cast()] },
    )
  const bye = { type: 'choose', id: 'bye' } as const
  const inPark = (g: Game) => play(startingState(g), g, places.go('park'))

  it('opens a scene of the set, and is passed over when there is none to draw', () => {
    const g = drawing([{ scene: { from: 'sam', order: 'once' }, label: 'Chat' }, { scene: 'sam.hi' }])
    let state = inPark(g)
    expect(holds(state, g, cast.met('sam'))).toBe(false)
    const opened: (string | null)[] = []
    for (let n = 0; n < 3; n += 1) {
      expect(shown(state, g).present[0].actions[0].label).toBe(n < 2 ? 'Chat' : 'Talk')
      state = play(state, g, cast.talk('sam'))
      opened.push(state.sceneId)
      state = play(state, g, bye)
      expect(holds(state, g, cast.met('sam'))).toBe(true)
    }
    expect(new Set(opened.slice(0, 2))).toEqual(new Set(['sam.rain', 'sam.dog']))
    expect(opened[2]).toBe('sam.hi')
  })

  it('has nothing to say with an empty set and no other option, and opens `otherwise` when given one', () => {
    const only = drawing([{ scene: { from: 'sam', order: 'once' } }], { call: {} })
    let state = play(inPark(only), only, cast.talk('sam'), bye, cast.talk('sam'), bye)
    expect(whyNot(state, only, cast.talk('sam'))).toBe('Sam has nothing to say just now.')
    expect(whyNot(state, only, cast.call('sam'))).toBe('Sam does not pick up.')
    const more = drawing([{ scene: { from: 'sam', order: 'once', otherwise: 'sam.hi' } }])
    state = play(inPark(more), more, cast.talk('sam'), bye, cast.talk('sam'), bye, cast.talk('sam'))
    expect(state.sceneId).toBe('sam.hi')
  })

  it('happens once for the whole set with `once`', () => {
    const g = drawing([{ scene: { from: 'sam' }, once: true }])
    const state = play(inPark(g), g, cast.talk('sam'), bye)
    expect(whyNot(state, g, cast.talk('sam'))).toBe('Sam has nothing to say just now.')
  })

  it('is refused with its own reason, or hidden, while a blocked entry holds', () => {
    const g = drawing([
      {
        scene: 'sam.hi',
        blocked: [
          { when: { stat: 'friendship', of: '$', lt: 0 }, reason: 'Sam looks away.', hide: true },
          { when: { kv: 'late' }, reason: 'Sam is asleep.' },
        ],
      },
    ])
    const state = inPark(g)
    const late = { ...state, kv: { ...state.kv, late: true } }
    expect(whyNot(state, g, cast.talk('sam'))).toBeUndefined()
    expect(whyNot(late, g, cast.talk('sam'))).toBe('Sam is asleep.')
    expect(shown(late, g).present[0].actions[0].disabled).toBe('Sam is asleep.')
    const cross = writeEntity(state, 'character:sam', { stats: { friendship: -1 } })
    expect(shown(cross, g).present[0].actions).toEqual([])
    expect(whyNot(cross, g, cast.talk('sam'))).toBe('Sam looks away.')
    expect(translatableFields(g).map((field) => field.text)).toContain('Sam is asleep.')
  })

  it('is checked: a set no scene is in, and what `blocked` names', () => {
    const { problems } = loadGame(
      [
        {
          ...town,
          entities: [
            cast.person({ id: 'sam', name: 'Sam', talk: [{ scene: { from: 'nobody' }, blocked: [{ when: { stat: 'fame', gte: 1 }, reason: 'No.' }] }] }),
          ],
        },
      ],
      { id: 't', title: 'T', plugins: [cast()] },
    )
    expect(problems.map((problem) => problem.what)).toEqual(['talk: draws from "nobody", but no scene is drawn from it', 'talk: unknown stat "fame"'])
  })
})

describe('the cast', () => {
  it('are entities of the kind character, with the stats the game declares on it', () => {
    const { game: g } = game()
    const state = startingState(g)
    expect(state.entities).toEqual({})
    expect(entitiesOf(state, g, 'character')).toEqual(['character:ava', 'character:sam'])
    expect([statValue(state, g, 'friendship', cast.character('ava')), statValue(state, g, 'friendship', cast.character('sam'))]).toEqual([0, 5])
    // Listed in the view once met, so nobody is given away before then.
    expect(view(state, g).entities.find((kind) => kind.id === 'character')).toMatchObject({ plural: 'People', unique: true, entries: [] })
    const met = play(state, g, places.go('cafe'), cast.talk('ava'))
    expect(
      view(met, g)
        .entities.find((kind) => kind.id === 'character')!
        .entries.map((entry) => [entry.ref, entry.name]),
    ).toEqual([['character:ava', 'Ava']])
  })

  it('print a name with {{cast/name}}, and answer cast/at with a place as a phrase passes it', () => {
    const where: Content = {
      name: 'where',
      phrases: {
        sighting: {
          args: ['who', 'place'],
          rows: [{ when: cast.at('$who', '$place'), text: '{{cast/name character=$who}} is here' }, { text: 'no sign of $who' }],
        },
      },
    }
    const { game: g, problems } = loadGame([town, map, where], { id: 'town', title: 'Town', plugins: [calendar(), places({ start: 'street' }), cast()] })
    expect(problems).toEqual([])
    const state = startingState(g)
    expect(fillTokens(state, g, '{{cast/name character=ava}}, {{cast/name character=character:sam}}')).toBe('Ava, Sam')
    expect(fillTokens(state, g, '{{sighting who=ava place=cafe}}; {{sighting who=ava place=park}}')).toBe('Ava is here; no sign of Ava')
  })

  it('are called what the game calls them, by redeclaring the kind', () => {
    const named: Content = { name: 'names', kinds: [{ id: 'character', label: 'Neighbour', plural: 'Neighbours' }] }
    const { game: g, problems } = loadGame([town, map, named], { id: 'town', title: 'Town', plugins: [calendar(), places({ start: 'street' }), cast()] })
    expect(problems).toEqual([])
    // The game's words, and the cast's own rule that each is one particular person, listed once met.
    expect(view(startingState(g), g).entities.find((kind) => kind.id === 'character')).toMatchObject({
      label: 'Neighbour',
      plural: 'Neighbours',
      unique: true,
      entries: [],
    })
  })

  it('are written as entities with the person trait, by cast.person()', () => {
    expect(sam).toEqual({ id: 'sam', name: 'Sam', of: 'character', stats: { friendship: 5 }, traits: { 'cast/person': { home: 'park', talk: 'sam.hi' } } })
    const { game: g } = game()
    const state = startingState(g)
    expect(peopleOf(state, g)).toEqual(['character:ava', 'character:sam'])
    expect(personOf(state, g, 'character:sam')).toEqual({ home: 'park', talk: 'sam.hi' })
    // Their description is the line under their name, their image their portrait.
    const cafe = play(state, g, places.go('cafe'))
    expect(shown(cafe, g).present[0]).toMatchObject({
      id: 'ava',
      ref: 'character:ava',
      description: 'Runs the café',
      image: 'art/character/ava.jpg',
      portrait: 'art/character/ava.jpg',
    })
  })

  it('show a face for avatars beside their picture: the trait’s portrait, else their image', () => {
    const faced: Content = { name: 'faces', traits: { 'cast/person': { 'character:sam': { home: 'park', talk: 'sam.hi', portrait: 'faces/sam.png' } } } }
    const { game: g } = loadGame([town, map, faced], { id: 'town', title: 'Town', plugins: [calendar(), places({ start: 'street' }), cast()] })
    const park = play(startingState(g), g, places.go('park'))
    expect(shown(park, g).present.find((one) => one.id === 'sam')).toMatchObject({ image: 'art/character/sam.jpg', portrait: 'art/faces/sam.png' })
    const portrait = pluginQuery(g, 'cast/portrait')!
    expect([portrait(park, { character: 'sam' }), portrait(park, { character: 'ava' }), portrait(park, { character: 'nobody' })]).toEqual([
      'art/faces/sam.png',
      'art/character/ava.jpg',
      undefined,
    ])
    const sender = pluginQuery(g, 'cast/sender')!
    expect([sender(park, { from: 'sam' }), sender(park, { from: 'Council' })]).toEqual([
      { name: 'Sam', image: null, portrait: 'art/faces/sam.png' },
      { name: 'Council', image: null, portrait: null },
    ])
  })

  it('include anyone with the trait, of any kind or made in play, named by reference', () => {
    const { game: g } = game()
    const next = play(startingState(g), g, places.go('park'))
    const created = { ...next, entities: { ...next.entities, character: { '#1': { name: 'Rook', like: 'character:sam' as const } } } }
    expect(peopleOf(created, g)).toEqual(['character:ava', 'character:sam', 'character:#1'])
    expect(shown(created, g).present.map((one) => one.name)).toEqual(['Sam', 'Rook'])
    expect(holds(created, g, cast.here('character:#1'))).toBe(true)
  })

  it('are where their schedule puts them, and in the room when that is where the player is', () => {
    const { game: g, clock } = game()
    const cafe = play(startingState(g), g, places.go('cafe'))
    expect(shown(cafe, g).present.map((person) => person.id)).toEqual(['ava'])
    expect(holds(cafe, g, cast.here('ava'))).toBe(true)
    expect(holds(cafe, g, cast.here('sam'))).toBe(false)
    const evening = clock.write(cafe, { day: 1, period: 'evening' })
    expect(holds(evening, g, cast.at('ava', 'park'))).toBe(true)
    expect(shown(evening, g).present).toEqual([])
  })

  it('go everywhere with the player with HERE, as a home or a schedule entry', () => {
    const theo = cast.person({ id: 'theo', name: 'Theo', home: HERE, talk: 'sam.hi' })
    const kit = cast.person({ id: 'kit', name: 'Kit', home: 'park', schedule: [{ location: HERE, when: { kv: 'along' } }], talk: 'sam.hi' })
    const g = loadChecked([{ ...town, entities: [...town.entities!, theo, kit] }, map], {
      id: 'town',
      title: 'Town',
      plugins: [calendar(), places({ start: 'street' }), cast()],
    })
    const street = startingState(g)
    expect(shown(street, g).present.map((person) => person.id)).toEqual(['theo'])
    const park = play(street, g, places.go('park'))
    expect(shown(park, g).present.map((person) => person.id)).toEqual(['sam', 'theo', 'kit'])
    expect(pluginQuery(g, 'cast/where')?.(park, { character: 'theo' })).toBe('park')
    expect(whyNot(park, g, cast.talk('theo'))).toBeUndefined()
    const cafe = play({ ...street, kv: { along: true } }, g, places.go('cafe'))
    expect(holds(cafe, g, cast.here('kit'))).toBe(true)
    expect(holds(cafe, g, cast.at('theo', 'cafe'))).toBe(true)
  })

  it('talk in the first scene whose condition holds, `$` being them', () => {
    const { game: g, clock } = game()
    const park = clock.write(play(startingState(g), g, places.go('park')), { day: 1, period: 'evening' })
    expect(play(park, g, cast.talk('ava')).sceneId).toBe('ava.hi')
    const friends = writeEntity(park, cast.character('ava'), { stats: { friendship: 30 } })
    expect(shown(friends, g).present.find((person) => person.id === 'ava')?.actions[0].label).toBe('Walk with Ava')
    expect(play(friends, g, cast.talk('ava')).sceneId).toBe('ava.river')
    expect(holds(friends, g, { stat: 'friendship', of: cast.character('ava'), gte: 25 })).toBe(true)
  })

  it('carry the game’s actions on each character, after Talk', () => {
    const g = loadChecked(
      [
        town,
        map,
        {
          name: 'more',
          actions: [
            {
              id: 'wave',
              each: { of: 'character', where: cast.here('$'), as: 'who' },
              label: 'Wave to $who',
              effects: [{ stat: 'friendship', of: '$', by: 1 }],
            },
          ],
        },
      ],
      {
        id: 'town',
        title: 'Town',
        plugins: [calendar(), places({ start: 'cafe' }), cast()],
      },
    )
    const state = startingState(g)
    const [here] = shown(state, g).present
    expect(here!.actions.map((action) => action.label)).toEqual(['Talk', 'Wave to Ava'])
    const waved = play(state, g, here!.actions[1]!.command)
    expect(statValue(waved, g, 'friendship', 'character:ava')).toBe(1)
  })

  it('say why a conversation cannot start', () => {
    const { game: g } = game()
    const street = startingState(g)
    expect(whyNot(street, g, cast.talk('ava'))).toBe('Ava is not here.')
    expect(whyNot(street, g, cast.talk('nobody'))).toBe('There is no such person.')
    const cafe = play(street, g, places.go('cafe'))
    expect(whyNot({ ...cafe, sceneId: 'ava.hi' }, g, cast.talk('ava'))).toBe('Finish this first.')
    const closed = { ...cafe, storylines: { ...cafe.storylines, ava: { ...cafe.storylines.ava, closedUntil: 9 } } }
    expect(whyNot(closed, g, cast.talk('ava'))).toBe('Ava is not taking this right now.')
    expect(shown(closed, g).present[0]).toMatchObject({ closed: true, actions: [{ disabled: 'Ava is not taking this right now.' }] })
  })

  it('are called from anywhere, when they pick up', () => {
    const { game: g, clock } = game()
    const day = startingState(g)
    expect(whyNot(day, g, cast.call('ava'))).toBe('She’s at the counter. Try this evening.')
    expect(whyNot(day, g, cast.call('sam'))).toBe('You cannot reach Sam from here.')
    const evening = clock.write(day, { day: 1, period: 'evening' })
    expect(play(evening, g, cast.call('ava')).sceneId).toBe('ava.call')
  })

  it('are met by seeing their scenes, and listed as contacts once met', () => {
    const { game: g, clock } = game()
    const state = startingState(g)
    expect(holds(state, g, cast.met('ava'))).toBe(false)
    const met = play(state, g, places.go('cafe'), cast.talk('ava'), { type: 'choose', id: 'bye' })
    expect(holds(met, g, cast.met('ava'))).toBe(true)
    expect(shown(met, g).people.map((person) => person.id)).toEqual(['ava'])
    expect(view(clock.write(met, { day: 1, period: 'evening' }), g).plugins.cast).toBeDefined()
  })

  it('answer queries about whoever is named as character', () => {
    const { game: g } = game()
    const cafe = play(startingState(g), g, places.go('cafe'))
    const where = pluginQuery(g, 'cast/where')!
    expect(where(cafe, { character: 'ava' })).toBe('cafe')
    expect(where(cafe, { character: 'nobody' })).toBeUndefined()
  })

  it('are who is speaking in their scenes, as their entity is', () => {
    const { game: g } = game()
    const withSpeaker = { ...g, scenes: g.scenes.map((entry) => (entry.id === 'ava.hi' ? { ...entry, speaker: 'ava' } : entry)) }
    const state = play(startingState(withSpeaker), withSpeaker, places.go('cafe'), cast.talk('ava'))
    // The core reads the entity: no picture of her own, so none is guessed.
    expect(view(state, withSpeaker).scene.speaker).toEqual({ id: 'ava', ref: 'character:ava', name: 'Ava', image: null, ui: { hue: 20 } })
  })

  it('fill prose tokens in a name wherever it is shown, so the player can name someone', () => {
    // Sam is whoever the player says: an input sets the kv key, the name reads it.
    const named: Content = {
      ...town,
      entities: [ava, cast.person({ id: 'sam', name: '{{friendName|Your friend}}', fullName: '{{friendName}} Reed', home: 'park', talk: 'sam.hi' })],
    }
    const { game: g, problems } = loadGame([named, map], { id: 'town', title: 'Town', plugins: [calendar(), places({ start: 'park' }), cast()] })
    expect(problems).toEqual([])
    const withSpeaker = { ...g, scenes: g.scenes.map((entry) => (entry.id === 'sam.hi' ? { ...entry, speaker: 'sam' } : entry)) }
    const start = startingState(withSpeaker)
    const state = { ...start, kv: { ...start.kv, friendName: 'Robin' } }
    expect(shown(state, withSpeaker).present.find((person) => person.id === 'sam')).toMatchObject({ name: 'Robin', fullName: 'Robin Reed' })
    expect(whyNot(state, withSpeaker, cast.call('sam'))).toBe('You cannot reach Robin from here.')
    expect(view(play(state, withSpeaker, cast.talk('sam')), withSpeaker).scene.speaker).toMatchObject({ name: 'Robin' })
    // Before the player names them, the name is the fallback after the "|", and a token with none prints nothing.
    expect(shown(start, withSpeaker).present.find((person) => person.id === 'sam')).toMatchObject({ name: 'Your friend', fullName: ' Reed' })
  })

  it('are never in the room without places, but still answer the phone', () => {
    const { game: g, clock } = game(false)
    const state = clock.write(startingState(g), { day: 1, period: 'evening' })
    expect(shown(state, g).present).toEqual([])
    expect(whyNot(state, g, cast.talk('ava'))).toBe('Ava is not here.')
    expect(play(state, g, cast.call('ava')).sceneId).toBe('ava.call')
  })

  it('report what their content names that the game does not have', () => {
    const broken: Content = {
      name: 'broken',
      stats: [{ id: 'trust', label: 'Trust', of: 'character' }],
      actions: [{ id: 'wave', blocked: [{ when: { not: cast.here('ghost') }, reason: 'No.' }] }],
      entities: [
        cast.person({
          id: 'mole',
          name: 'Mole',
          home: 'burrow',
          talk: 'mole.hi',
          storyline: 'tunnels',
          schedule: [{ location: 'yard', when: { stat: 'trust', of: '$', gte: 2 } }],
        }),
        places.location({ id: 'yard', name: 'Yard', exits: [], body: [] }),
      ],
    }
    const { problems } = loadGame([broken], { id: 'b', title: 'B', plugins: [places(), cast()] })
    expect(problems.map((problem) => `${problem.where}: ${problem.what}`)).toEqual([
      'action wave: unknown entity "character:ghost"',
      'trait cast/person on character:mole: unknown location "burrow"',
      'trait cast/person on character:mole: talk: opens unknown scene "mole.hi"',
      'trait cast/person on character:mole: unknown storyline "tunnels"',
    ])
  })
})

describe('the words of a person', () => {
  it('have their tokens checked: a full name and a talk label', () => {
    const { problems } = loadGame(
      [
        {
          entities: [cast.person({ id: 'ava', name: 'Ava', fullName: 'Ava {{family.nam}}', talk: [{ scene: 'ava.hi', label: 'Ask about {{family.nam}}' }] })],
          scenes: [{ id: 'ava.hi', body: [], choices: [] }],
        },
      ],
      { id: 'demo', title: 'Demo', plugins: [cast()] },
    )
    expect(problems.filter((problem) => problem.what.includes('{{family.nam}} names no phrase'))).toHaveLength(2)
  })
})
