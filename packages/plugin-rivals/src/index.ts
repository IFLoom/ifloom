/**
 * @ifloom/plugin-rivals: entities that take a turn of their own, such as the
 * café across the road. A rival is an entity of any kind that carries the
 * `rivals/rival` trait, which lists the moves it can make. Moves are content,
 * in `data.rivals.moves`, each with a score for how much a rival wants it.
 *
 * As a turn ends, each rival in play scores every move it has, on every entity
 * the move can be made on, and makes one. They go one after another, each
 * seeing what the last did, in an order drawn each turn so that none always
 * goes first. Every draw goes by the save's seed and the turn.
 */
import {
  amountOf,
  artSrc,
  declaredTrait,
  declaredWithTrait,
  draw,
  entityImage,
  entityName,
  fillArgs,
  namesOfMade,
  holds,
  inRange,
  parseRef,
  traitOf,
  weighted,
  withTrait,
  type Amount,
  type Condition,
  type EffectRef,
  type EntityRef,
  type Game,
  type GameState,
  type Range,
  type Select,
} from '@ifloom/engine'
import {
  arg,
  bindAnySelected,
  bindSelected,
  defineCalls,
  defineData,
  definePlugin,
  hasEntity,
  list,
  selectedEntities,
  selectionReferences,
  type ConditionsOf,
  type DefinedPlugin,
  type PluginContext,
  type PluginProblem,
  type Reference,
  type TraitDef,
} from '@ifloom/engine/plugin'
import { SHAPES } from './shapes.ts'

/** The data of the `rivals/rival` trait, which makes an entity a rival. Its fields can name the rival itself as `'$'`. */
export type Rival = {
  /** The ids of the moves it can make, from `data.rivals.moves`. */
  moves: string[]
  /** The number of moves it makes each turn. It's 1 if left out. */
  acts?: Amount
  /**
   * The way it chooses. `'weighted'` draws a move by its score, so it leans one way without being predictable, and
   * `'best'` always takes the highest. It's `'weighted'` if left out.
   */
  choose?: 'weighted' | 'best'
  /** The condition under which it acts. Always, if left out. */
  when?: Condition
}

/**
 * A move the game declares in `data.rivals.moves`. In every field, `$rival` is the rival making it, and the name `each`
 * gives in its `as` is the entity it's made on.
 */
export type RivalMoveDef = {
  /** The move's id, unique among the game's moves. */
  id: string
  /**
   * The entities the move can be made on, a kind or a `Select`, each scored apart. `{ of: 'street', as: 'street' }`
   * makes `$street` the one. Left out, the move is on nothing in particular.
   */
  each?: string | Select
  /** The condition under which the move can be made. Always, if left out. */
  when?: Condition
  /** The score, how much a rival wants the move now. One of 0 or less is never made. */
  score: Amount
  /** The effects that run when a rival makes the move. */
  effects?: EffectRef[]
  /** The line the player reads about it, such as `'$rival puts up posters on $street.'`. One with none is never shown. */
  text?: string
  /** The condition under which the player hears of it, asked as it's made. Always, if left out. */
  visible?: Condition
}

/** A move a rival made as the last turn ended, as a save keeps it. */
export type MadeMove = {
  /** The rival that made it, as a reference. */
  rival: string
  /** The move's id in `data.rivals.moves`. */
  move: string
  /** The entity it was made on, for a move with an `each`. */
  on?: string
  /** True when the player hears of it. */
  seen: boolean
  /** The names of those of the two that were made in play, for when the move or a later one removes them. */
  names?: { rival?: string; on?: string }
}

/** The rivals' state in a save. */
export type RivalsState = {
  /** The moves made as the last turn ended, in the order made. */
  last: MadeMove[]
}

/** An entity in the rivals' view, a rival or what it made a move on. */
export type RivalEntity = {
  /** The entity's reference. */
  ref: string
  /** The entity's name. */
  name: string
  /** The entity's picture's path, through `artSrc`. Left out when it has none. */
  image?: string
}

/** A move the player heard of, in `view.plugins.rivals.last`. */
export type RivalMove = {
  /** The move's key, unique in the list, for a UI that needs one. */
  key: string
  /** The move's id. */
  move: string
  /** The rival that made it. */
  rival: RivalEntity
  /** The entity it was made on, or null for a move on nothing in particular. */
  on: RivalEntity | null
  /** The line about it, with the names filled in. */
  text: string
}

/** The rivals as the player sees them, in `view.plugins.rivals`. */
export type RivalsView = {
  /** The moves the player heard of as the last turn ended, in the order made. */
  last: RivalMove[]
}

const ID = 'rivals'
const RIVAL = 'rivals/rival'
/** A rival as a selection of one, so `$rival` is bound as a selection's own name is. */
const AS_RIVAL: Select = { as: 'rival' }

/** The plugin's one list, as content writes it in `data.rivals.moves`, with the words a player reads in each. */
const DATA = defineData(ID, { moves: list<RivalMoveDef>({ noun: 'rival move', words: { text: true, effects: 'effects' } }) })

/** The plugin's calls, and what each takes. */
const CALLS = defineCalls(ID, {
  conditions: {
    /** Moves made as the last turn ended, in a range. */
    made: { move: arg.entry(DATA.moves).optional(), rival: arg.entity(RIVAL).optional(), on: arg.entity().optional(), ...arg.bounds },
  },
})

/**
 * What content writes for each of the plugin's calls (from `CALLS`), its
 * trait and its view, so a misspelled argument fails to compile.
 */
declare module '@ifloom/engine' {
  interface ConditionRegistry extends ConditionsOf<typeof CALLS> {}
  interface TraitRegistry {
    'rivals/rival': Rival
  }
  interface ViewRegistry {
    rivals: RivalsView
  }
}

/** Returns the game's moves, `data.rivals.moves` from its content and packs, in declared order. */
export function rivalMovesOf(game: Game): RivalMoveDef[] {
  return DATA.moves.all(game)
}

/** Returns every rival in the game now, as references, whether or not it's acting. */
export function rivalsOf(state: GameState, game: Game): EntityRef[] {
  return withTrait(state, game, RIVAL)
}

type Context = PluginContext<RivalsState>

/** A move a rival could make now, on an entity if it has an `each`, with how much it wants to. */
type Option = { def: RivalMoveDef; on?: EntityRef; score: number }

/** Part of a move, with the entity it's on and then the rival put in: `'$'` is the entity where there is one, else the rival. */
function boundFor<T>(state: GameState, game: Game, part: T, def: RivalMoveDef, rival: EntityRef, on: EntityRef | undefined): T {
  return bindSelected(state, game, on === undefined ? part : bindSelected(state, game, part, def.each!, on), AS_RIVAL, rival)
}

/** Every move a rival could make now that it wants to at all. */
function optionsOf(state: GameState, game: Game, rival: EntityRef, moves: readonly string[]): Option[] {
  return moves.flatMap((id) => {
    const def = DATA.moves.get(game, id)
    if (!def) return []
    // Bound inside an `each`, so the selection keeps its own `'$'` and its conditions can name the rival.
    const targets = def.each === undefined ? [undefined] : selectedEntities(state, game, bindSelected(state, game, { each: def.each }, AS_RIVAL, rival).each)
    return targets.flatMap((on): Option[] => {
      const { when, score } = boundFor(state, game, { when: def.when, score: def.score }, def, rival, on)
      if (!holds(state, game, when)) return []
      const wants = amountOf(state, game, score)
      return wants > 0 ? [{ def, ...(on === undefined ? {} : { on }), score: wants }] : []
    })
  })
}

/** The state after one rival's go: the moves it makes, and what the save keeps of them. */
function acted(state: GameState, rival: EntityRef, context: Context): { state: GameState; made: MadeMove[] } {
  const { game } = context
  const made: MadeMove[] = []
  const declared = traitOf(state, game, rival, RIVAL)
  const data = declared && bindSelected(state, game, declared, AS_RIVAL, rival)
  if (!data || !hasEntity(state, game, rival) || !holds(state, game, data.when)) return { state, made }
  let next = state
  const acts = Math.max(0, Math.floor(amountOf(state, game, data.acts ?? 1)))
  // One that removes itself, or has nothing left it wants, stops there.
  for (let n = 0; n < acts && hasEntity(next, game, rival); n += 1) {
    const options = optionsOf(next, game, rival, data.moves)
    const chosen =
      data.choose === 'best'
        ? options.reduce<Option | undefined>((best, one) => (best && best.score >= one.score ? best : one), undefined)
        : weighted(options, (one) => one.score, ID, state.seed, state.turn, rival, n)
    if (!chosen) break
    const { def, on } = chosen
    const { effects, visible } = boundFor(next, game, { effects: def.effects ?? [], visible: def.visible }, def, rival, on)
    const names = namesOfMade(next, game, { rival, ...(on === undefined ? {} : { on }) })
    made.push({
      rival,
      move: def.id,
      ...(on === undefined ? {} : { on }),
      seen: def.text !== undefined && holds(next, game, visible),
      ...(Object.keys(names).length ? { names } : {}),
    })
    next = context.apply(effects, next)
  }
  return { state: next, made }
}

/** Every rival's go, in this turn's order. */
function turned(state: GameState, context: Context): GameState {
  const { game } = context
  const places = new Map(rivalsOf(state, game).map((ref) => [ref, draw(2 ** 32, ID, state.seed, state.turn, 'order', ref)]))
  const order = [...places.keys()].sort((a, b) => places.get(a)! - places.get(b)!)
  const last: MadeMove[] = []
  let next = state
  for (const rival of order) {
    const go = acted(next, rival, context)
    next = go.state
    last.push(...go.made)
  }
  return last.length || context.get(next).last.length ? context.set({ last }, next) : next
}

/** An entity for the view, one that's gone by the name it had. */
function entityView(state: GameState, game: Game, ref: string, name: string | undefined): RivalEntity {
  const image = entityImage(state, game, ref)
  return {
    ref,
    name: hasEntity(state, game, ref) ? entityName(state, game, ref) : (name ?? entityName(state, game, ref)),
    ...(image ? { image: artSrc(image) } : {}),
  }
}

function rivalsView(state: GameState, { slice, game }: Context): RivalsView {
  return {
    last: slice.last.flatMap(({ rival, move, on, seen, names }, at): RivalMove[] => {
      const def = DATA.moves.get(game, move)
      if (!seen || !def?.text) return []
      const as = typeof def.each === 'object' ? def.each.as : undefined
      // By the names they had, for one the move took away.
      const gone = { ...(names?.rival === undefined ? {} : { rival: names.rival }), ...(as === undefined || names?.on === undefined ? {} : { [as]: names.on }) }
      const text = fillArgs(state, game, def.text, { rival, ...(as !== undefined && on !== undefined ? { [as]: on } : {}) }, gone)
      return [
        {
          key: String(at),
          move,
          rival: entityView(state, game, rival, names?.rival),
          on: on === undefined ? null : entityView(state, game, on, names?.on),
          text,
        },
      ]
    }),
  }
}

/** The kinds of the rivals content gives a move, by their own trait or their kind's. One made in play can have it too, which only play knows. */
function kindsWith(game: Game, move: string): string[] {
  const has = (data: Partial<Rival> | undefined) => Boolean(data?.moves?.includes(move))
  const kinds = (game.kinds ?? []).filter((kind) => has(kind.traits?.[RIVAL])).map((kind) => kind.id)
  const own = declaredWithTrait(game, RIVAL).filter((ref) => has(declaredTrait(game, ref, RIVAL)))
  return [...new Set([...kinds, ...own.map((ref) => parseRef(ref)!.kind)])]
}

/** What a move names, for the checker, with any entity it could be made on put in, and any rival of each kind that has it. */
function moveReferences(def: RivalMoveDef, game: Game): Reference[] {
  const { each, when, score, effects, visible, text } = def
  const parts = { when, score, effects, visible }
  const on = each === undefined ? parts : bindAnySelected(parts, each)
  const named = ({ when, score, effects, visible }: typeof parts, each: string | Select | undefined): Reference[] => [
    ...(each === undefined ? [] : [{ within: 'each', refs: selectionReferences(each) }]),
    { when },
    ...(score === undefined ? [] : [{ within: 'score', refs: [{ amount: score }] }]),
    { effects },
    { within: 'visible', refs: [{ when: visible }] },
  ]
  const kinds = kindsWith(game, def.id)
  // With no rival known to have it, only what doesn't ask about the rival can be looked up.
  const free = <T>(part: T): T | undefined => (JSON.stringify(part)?.includes('$rival') ? undefined : part)
  const refs = kinds.length
    ? kinds.flatMap((of) => {
        const bound = bindAnySelected({ on: { ...on }, each }, { of, as: 'rival' })
        return named(bound.on, bound.each)
      })
    : named({ when: free(on.when), score: free(on.score)!, effects: free(on.effects), visible: free(on.visible) }, free(each))
  // Two kinds with the move name most of the same things.
  return [...new Map(refs.map((ref) => [JSON.stringify(ref), ref])).values(), { words: text, field: 'text' }]
}

const rivalTrait: TraitDef<'rivals/rival'> = {
  id: RIVAL,
  check: (data) => [
    ...(Array.isArray(data?.moves) && data.moves.length ? [] : ['a rival needs its moves, a list']),
    ...(data?.choose === undefined || data.choose === 'weighted' || data.choose === 'best' ? [] : ["choose is 'weighted' or 'best'"]),
  ],
  references: (data, { ref }) => {
    const { when, acts } = bindAnySelected({ when: data?.when, acts: data?.acts }, { of: parseRef(ref)?.kind, as: 'rival' })
    return [...(Array.isArray(data?.moves) ? data.moves.map((id) => DATA.moves.ref(id)) : []), { when }, ...(acts === undefined ? [] : [{ amount: acts }])]
  },
}

/** The plugin. Add it to the game's `plugins`, and put moves in the content's `data.rivals.moves`. */
function rivalsPlugin(): DefinedPlugin<RivalsState, RivalsView> {
  return definePlugin<RivalsState, RivalsView, typeof CALLS>({
    id: ID,
    version: 1,
    shapes: SHAPES,
    calls: CALLS,
    data: DATA,
    traits: [rivalTrait],
    start: () => ({ last: [] }),
    conditions: {
      /** `{ 'rivals/made': { move, rival, on } }`: made as the last turn ended, once or in a range. */
      made: (state, args, { slice, game }) =>
        inRange(
          state,
          game,
          slice.last.filter(
            (one) =>
              (args.move === undefined || one.move === args.move) &&
              (args.rival === undefined || one.rival === args.rival) &&
              (args.on === undefined || one.on === args.on),
          ).length,
          args,
        ),
    },
    onTurn: turned,
    view: rivalsView,
    references: { content: (game) => DATA.moves.content(game, (def) => moveReferences(def, game)) },
    check: (game) => {
      const problems: PluginProblem[] = []
      for (const def of rivalMovesOf(game)) {
        const as = typeof def.each === 'object' ? def.each.as : undefined
        if (as === 'rival') problems.push(DATA.moves.problem(def.id, `each can't be as: "rival": $rival is whoever makes the move`))
        for (const [, name] of def.text?.matchAll(/\$([A-Za-z][A-Za-z0-9_]*)/g) ?? []) {
          if (name !== 'rival' && name !== as)
            problems.push(DATA.moves.problem(def.id, `$${name} is in its text, which can use $rival${as === undefined ? '' : ` and $${as}`}`))
        }
      }
      return problems
    },
  })
}

/** The trait that makes an entity a rival. */
const rival = (data: Rival): { 'rivals/rival': Rival } => ({ [RIVAL]: data })
/** A condition: a move was made as the last turn ended. */
const made = ({ move, rival: by, on, ...range }: Range & { move?: string; rival?: string; on?: string } = {}): Condition =>
  CALLS.conditions.made({
    ...(move === undefined ? {} : { move }),
    ...(by === undefined ? {} : { rival: by as EntityRef }),
    ...(on === undefined ? {} : { on: on as EntityRef }),
    ...range,
  })

/**
 * Returns the rivals plugin, for the game's `plugins`. Its helpers write its trait and its condition, such as
 * `rivals.rival({ moves: ['posters'] })`.
 *
 * Content declares the moves in `data.rivals.moves`, and puts the trait on each entity that makes them.
 */
export const rivals = Object.assign(rivalsPlugin, {
  /** Returns the `rivals/rival` trait, to spread into an entity's or a kind's `traits`. */
  rival,
  /** Returns the `rivals/made` condition, which holds when a move was made as the last turn ended, or so many were. */
  made,
})
