/**
 * Entities and kinds: the things a game keeps several of, each with its own
 * stats and kv keys, such as a café's staff or the dishes on its menu. The
 * helpers are in `entities.ts`.
 */
import {
  anyOf,
  CURRENT,
  AS_NAME,
  bindCurrent,
  bindEntity,
  bindOwner,
  createdRecord,
  dropRecord,
  entitiesOf,
  entityDef,
  entityImage,
  entityUi,
  entityKv,
  entityTags,
  entityText,
  traitOf,
  everyEntity,
  hasEntity,
  ofKind,
  ownerOf,
  parseRef,
  resolveTraits,
  traitDef,
  declaredTrait,
  writeEntity,
  type EntityDef,
  type EntityRef,
  type EntityState,
  type KindDef,
  type Traits,
  type TraitTable,
} from '../entities.ts'
import type { EffectRef } from '../custom.ts'
import type { Reference } from '../references.ts'
import type { Game } from '../game.ts'
import type { RenderedChoice } from '../rendered.ts'
import type { Amount, Condition, KvValue, GameState, Range, Totals } from '../types.ts'
import { withUi, type EntityUi, type Ui } from './ui.ts'
import { bindLink, dropLinks, givenEnds, linkedTo, linkOf, setLinked, writeLinkStats, type EntityLinks, type LinkDef } from '../links.ts'
import { givenProblems } from '../givenLinks.ts'
import { countDraw } from './kv.ts'
import { byId, defineFeature, type EffectContext, type FeatureCheckTools, type FeatureContext, type PackMerge } from './feature.ts'
import type { WordShape, WordWalk } from '../words.ts'
import { inRange, wanted } from '../range.ts'
import { drawnFields, drawnReferences, type DrawnValue, type FileDraw, type JoinDraw, type PoolDraw, type RandomDraw } from './pools.ts'
import { dropHistory, statOf, statView, workingOut, type StatView } from './stats.ts'
import { artSrc, spokenIds } from '../sceneBody.ts'

/** An entity as the player sees it, in an {@link EntitiesView}'s `entries`. */
export type EntityView = {
  /** The entity's id within its kind. */
  id: string
  /** The entity's reference, such as `'staff:ana'`. */
  ref: string
  /** The entity's name, with its prose tokens filled in. */
  name: string
  /** The entity's description, with its tokens filled in. Null if it has none. */
  description: string | null
  /** The entity's picture, as a path through `artSrc`. Null if it has none. */
  image: string | null
  /** The entity's tags, its kind's first and then its own. */
  tags: string[]
  /** The answer to each of the kind's `flags` for this entity, by name. Empty when the kind declares none. */
  flags: Record<string, boolean>
  /** The kind's listed stats the player can see on this entity, in the order the game declares them. */
  stats: StatView[]
  /** The entity's kv store as it reads now, its declared keys with play's changes over them. */
  kv: Record<string, KvValue>
  /** The entity's links to others, for each sort of link from its kind that has a `label`, in the order the game declares them. */
  links: LinksView[]
  /**
   * The actions on this entity, from those with an `each` that covers it, ready to render. Empty while a scene is open
   * or a lock stops everything.
   */
  actions: RenderedChoice[]
  /** The entity's ui hints (a {@link EntityUi}), its own over its kind's, kept as written. Left out if it has none. */
  ui?: Ui<EntityUi>
}

/** An entity's links of one sort as the player sees them, in an {@link EntityView}'s `links`. */
export type LinksView = {
  /** The link's id, such as `'cooks'`. */
  id: string
  /** The link's label, for a heading. */
  label: string
  /** True for a two-way link, which each of its two entities lists. Left out for one that goes one way. */
  both?: true
  /** The entities at the other end that the player can see, content's links first and then those made in play. */
  entries: LinkedView[]
}

/** The entity at the other end of a link as the player sees it, in a {@link LinksView}'s `entries`. */
export type LinkedView = {
  /** The entity's reference, such as `'dish:soup'`. */
  ref: string
  /** The entity's name, with its prose tokens filled in. */
  name: string
  /** The link's listed stats the player can see, in the order the game declares them. */
  stats: StatView[]
}

/** A listed kind as the player sees it, in `view.entities`, with its listed entities. */
export type EntitiesView = {
  /** The kind's id, such as `'character'`. */
  id: string
  /** The kind's label for one entity, such as `'Character'`. */
  label: string
  /** The kind's label for several, for a heading, such as `'Characters'`. Its `label` when the kind gives none. */
  plural: string
  /** The kind's `unique` mark, true when each entity is one particular thing that can hold others. */
  unique: boolean
  /** The kind's listed, visible entities, declared ones first, then those created in play. */
  entries: EntityView[]
}

/**
 * A selection of entities that a `count`, an `each` or a total reads. Every entity in the game when it sets nothing.
 *
 * It narrows to those `of` a kind, those with a tag or a trait, and those `where` holds for, with `'$'` as each one.
 * Things someone has are `where: { owned: '$' }`.
 */
export type Select = {
  /** The kind the entities are of. */
  of?: string
  /** The tag the entities have, their kind's or their own. */
  tag?: string
  /** The id of a trait the entities carry. */
  trait?: string
  /**
   * The link the entities are at the end of. `{ link: 'cooks', of: 'staff:ana' }` is what Ana is linked to, and
   * `{ link: 'cooks', toward: 'dish:soup' }` who is linked to the soup.
   *
   * A `'$'` here is the entity of the selection around this one.
   */
  linked?: { link: string; of: string } | { link: string; toward: string }
  /** The condition each entity must meet, with `'$'` as that entity. */
  where?: Condition
  /**
   * The name to reach each entity by from inside a nested selection, where `'$'` is someone else. `as: 'cook'` makes
   * `'$cook'` stand for the entity wherever `'$'` can.
   *
   * In words the player reads, `$cook` is the entity's name (`'$cook is worn out.'`), and inside a token it's the
   * reference (`{{kv:mood of=$cook}}`).
   */
  as?: string
  /**
   * The amount that puts the entities in order, the highest first, with `'$'` as each one. Entities that tie keep the
   * game's order. Give this or `lowest`.
   */
  highest?: Amount
  /** The amount that puts the entities in order, the lowest first, with `'$'` as each one. */
  lowest?: Amount
  /** The most entities to keep, from the front of the order. With `lowest`, `take: 1` is the entity with the least. */
  take?: Amount
}

/**
 * A selection an `each` effect runs over, which can also draw some of its entities at random. A condition or an amount
 * can't draw, since it's read many times and has to answer the same.
 */
export type DrawnSelect = Select & {
  /**
   * The number of entities to draw at random, none of them twice. It draws from what the rest of the selection leaves,
   * so `lowest` with `take: 3` and `draw: 1` is one of the bottom three.
   */
  draw?: Amount
  /** Each entity's weight in the draw, with `'$'` as it. 1 if left out, and one of 0 or less is never drawn. */
  weight?: Amount
}

/**
 * The fields a `create` effect gives a new entity in its `with`. The engine reads each one left out from the entity it's
 * made `like`, else from its kind.
 *
 * A name, a description, a picture, a stat and a kv key are each a fixed value or a draw, such as
 * `{ pool: 'first-names' }` or `{ random: [1, 5] }`. A draw is made once, and the save keeps the value.
 */
export type CreatedEntity = {
  /** The entity's id within its kind. The next free number (`#1`, `#2`) if left out. */
  id?: string
  /** The entity's name, fixed, from a pool or joined from parts. The `like` entity's if left out. */
  name?: string | PoolDraw | JoinDraw
  /** The entity's description, fixed or drawn as its name is, with tokens filled when it's read. The `like` entity's if left out. */
  description?: string | PoolDraw | JoinDraw
  /** The entity's picture, through `artSrc`, fixed or drawn from a pool in `media.pools`. The `like` entity's if left out. */
  image?: string | FileDraw
  /** The entity's own tags, after its kind's and its `like` entity's. */
  tags?: string[]
  /** The entity's trait data, by trait id, over its `like` entity's or its kind's. */
  traits?: Traits
  /** The entity's starting stats, over its `like` entity's, each a number, a pool of numbers or a range. */
  stats?: Record<string, number | PoolDraw | RandomDraw>
  /** The entity's starting kv keys, over its `like` entity's, each fixed or drawn. */
  kv?: Record<string, DrawnValue>
  /** The entity's links to others, by the link's id. It takes none from its `like` entity. See `EntityLinks`. */
  links?: EntityLinks
}

/** The fields a `create` effect takes besides its kind. */
export type CreateFields = {
  /** The entity of the same kind the new one reads what it isn't given from. */
  like?: string
  /** The new entity's fields, its id, name, description, picture, tags, traits, stats and kv. */
  with?: CreatedEntity
  /** The number of entities to make, 1 if left out. Each has its own draws and runs `effects`. */
  by?: Amount
  /** Effects that run once the entity is made, with `'$'` as it, such as `[{ receive: '$' }]` to hand it over. */
  effects?: EffectRef[]
}

/** The entities feature's state, calls, content keys, view and references, as types. */
export type EntitiesShape = {
  state: {
    /**
     * The changes play has made to the game's entities, by kind and id, such as `entities.staff.ana`. A declared
     * entity has no record until something changes it.
     *
     * An entity created in play has a record from the start.
     */
    entities: Record<string, Record<string, EntityState>>
    /** The number of entities of each kind created in play, for the next one's id. */
    created: Record<string, number>
    /** The references of declared entities removed in play. A `create` with the same id brings one back. */
    removed: string[]
  }
  conditions: {
    /**
     * A condition on the number of entities of a kind, or with `where` the number it holds for, with `'$'` as each in
     * turn. With no range it holds for at least one.
     *
     * `{ count: 'staff', where: { stat: 'morale', of: '$', lt: 20 }, gte: 2 }` counts a kind, and
     * `{ count: { tag: 'fruit', where: { owned: '$' } }, gte: 3 }` counts a `Select`. It counts distinct entities.
     */
    count: { count: string | Select; where?: Condition } & Range
    /** A condition that holds while an entity is in the game, such as `{ entity: 'staff:ana' }`. */
    entity: { entity: string }
  }
  effects: {
    /**
     * An effect that creates an entity of a kind, made `with` the fields it's given and `like` another of the kind for
     * the rest. Its `effects` run once it's made, with `'$'` as it, as in
     * `{ create: 'photo', with: { name: 'Ava at work' }, effects: [{ receive: '$' }] }`.
     *
     * Its `id` is the next free number (`#1`, `#2`) if left out, never reused. The effect does nothing for an id already
     * in the game or a whole number.
     *
     * With `by` it makes several, and `with` can draw a field for each, as in
     * `{ create: 'visitor', by: 2, with: { name: { pool: 'first-names' }, kv: { laps: { random: [1, 3] } } } }`.
     */
    create: { create: string } & CreateFields
    /** An effect that takes an entity out of the game for good, such as `{ remove: 'staff:ana' }`. */
    remove: { remove: string }
    /**
     * An effect that runs the same effects for every entity a kind or a `Select` picks, one after another, with `'$'`
     * as each in turn. Use it for wages, upkeep or a bad week.
     *
     * `{ each: 'staff', effects }` covers a kind, and `{ each: { tag: 'fruit', where: { owned: '$' } }, effects }`
     * covers the fruit someone has. `where` narrows either.
     *
     * A selection can take only some, in order or at random:
     * `{ each: { of: 'staff', lowest: { stat: 'morale', of: '$' }, take: 1 }, effects }` covers whoever is lowest, and
     * `{ each: { of: 'staff', draw: 2 }, effects }` two of them drawn from the save's seed.
     */
    each: { each: string | DrawnSelect; where?: Condition; effects: EffectRef[] }
  }
  game: {
    /** The game's kinds, the sorts of entity it keeps, each with its own stats. */
    kinds?: KindDef[]
    /** The game's entities at the start. Play can create more. */
    entities?: EntityDef[]
    /**
     * The game's traits, by trait id and then entity. In content given to `loadGame` they're rows over what entities
     * declare.
     *
     * On the game `loadGame` returns, they're every entity's traits, worked out. Read them with `declaredTrait`.
     */
    traits?: TraitTable
  }
  pack: {
    /** The pack's kinds. A later pack's kind replaces an earlier one with the same id. */
    kinds?: KindDef[]
    /** The pack's entities at the start. A later pack's entity replaces an earlier one with the same kind and id. */
    entities?: EntityDef[]
    /**
     * The pack's traits, by trait id and then entity, over what each entity declares itself, such as
     * `{ 'laundry/washable': { 'clothing:scarf': { temp: 30 } } }`. A later pack's row replaces an earlier one's.
     */
    traits?: TraitTable
  }
  view: {
    /**
     * Each listed kind with its listed, visible entities, in the order the kinds are declared. A kind whose `listed`
     * is false is left out, and a listed kind with no entities shows empty.
     */
    entities: EntitiesView[]
  }
  lists: 'kind' | 'entity' | 'trait'
  references: {
    /** A reference to a kind of entity. */
    kind: { kind: string }
    /**
     * A reference to an entity content declares, such as `'food:apple'`. `'$'` and `'food:*'` pass.
     *
     * With `carrying`, the entity must also carry that trait, as a location the places plugin takes the player to
     * does (`{ entity: 'location:cafe', carrying: 'places/location' }`).
     */
    entity: { entity: string; carrying?: string }
    /** A reference to the speaker of a spoken line by id, from `@ava: "…"` in prose or a `say` block's `speaker`. `'you'` and `'player'` pass. */
    speaker: { speaker: string }
    /** A reference to the entity a `create` makes a thing like, with the kind it makes when it names one. */
    like: { like: string; of?: string }
    /** A reference to a trait by id. */
    trait: { trait: string }
    /** A reference to the links a `create` gives an entity of a kind. */
    links: { links: EntityLinks; starts?: string }
  }
}

/**
 * Content bound to one of a selection's entities: `'$'`, and the `$name` the selection's `as` gives. The words of an
 * entity that isn't there, `kind:*` in the checker, are its reference.
 */
export function boundTo<T>(value: T, select: Select, ref: EntityRef, state: GameState | undefined, game: Game, cx: FeatureContext | undefined): T {
  if (select.as === undefined) return bindEntity(value, ref)
  const written = state && entityText(state, game, ref, 'name')
  return bindEntity(value, ref, { as: select.as, words: written === undefined ? (parseRef(ref)?.id ?? ref) : cx!.fillTokens(state!, game, written) })
}

/** Content bound to any one of a selection's entities, for the checker. With no kind to name, `'$'` stays, and so stands for the name too. */
export function boundToAny<T>(value: T, select: Select): T {
  const ref = select.of !== undefined ? anyOf(select.of) : (CURRENT as EntityRef)
  return bindEntity(value, ref, select.as === undefined ? undefined : { as: select.as, words: select.as })
}

/** The entities a selection picks, in the game's order of its entities or its own, and no more than it takes. */
export function selected(state: GameState, game: Game, select: Select, cx: FeatureContext): EntityRef[] {
  return selectedOf(select.of !== undefined ? entitiesOf(state, game, select.of) : everyEntity(state, game), state, game, select, cx)
}

/** Whether a selection covers this entity now. Only one that orders or takes has to look at the others. */
export function selects(state: GameState, game: Game, select: Select, ref: EntityRef, cx: FeatureContext): boolean {
  if (!hasEntity(state, game, ref)) return false
  const alone = select.highest === undefined && select.lowest === undefined && select.take === undefined
  return alone ? selectedOf([ref], state, game, select, cx).length > 0 : pickedOf(state, game, select, cx).has(ref)
}

/** Who each selection that orders or takes picks in a state, which never changes in place. */
const picked = new WeakMap<GameState, WeakMap<Game, WeakMap<Select, ReadonlySet<EntityRef>>>>()

/** Everyone a selection picks, worked out once for a state: a view asks about each of them, for every button. */
function pickedOf(state: GameState, game: Game, select: Select, cx: FeatureContext): ReadonlySet<EntityRef> {
  // Inside a stat that is being worked out, one that reads itself has a stand-in for its value.
  if (workingOut()) return new Set(selected(state, game, select, cx))
  let games = picked.get(state)
  if (!games) picked.set(state, (games = new WeakMap()))
  let selects = games.get(game)
  if (!selects) games.set(game, (selects = new WeakMap()))
  let found = selects.get(select)
  if (!found) selects.set(select, (found = new Set(selected(state, game, select, cx))))
  return found
}

/** Those of `refs` a selection covers, in its order and no more than it takes. */
function selectedOf(refs: readonly EntityRef[], state: GameState, game: Game, select: Select, cx: FeatureContext): EntityRef[] {
  const joined = select.linked && new Set(linkedEnds(state, game, select.linked))
  const fits = refs.filter(
    (ref) =>
      (joined === undefined || joined.has(ref)) &&
      (select.of === undefined || parseRef(ref)?.kind === select.of) &&
      (select.tag === undefined || (game !== undefined && entityTags(state, game, ref).includes(select.tag))) &&
      (select.trait === undefined || traitOf(state, game, ref, select.trait) !== undefined) &&
      (select.where === undefined || cx.holds(state, game, boundTo(select.where, select, ref, state, game, cx))),
  )
  const by = select.highest ?? select.lowest
  const sign = select.highest !== undefined ? -1 : 1
  // Sorting keeps the game's order between entities that tie.
  const ordered =
    by === undefined
      ? fits
      : fits
          .map((ref) => ({ ref, value: sign * cx.amount(state, game, boundTo(by, select, ref, state, game, cx)) }))
          .sort((a, b) => a.value - b.value)
          .map((entry) => entry.ref)
  return select.take === undefined ? ordered : ordered.slice(0, wholeOf(cx.amount(state, game, select.take)))
}

/** The entities at the end of a selection's link. None for a link the game lacks. */
function linkedEnds(state: GameState, game: Game, linked: NonNullable<Select['linked']>): EntityRef[] {
  const side = 'of' in linked ? 'of' : 'toward'
  const ref = ownerOf(state, (linked as Record<string, string>)[side])
  return ref === undefined ? [] : linkedTo(state, game, linked.link, ref, side)
}

/** The reference a selection's link makes, with any of its kind as the end it picks. */
function linkedReferences(select: Select): Reference[] {
  if (!select.linked) return []
  const { link, of, toward } = select.linked as { link: string; of?: string; toward?: string }
  if ((of === undefined) === (toward === undefined)) return [{ problem: 'linked names one end of the link, of or toward' }]
  const picked = select.of === undefined ? undefined : anyOf(select.of)
  return [{ link, of: of ?? picked, toward: toward ?? picked }]
}

/** A number of entities, a whole one and never below 0. */
const wholeOf = (count: number): number => Math.max(0, Math.floor(count))

/** The entities an `each` draws from those its selection picks, in the order drawn, and the state with the draw counted. */
function drawnFrom(state: GameState, game: Game, select: DrawnSelect, cx: FeatureContext): { refs: EntityRef[]; state: GameState } {
  const left = selected(state, game, select, cx)
  if (select.draw === undefined) return { refs: left, state }
  // The selection as written seeds the draw, kept short for the save: two different ones in a turn draw apart.
  const name = `each|${cx.draw(2 ** 32, JSON.stringify(select)).toString(36)}`
  const { before, state: next } = countDraw(state, name)
  const weights = new Map(
    left.map((ref) => [ref, select.weight === undefined ? 1 : cx.amount(state, game, boundTo(select.weight, select, ref, state, game, cx))]),
  )
  const refs: EntityRef[] = []
  for (let n = wholeOf(cx.amount(state, game, select.draw)); refs.length < n;) {
    const ref = cx.weighted(left, (one) => weights.get(one), name, state.seed, state.turn, before, refs.length)
    if (ref === undefined) break
    refs.push(ref)
    left.splice(left.indexOf(ref), 1)
  }
  return { refs, state: next }
}

/** Returns a `count` condition's selection, its kind or its `Select`. Its own `where` and the condition's must both hold. */
export function countSelect(condition: EntitiesShape['conditions']['count']): Select {
  if (typeof condition.count === 'string') return { of: condition.count, where: condition.where }
  return { ...condition.count, where: bothWheres(condition.count.where, condition.where) }
}

/** Returns the number of distinct entities a `count` condition counts. */
export function counting(state: GameState, condition: EntitiesShape['conditions']['count'], game: Game, cx: FeatureContext): number {
  return selected(state, game, countSelect(condition), cx).length
}

/** A selection in words, for `explain`: `staff where it holds`, `entities tagged fruit`. */
function described(select: Select): string {
  return [
    select.of ?? 'entities',
    select.tag !== undefined ? `tagged ${select.tag}` : '',
    select.trait !== undefined ? `with ${select.trait}` : '',
    select.linked !== undefined ? `linked by ${select.linked.link}` : '',
    select.where !== undefined ? 'where it holds' : '',
    select.take !== undefined ? `(at most ${JSON.stringify(select.take)})` : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/**
 * Returns the references a selection makes, its kind and trait and its `where`. In the `where`, `'$'` stands
 * for any entity of its kind, or stays `'$'` with no kind. Only an `each`'s selection `draws`.
 */
export function selectReferences(select: DrawnSelect, draws = false): Reference[] {
  return [
    ...(select.of !== undefined ? [{ kind: select.of }] : []),
    ...(select.trait !== undefined ? [{ trait: select.trait }] : []),
    ...linkedReferences(select),
    ...(select.as !== undefined && !(typeof select.as === 'string' && AS_NAME.test(select.as))
      ? [{ problem: `as: ${JSON.stringify(select.as)} is not a name: use letters, digits and _, starting with a letter` }]
      : []),
    { when: boundToAny(select.where, select) },
    ...[select.highest, select.lowest, select.weight].flatMap((one) => (one === undefined ? [] : [{ amount: boundToAny(one, select) }])),
    ...[select.take, select.draw].flatMap((one) => (one === undefined ? [] : [{ amount: one }])),
    ...(select.highest !== undefined && select.lowest !== undefined ? [{ problem: 'a selection goes by highest or lowest, not both' }] : []),
    ...(select.draw !== undefined && !draws ? [{ problem: 'only an each effect can draw: anything else is read many times and has to answer the same' }] : []),
    ...(select.weight !== undefined && select.draw === undefined ? [{ problem: 'a selection has a weight and no draw for it to count in' }] : []),
  ]
}

/** The keys that say what a total works out over its selection. */
export const TOTALS = ['total', 'average', 'highest', 'lowest'] as const

/** A total's selection, a kind or a `Select`. */
const overSelect = (over: string | Select): Select => (typeof over === 'string' ? { of: over } : over)

/** Returns a total worked out over its selection, with `read` reading an amount. It's 0 with no entity to read. */
export function totalling(state: GameState, amount: Totals, game: Game, cx: FeatureContext, read: (amount: Amount) => number): number {
  const select = overSelect(amount.over)
  const key = TOTALS.find((name) => name in amount)
  if (!key) return 0
  const of = (value: Amount, ref: EntityRef) => read(boundTo(value, select, ref, state, game, cx))
  const refs = selected(state, game, select, cx)
  const values = refs.map((ref) => of((amount as Record<string, Amount>)[key]!, ref))
  if (!values.length) return 0
  if (key === 'highest') return values.reduce((a, b) => Math.max(a, b))
  if (key === 'lowest') return values.reduce((a, b) => Math.min(a, b))
  if (key === 'total') return values.reduce((a, b) => a + b, 0)
  const weight = (amount as { weight?: Amount }).weight
  // A weight below 0 counts as none, so an average stays between the values it's of.
  const weights = refs.map((ref) => (weight === undefined ? 1 : Math.max(0, of(weight, ref))))
  const all = weights.reduce((a, b) => a + b, 0)
  return all > 0 ? values.reduce((sum, value, i) => sum + value * weights[i]!, 0) / all : 0
}

/** Returns what's wrong with the shape of a total. */
export function totalProblems(amount: Record<string, unknown>): string[] {
  const keys = TOTALS.filter((name) => name in amount)
  const name = keys[0]
  if (!name) return ['an amount with over says what to work out: total, average, highest or lowest']
  if (keys.length > 1) return [`an amount works out one thing over a selection, not ${keys.join(' and ')}`]
  if (typeof amount.over !== 'string' && !isSelect(amount.over)) return [`an amount { ${name} } needs over, a kind or a selection`]
  return amount.weight !== undefined && name !== 'average' ? [`only an average takes a weight, not { ${name} }`] : []
}

const isSelect = (value: unknown): value is Select => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Returns the references a total makes: its selection's, and its amounts' with `'$'` as any entity of the kind. */
export function totalReferences(amount: Totals): Reference[] {
  if (totalProblems(amount).length) return []
  const select = overSelect(amount.over)
  const key = TOTALS.find((name) => name in amount)!
  const inside = [(amount as Record<string, Amount>)[key]!, (amount as { weight?: Amount }).weight]
  return [...selectReferences(select), ...inside.flatMap((one) => (one === undefined ? [] : [{ amount: boundToAny(one, select) }]))]
}

/** What an `each` runs over, in words: its kind, as it always was, or its selection. */
function eachLabel(effect: Select): string {
  const only = effect.tag === undefined && effect.trait === undefined && effect.linked === undefined
  return only && effect.of !== undefined ? effect.of : described({ ...effect, where: undefined })
}

/** The kind a `create` makes. */
function createdKind(effect: EntitiesShape['effects']['create']): string | undefined {
  return typeof effect.create === 'string' ? effect.create : undefined
}

/** The state with a new entity linked as its `links` say. */
function withLinks(state: GameState, game: Game, ref: EntityRef, given: EntityLinks | undefined): GameState {
  let next = state
  for (const [id, ends] of Object.entries(given ?? {})) {
    const link = linkOf(game, id)
    if (!link) continue
    for (const [far, stats] of givenEnds(link, ends)) {
      next = setLinked(next, game, link, ref, far, true)
      if (Object.keys(stats).length) next = writeLinkStats(next, game, link, ref, far, { ...stats })
    }
  }
  return next
}

/** The state with one entity made as a `create` says, and its own effects run with `'$'` as it. */
function createdOne(state: GameState, effect: EntitiesShape['effects']['create'], kind: string, game: Game, cx: EffectContext): GameState {
  const made = (from: GameState, id: string) => {
    const ref = `${kind}:${id}` as EntityRef
    const alone = writeEntity(from, ref, createdRecord({ ...drawnFields(effect.with ?? {}, ref, from, game, cx), like: effect.like as EntityRef | undefined }))
    const next = withLinks(alone, game, ref, effect.with?.links)
    return effect.effects ? cx.runEffects(next, game, cx.buildEffects(game, bindCurrent(effect.effects, ref))) : next
  }
  // A given id is used as it is, unless it is taken, or a whole number that would sort first.
  const id = effect.with?.id
  if (id !== undefined) {
    const ref = `${kind}:${id}`
    if (hasEntity(state, game, ref) || /^\d+$/.test(id)) return state
    // Back after being removed: no longer gone for good.
    const back = state.removed?.includes(ref) ? { ...state, removed: state.removed.filter((entry) => entry !== ref) } : state
    return made(back, id)
  }
  // The next free number, `#1`, `#2`, never reused. Not a bare number: object keys
  // that look like numbers sort before the rest, and entities keep the order they came.
  let n = state.created?.[kind] ?? 0
  do n += 1
  while (hasEntity(state, game, `${kind}:#${n}`))
  return made({ ...state, created: { ...state.created, [kind]: n } }, `#${n}`)
}

/**
 * The state with everything the core keeps about an entity gone: its record, its links, its past and the count of each
 * action done on it. One made again under the same id is new.
 */
function forgotten(state: GameState, ref: string): GameState {
  const left = dropHistory(dropLinks(dropRecord(state, ref), ref), ref)
  const done = Object.entries(left.chosen ?? {}).filter(([key]) => !key.startsWith(`${ref}#`))
  return done.length === Object.keys(left.chosen ?? {}).length ? left : { ...left, chosen: Object.fromEntries(done) }
}

/** What an `each` runs over, as a `Select`, with its `where`. */
function eachSelect(effect: EntitiesShape['effects']['each']): DrawnSelect {
  const select: DrawnSelect = typeof effect.each === 'string' ? { of: effect.each } : effect.each
  return { ...select, where: bothWheres(select.where, effect.where) }
}

/** Two `where`s as one, the selection's own and the one beside it. */
function bothWheres(own: Condition | undefined, beside: Condition | undefined): Condition | undefined {
  return own !== undefined && beside !== undefined ? { all: [own, beside] } : (own ?? beside)
}

/** The kinds the game declares, with the ones its plugins bring. */
function kindIds(game: Game): Set<string> {
  return new Set([...(game.kinds ?? []), ...(game.plugins ?? []).flatMap((plugin) => plugin.content?.kinds ?? [])].map((kind) => kind.id))
}

/**
 * Kinds by id and entities by kind and id: a later pack's replaces an earlier
 * one's. The plugins' kinds come first, so the game's own redeclare them, and
 * the plugins' entities last, made from their content once it is merged.
 */
function merge(): PackMerge<EntitiesShape['game'], EntitiesShape['pack']> {
  const kinds = new Map<string, { value: KindDef; from: string }>()
  // A plugin's kinds, unlisted unless the plugin says: a game that redeclares one keeps what it leaves out.
  const plugged = new Map<string, KindDef>()
  // Keyed `kind:id`: two kinds may each have an entity called the same.
  const entities = new Map<string, { value: EntityDef; from: string }>()
  const addKinds = (list: readonly KindDef[] | undefined, from: string) => {
    for (const kind of list ?? []) kinds.set(kind.id, { value: kind, from })
  }
  const addEntities = (list: readonly EntityDef[] | undefined, from: string) => {
    for (const entity of list ?? []) entities.set(`${entity.of}:${entity.id}`, { value: entity, from })
  }
  // Table rows by trait, then entity: a later pack's row replaces an earlier one's.
  const rows = new Map<string, Map<string, { value: unknown; from: string }>>()
  const addTraits = (table: TraitTable | undefined, from: string) => {
    for (const [id, byRef] of Object.entries(table ?? {})) {
      const into = rows.get(id) ?? new Map<string, { value: unknown; from: string }>()
      rows.set(id, into)
      for (const [ref, value] of Object.entries(byRef ?? {})) into.set(ref, { value, from })
    }
  }
  // Where each worked-out trait came from, by `id` and by `id ref`, for problems.
  const traitFrom = new Map<string, string>()
  return {
    base: () => {},
    // A plugin's own content: its kinds unlisted unless it says, which a game that redeclares one keeps.
    plugin: (content, plugin) => {
      for (const kind of content.kinds ?? []) {
        const unlisted = { ...kind, listed: kind.listed ?? false }
        plugged.set(kind.id, unlisted)
        kinds.set(kind.id, { value: unlisted, from: plugin })
      }
      addEntities(content.entities, plugin)
      addTraits(content.traits, plugin)
    },
    add: (pack, from) => {
      addKinds(pack.kinds, from)
      addEntities(pack.entities, from)
      addTraits(pack.traits, from)
    },
    finish: (game) => {
      game.kinds = [...kinds.values()].map(({ value }) => {
        const theirs = plugged.get(value.id)
        return theirs && theirs !== value ? { ...theirs, ...value } : value
      })
      game.entities = [...entities.values()].map((entry) => entry.value)
      // Every entity's traits worked out once, from the rows over what the entities and kinds declare.
      const table = Object.fromEntries([...rows].map(([id, byRef]) => [id, Object.fromEntries([...byRef].map(([ref, row]) => [ref, row.value]))]))
      game.traits = resolveTraits({ kinds: game.kinds, entities: game.entities, traits: table }) as TraitTable
      for (const [id, byRef] of Object.entries(game.traits)) {
        for (const ref of Object.keys(byRef)) {
          const kind = parseRef(ref)?.kind ?? ''
          const entity = entities.get(ref)
          // The row's pack, else the entity's if it gives the trait itself, else its kind's.
          const ownsIt = Object.hasOwn(entity?.value.traits ?? {}, id)
          const from = rows.get(id)?.get(ref)?.from ?? (ownsIt ? entity?.from : kinds.get(kind)?.from) ?? entity?.from ?? 'base'
          traitFrom.set(`${id} ${ref}`, from)
          if (!traitFrom.has(id)) traitFrom.set(id, from)
        }
      }
    },
    from: (list, id) => {
      if (id === undefined) return undefined
      if (list === 'trait') return traitFrom.get(id)
      return (list === 'kind' ? kinds : entities).get(id)?.from
    },
  }
}

/** The shapes of the traits the game's rules and plugins declare words for, by trait id. */
function traitShapes(game: Game): Map<string, WordShape> {
  const out = new Map<string, WordShape>()
  for (const trait of game.rules?.traits ?? []) if (trait.words) out.set(trait.id, trait.words)
  for (const plugin of game.plugins ?? []) for (const trait of plugin.traits ?? []) if (trait.words) out.set(trait.id, trait.words)
  return out
}

/**
 * Kinds' words, then entities': their own, then their traits'. A trait's
 * words an entity has from its kind's default are named by the kind's key,
 * so a translation gives them once.
 */
function kindWords(game: Game, walk: WordWalk) {
  const shapes = traitShapes(game)
  const fromKind = new Map<string, Map<string, string>>()
  ;(game.kinds ?? []).forEach((kind, index) => {
    const entry = `kind.${kind.id}`
    const where = `kind ${kind.id}`
    walk.source = { list: 'kind', id: kind.id }
    walk.part({ label: true, plural: true }, kind, entry, entry, ['kinds', index], where)
    for (const [id, data] of Object.entries(kind.traits ?? {})) {
      const shape = shapes.get(id)
      if (!shape) continue
      const before = walk.spots.length
      walk.part(shape, data, entry, `${entry}.traits.${id}`, ['kinds', index, 'traits', id], where)
      const own = new Map<string, string>()
      for (const spot of walk.spots.slice(before)) own.set(`${id} ${spot.key.slice(entry.length)} ${spot.text}`, spot.key)
      fromKind.set(kind.id, new Map([...(fromKind.get(kind.id) ?? []), ...own]))
    }
  })
  ;(game.entities ?? []).forEach((entity, index) => {
    const ref = `${entity.of}:${entity.id}`
    walk.source = { list: 'entity', id: ref }
    walk.part({ name: true, description: true }, entity, `entity.${ref}`, `entity.${ref}`, ['entities', index], `entity ${ref}`)
  })
  for (const [id, byRef] of Object.entries(game.traits ?? {})) {
    const shape = shapes.get(id)
    if (!shape) continue
    for (const [ref, data] of Object.entries(byRef ?? {})) {
      const entry = `entity.${ref}`
      const kind = ref.slice(0, ref.indexOf(':'))
      walk.source = { list: 'trait', id: `${id} ${ref}` }
      const before = walk.spots.length
      walk.part(shape, data, entry, `${entry}.traits.${id}`, ['traits', id, ref], `entity ${ref}`)
      for (const spot of walk.spots.slice(before)) {
        const kinds = fromKind.get(kind)?.get(`${id} ${spot.key.slice(entry.length)} ${spot.text}`)
        if (kinds !== undefined) spot.key = kinds
      }
    }
  }
}

/** An entity's name and description, whose tokens the view fills. One a `create` draws from a pool is no words yet. */
const filledReferences = (made: { name?: unknown; description?: unknown } | undefined): Reference[] =>
  [made?.name, made?.description].flatMap((tokens) => (typeof tokens === 'string' ? [{ tokens }] : []))

/** The entities feature, which keeps the changes play makes to entities and creates, removes and counts them. */
export const entities = defineFeature<EntitiesShape>({
  name: 'entities',
  state: {
    entities: { start: () => ({}), load: () => ({}) },
    created: { start: () => ({}), load: () => ({}) },
    removed: { start: () => [], load: () => [] },
  },
  conditions: {
    count: {
      holds: (state, condition, game, cx) => inRange(counting(state, condition, game, cx), condition),
      explain: (state, condition, game, cx) => `${counting(state, condition, game, cx)} ${described(countSelect(condition))}; wants ${wanted(condition)}`,
      references: (condition) => selectReferences(countSelect(condition)),
    },
    entity: {
      holds: (state, condition, game) => hasEntity(state, game, condition.entity),
      explain: (state, condition, game) => `${condition.entity} is ${hasEntity(state, game, condition.entity) ? '' : 'not '}in the game`,
      references: (condition) => ofKind(condition.entity),
    },
  },
  effects: {
    create: {
      apply: (state, effect, game, cx) => {
        const kind = createdKind(effect)
        if (kind === undefined) return state
        // Each is made in turn, so one's effects are done before the next is drawn.
        const count = effect.by === undefined ? 1 : Math.floor(cx.amount(state, game, effect.by))
        let next = state
        for (let made = 0; made < count; made += 1) next = createdOne(next, effect, kind, game, cx)
        return next
      },
      references: (effect) => {
        const kind = createdKind(effect)
        return [
          ...(kind !== undefined ? [{ kind }] : []),
          ...(effect.like !== undefined ? [{ like: effect.like, of: kind }] : []),
          ...(kind !== undefined ? Object.keys(effect.with?.stats ?? {}).map((stat) => ({ stat, starts: kind })) : []),
          ...(effect.effects !== undefined
            ? [
                {
                  within: `in what a created ${kind ?? 'entity'} runs`,
                  refs: [{ effects: kind !== undefined ? bindCurrent(effect.effects, anyOf(kind)) : effect.effects }],
                },
              ]
            : []),
          ...Object.keys(effect.with?.traits ?? {}).map((trait) => ({ trait })),
          ...drawnReferences(effect.with),
          ...(effect.with?.links !== undefined ? [{ links: effect.with.links, starts: kind }] : []),
          ...filledReferences(effect.with),
          ...(effect.by !== undefined ? [{ amount: effect.by }] : []),
          ...(typeof effect.by === 'number' && !(Number.isInteger(effect.by) && effect.by >= 1) ? [{ problem: 'by must be a whole number, 1 or more' }] : []),
          ...(effect.by !== undefined && effect.with?.id !== undefined
            ? [{ problem: `by makes several, but the id "${effect.with.id}" names one: leave one of them out` }]
            : []),
        ]
      },
    },
    remove: {
      apply: (state, effect, game) => {
        const ref = effect.remove
        if (!hasEntity(state, game, ref)) return state
        // A protagonist removed is played no more. What plugins keep about it is theirs to forget.
        const gone = forgotten(state.you === ref ? { ...state, you: null } : state, ref)
        // A declared one stays gone: nothing in the save says it was ever there otherwise.
        return entityDef(game, ref) && !(gone.removed ?? []).includes(ref) ? { ...gone, removed: [...(gone.removed ?? []), ref] } : gone
      },
      references: (effect) => ofKind(effect.remove),
    },
    each: {
      apply: (state, effect, game, cx) => {
        // Who it runs for is decided before it starts: one created on the way is not visited, one removed is skipped.
        const select = eachSelect(effect)
        // One that orders, takes or draws has to know who fits first. The rest ask `where` as they reach each entity.
        const whole = [select.highest, select.lowest, select.take, select.draw].some((part) => part !== undefined)
        const { refs, state: counted } = drawnFrom(state, game, whole ? select : { ...select, where: undefined }, cx)
        let next = counted
        for (const ref of refs) {
          if (!hasEntity(next, game, ref)) continue
          if (!whole && select.where && !cx.holds(next, game, boundTo(select.where, select, ref, next, game, cx))) continue
          next = cx.runEffects(next, game, cx.buildEffects(game, boundTo(effect.effects, select, ref, next, game, cx)))
        }
        return next
      },
      references: (effect) => {
        // Inside, `'$'` is one of the kind it runs over; left as `'$'` when it runs over more than one kind.
        const select = eachSelect(effect)
        return [
          ...selectReferences({ ...select, where: undefined }, true),
          { within: `in each ${eachLabel(select)}`, refs: [{ when: boundToAny(select.where, select) }, { effects: boundToAny(effect.effects, select) }] },
        ]
      },
    },
  },
  pack: { merge },
  content: {
    kinds: { declares: byId('kind'), words: kindWords },
    // An entity's words and its traits' are walked with its kind's, which name a trait's words an entity has from its kind.
    entities: { declares: (entities) => entities.map((entity) => `entity "${entity.of}:${entity.id}"`), words: null },
    traits: {
      declares: (traits) => Object.entries(traits).flatMap(([id, rows]) => Object.keys(rows ?? {}).map((ref) => `trait "${id}" on "${ref}"`)),
      words: null,
    },
  },
  lists: ['kind', 'entity', 'trait'],
  // What older saves copied from content (names, and values equal to where they start) is dropped, so it reads from content again.
  loaded: (state, game) => tidied(state, game),
  check: (game, tools) => {
    tools.twice(
      'kind',
      'kinds',
      (game.kinds ?? []).map((entry) => entry.id),
    )
    tools.twice(
      'entity',
      'entities',
      (game.entities ?? []).map((entry) => `${entry.of}:${entry.id}`),
    )
    const kinds = kindIds(game)
    for (const entity of game.entities ?? []) {
      const source = { list: 'entity', id: `${entity.of}:${entity.id}` }
      const where = `entity ${entity.of}:${entity.id}`
      if (!kinds.has(entity.of)) tools.problem(source, where, `unknown kind "${entity.of}"`)
      // Object keys that look like numbers sort first, which would scramble the order entities came in.
      if (/^\d+$/.test(entity.id)) tools.problem(source, where, 'an entity id must not be a whole number')
      tools.check(source, where, [
        ...Object.keys(entity.stats ?? {}).map((stat) => ({ stat, starts: entity.of })),
        { when: bindCurrent(entity.visible, `${entity.of}:${entity.id}`) },
        ...(entity.image !== undefined ? [{ picture: entity.image }] : []),
        ...filledReferences(entity),
        { ui: entity.ui, on: 'entity', id: `${entity.of}:${entity.id}` },
      ])
    }
    // A kind's `listed` and `flags` are asked of each of its entities, so `'$'` is any one of them.
    for (const kind of game.kinds ?? []) {
      const one = anyOf(kind.id)
      const asked = [...(typeof kind.listed === 'object' ? [kind.listed] : []), ...Object.values(kind.flags ?? {})]
      tools.check({ list: 'kind', id: kind.id }, `kind ${kind.id}`, [
        ...asked.map((when) => ({ when: bindCurrent(when, one) })),
        { ui: kind.ui, on: 'entity', id: kind.id },
      ])
    }
    checkTraits(game, tools)
  },
  resolve: (game) => {
    const kinds = kindIds(game)
    return {
      kind: (ref) => (kinds.has(ref.kind) ? [] : [`unknown kind "${ref.kind}"`]),
      entity: (ref) => {
        if (ref.entity === CURRENT) return []
        const parts = parseRef(ref.entity)
        if (!parts) return [`unknown entity "${ref.entity}": name one as "kind:id"`]
        if (!kinds.has(parts.kind)) return [`unknown kind "${parts.kind}"`]
        if (parts.id === '*') return []
        if (!entityDef(game, ref.entity)) return [`unknown entity "${ref.entity}"`]
        return ref.carrying === undefined || declaredTrait(game, ref.entity, ref.carrying) !== undefined ? [] : [`"${ref.entity}" has no ${ref.carrying} trait`]
      },
      // Who a spoken line is under: a reference, or a bare id read as `character:<id>`, else the one entity with that id.
      speaker: (ref) => {
        const id = ref.speaker
        if (id === 'you' || id === 'player') return []
        if (id.includes(':')) return entityDef(game, id) ? [] : [`a spoken line is under "${id}", which names no entity`]
        if (entityDef(game, `character:${id}`)) return []
        const named = (game.entities ?? []).filter((entity) => entity.id === id)
        if (named.length === 1) return []
        if (named.length > 1) return [`a spoken line is under "${id}", which more than one kind has: name it as "kind:${id}"`]
        return [`a spoken line is under "${id}", which names no entity`]
      },
      like: (ref) => {
        const parts = parseRef(ref.like)
        if (!parts) return ref.like === CURRENT ? [] : [`unknown entity "${ref.like}" to be like`]
        if (!kinds.has(parts.kind)) return [`unknown kind "${parts.kind}"`]
        if (ref.of !== undefined && parts.kind !== ref.of) return [`like names a ${parts.kind}, not a ${ref.of}`]
        if (parts.id !== '*' && !entityDef(game, ref.like)) return [`unknown entity "${ref.like}" to be like: name one the game declares`]
        return []
      },
      links: (ref) => givenProblems(game, ref.starts, undefined, ref.links),
      trait: (ref) => {
        const at = ref.trait.indexOf('/')
        if (at <= 0) return []
        const plugin = game.plugins?.find((entry) => entry.id === ref.trait.slice(0, at))
        return plugin && !traitDef(game, ref.trait) ? [`plugin "${plugin.id}" has no trait "${ref.trait}"`] : []
      },
    }
  },
  // Spoken lines in prose under an id, `@ava: "…"`: each names an entity.
  markup: (_game, text, where, tools) =>
    tools.resolve(
      spokenIds(text).map((speaker) => ({ speaker })),
      where,
    ),
  // Each listed kind's listed, visible entities, with the stats the player can see on each.
  view: (state, game, shown, cx) => ({
    entities: (game.kinds ?? [])
      .filter((kind) => kind.listed !== false)
      .map((kind) => {
        const stats = (game.stats ?? []).filter((stat) => stat.of === kind.id && stat.listed !== false)
        const holdsFor = (when: Condition | undefined, ref: EntityRef) => cx.holds(state, game, bindCurrent(when, ref))
        const entries = entitiesOf(state, game, kind.id)
          .filter((ref) => isShown(state, game, kind, ref, cx))
          .map((ref): EntityView => {
            const id = parseRef(ref)!.id
            const description = entityText(state, game, ref, 'description')
            const image = entityImage(state, game, ref)
            return {
              id,
              ref,
              name: cx.fillTokens(state, game, entityText(state, game, ref, 'name') ?? id),
              description: description === undefined ? null : cx.fillTokens(state, game, description),
              image: image === undefined ? null : artSrc(image),
              tags: entityTags(state, game, ref),
              flags: Object.fromEntries(Object.entries(kind.flags ?? {}).map(([name, when]) => [name, holdsFor(when, ref)])),
              stats: stats.filter((stat) => cx.holds(state, game, bindOwner(stat.visible, ref))).map((stat) => statView(state, game, stat, ref, cx)),
              kv: entityKv(state, game, ref),
              links: linksView(state, game, ref, cx),
              actions: shown.entityActions[ref] ?? [],
              ...withUi(entityUi(state, game, ref)),
            }
          })
        return { id: kind.id, label: kind.label, plural: kind.plural ?? kind.label, unique: kind.unique ?? false, entries }
      }),
  }),
})

/** Whether the view lists an entity: its kind's `listed`, narrowed by its own `visible`. */
function isShown(state: GameState, game: Game, kind: KindDef | undefined, ref: EntityRef, cx: FeatureContext): boolean {
  if (!kind || kind.listed === false) return false
  const holdsFor = (when: Condition | undefined) => cx.holds(state, game, bindCurrent(when, ref))
  return (typeof kind.listed !== 'object' || holdsFor(kind.listed)) && holdsFor(entityDef(game, ref)?.visible)
}

/** An entity's links for the view: each labelled sort from its kind, with the ends the player can see. */
function linksView(state: GameState, game: Game, ref: EntityRef, cx: FeatureContext): LinksView[] {
  const kind = parseRef(ref)?.kind
  const shows = (link: LinkDef, far: EntityRef) =>
    (typeof link.listed !== 'object' || cx.holds(state, game, bindLink(link.listed, ref, far))) &&
    isShown(
      state,
      game,
      game.kinds?.find((entry) => entry.id === link.to),
      far,
      cx,
    )
  return (game.links ?? [])
    .filter((link) => link.from === kind && link.label !== undefined && link.listed !== false)
    .map((link) => {
      const stats = (game.stats ?? []).filter((stat) => stat.of === link.id && stat.listed !== false)
      return {
        id: link.id,
        label: link.label!,
        ...(link.both ? { both: true as const } : {}),
        entries: linkedTo(state, game, link.id, ref)
          .filter((far) => shows(link, far))
          .map((far) => ({
            ref: far,
            name: cx.fillTokens(state, game, entityText(state, game, far, 'name') ?? parseRef(far)!.id),
            stats: stats.filter((stat) => cx.holds(state, game, bindLink(stat.visible, ref, far))).map((stat) => statView(state, game, stat, ref, cx, far)),
          })),
      }
    })
}

/**
 * What is wrong with the game's traits: a plugin's trait id not its own, a
 * trait of a plugin the game has that the plugin doesn't declare, a row for
 * an entity nobody declares, and what each trait's own `check` and
 * `references` say of the data on each entity. Ids without a `/` are the
 * game's, and a plugin the game lacks has its traits let through unchecked.
 */
function checkTraits(game: Game, tools: FeatureCheckTools): void {
  for (const plugin of game.plugins ?? []) {
    const seen = new Set<string>()
    for (const trait of plugin.traits ?? []) {
      const where = `plugin ${plugin.id}`
      if (!trait.id.startsWith(`${plugin.id}/`) || trait.id.length === plugin.id.length + 1)
        tools.problem(undefined, where, `trait "${trait.id}" must be named "${plugin.id}/" and a name`)
      if (seen.has(trait.id)) tools.problem(undefined, where, `two traits share the id "${trait.id}"`)
      seen.add(trait.id)
    }
  }
  // The game's own traits are named without a `/`, which marks a plugin's.
  const own = new Set<string>()
  for (const trait of game.rules?.traits ?? []) {
    if (trait.id.includes('/') || !trait.id) tools.problem(undefined, 'rules', `trait "${trait.id}" is the game's own, so its id has no "/"`)
    if (own.has(trait.id)) tools.problem(undefined, 'rules', `two traits share the id "${trait.id}"`)
    own.add(trait.id)
  }
  const table = resolveTraits(game)
  // A plugin the game has that doesn't declare the trait: most likely a typo.
  const unknownTrait = (id: string): string | undefined => {
    const at = id.indexOf('/')
    if (at <= 0) return undefined
    const plugin = game.plugins?.find((entry) => entry.id === id.slice(0, at))
    return plugin && !traitDef(game, id) ? `plugin "${plugin.id}" has no trait "${id}"` : undefined
  }
  const ids = new Set([...(game.kinds ?? []).flatMap((kind) => Object.keys(kind.traits ?? {})), ...Object.keys(table)])
  for (const id of ids) {
    const what = unknownTrait(id)
    if (what) tools.problem({ list: 'trait', id }, `trait ${id}`, what)
  }
  for (const [id, byRef] of Object.entries(table)) {
    const trait = traitDef(game, id)
    for (const [key, data] of Object.entries(byRef)) {
      const ref = key as EntityRef
      const source = { list: 'trait', id: `${id} ${ref}` }
      const where = `trait ${id} on ${ref}`
      if (!entityDef(game, ref)) {
        tools.problem(source, where, `unknown entity "${ref}"`)
        continue
      }
      if (!trait) continue
      for (const what of trait.check?.(data, { game, ref }) ?? []) tools.problem(source, where, what)
      const refs = trait.references?.(data, { game, ref }) ?? []
      if (refs.length) tools.check(source, where, refs)
    }
  }
}

/** One record with what content already says taken out; undefined when nothing is left of a declared one's. */
function tidiedRecord(record: EntityState, def: EntityDef | undefined, kind: string, game: Game): EntityState | undefined {
  const next: EntityState = {}
  if (record.name !== undefined && record.name !== def?.name) next.name = record.name
  // What it was created with, description and picture included, is only ever written by play.
  if (record.description !== undefined) next.description = record.description
  if (record.image !== undefined) next.image = record.image
  // What it was created like and with is only ever written by play.
  if (record.like !== undefined) next.like = record.like
  if (record.tags?.length) next.tags = record.tags
  if (record.traitData && Object.keys(record.traitData).length) next.traitData = record.traitData
  const stats = Object.entries(record.stats ?? {}).filter(([id, value]) => {
    // One made like another reads what it lacks from that one, not from the stat's start: keep it all.
    if (record.like !== undefined) return true
    const stat = statOf(game, id)
    if (!stat || stat.of !== kind || stat.derive !== undefined) return true
    return value !== (def?.stats?.[id] ?? stat.start ?? 0)
  })
  if (stats.length) next.stats = Object.fromEntries(stats)
  const kv = Object.entries(record.kv ?? {}).filter(([key, value]) => def?.kv?.[key] !== value)
  if (kv.length) next.kv = Object.fromEntries(kv)
  // A trait's state is only ever written by play.
  if (record.traits && Object.keys(record.traits).length) next.traits = record.traits
  // A created one's record is what says it is there, so it stays, however little is left.
  if (def && !Object.keys(next).length) return undefined
  return next
}

/**
 * The save's entity records with what content says dropped: a declared
 * entity's name, and stats and kv keys equal to where they start. Saves
 * before version 15 copied all of it, which would hide a fix to the content.
 * Nothing left means no record, and a kind with no records goes too.
 */
function tidied(state: GameState, game: Game): GameState {
  if (!state.entities) return state
  const out: Record<string, Record<string, EntityState>> = {}
  for (const [kind, byId] of Object.entries(state.entities)) {
    for (const [id, record] of Object.entries(byId ?? {})) {
      const next = tidiedRecord(record, entityDef(game, `${kind}:${id}`), kind, game)
      if (next) out[kind] = { ...out[kind], [id]: next }
    }
  }
  return JSON.stringify(out) === JSON.stringify(state.entities) ? state : { ...state, entities: out }
}
