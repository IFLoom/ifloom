/**
 * @ifloom/plugin-projects: work that takes people and time and may not come
 * off, such as refitting a café, an expedition or a job on the side. Content
 * declares the projects in `data.projects.projects`; the player plans one,
 * chooses who goes, sees the chance, and starts it.
 *
 * Planning is free and ends no turn. Starting pays the cost, keeps the people
 * busy and fixes the chance, so the player gets the odds they agreed to. The
 * project ends as its last turn does, on a draw seeded by the save and the
 * project's own number, so waiting or reordering can't change it.
 *
 * A project's `turns`, `chance` and effects can ask who is on it with
 * `projects.onThis('$')`. The people being asked about are put in the plugin's
 * state while one is read or run, and taken out again, so a save never holds
 * them. Before anyone can be chosen there is no one to ask about, so the
 * checker reports it in `when`, `blocked`, `on` and `who`.
 */
import {
  amountOf,
  artSrc,
  buildEffects,
  chance as drawChance,
  entityImage,
  entityName,
  holds,
  inRange,
  notify,
  reasonOf,
  stringOf,
  type ActionCost,
  type Amount,
  type Blocked,
  type CommandRef,
  type Condition,
  type Effect,
  type EffectRef,
  type EntityRef,
  type Game,
  type GameState,
  type Price,
  type Range,
  type RenderedChoice,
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
  isSelected,
  list,
  panelOf,
  priceView,
  renderAction,
  selectedEntities,
  selectionReferences,
  type CommandsOf,
  type ConditionsOf,
  type DefinedPlugin,
  type PluginContext,
  type PluginProblem,
  type Reference,
  type TurnContext,
} from '@ifloom/engine/plugin'
import { SHAPES } from './shapes.ts'

/**
 * The people a project takes, a selection of entities with how many. Its `where` can name the project's target by the
 * name `on` gives it.
 */
export type ProjectPeople = Select & {
  /** The fewest people it takes. It's 1 if left out. */
  min?: Amount
  /** The most people it takes. Any number if left out. */
  max?: Amount
}

/**
 * A project the game declares in `data.projects.projects`. Every field but `name` and `description` can name its target,
 * as `'$'` or by the name `on` gives it.
 */
export type ProjectDef = {
  /** The project's id, unique among the game's projects. */
  id: string
  /** The project's name, such as "Repaint the front". */
  name: string
  /** The project's description, a line on what it involves. */
  description?: string
  /** The project's picture, a path in the game's `art/` folder. */
  image?: string
  /**
   * The entities the project can be done on, a kind or a `Select`, one at a time. `{ of: 'street', as: 'street' }` makes
   * `$street` the one chosen. Left out, the project has no target.
   */
  on?: string | Select
  /**
   * The people who can go on it. Those busy on another project can't. Left out, the player does it alone.
   */
  who?: ProjectPeople
  /** The condition under which the project is offered. Always, if left out. */
  when?: Condition
  /** The rules that refuse it for now, each with its reason. One with `hide` leaves the project off. */
  blocked?: Blocked[]
  /** The stats it spends as it starts. */
  cost?: ActionCost
  /** The number of turns it takes, 1 or more, worked out as it starts. */
  turns: Amount
  /** The chance that it comes off, from 0 to 100, fixed as it starts. It always comes off if left out. */
  chance?: Amount
  /** The effects that run as it starts, after its cost. */
  starts?: EffectRef[]
  /** The effects that run when it comes off. */
  done?: EffectRef[]
  /** The effects that run when it doesn't, or when everyone on it has left the game. */
  failed?: EffectRef[]
}

/** A project under way, as a save keeps it. */
export type RunningProject = {
  /** The project's number, counted from 1 in the order started, which also seeds its draw. */
  n: number
  /** The project's id in `data.projects.projects`. */
  project: string
  /** The entity it's done on, for a project with a target. */
  on?: string
  /** The people on it, as references. */
  who: string[]
  /** The number of turns it takes. */
  turns: number
  /** The number of turns still to go. */
  left: number
  /** The chance it was started with, from 0 to 100, or null when it always comes off. */
  chance: number | null
}

/** The projects a save keeps for the player. */
export type ProjectsState = {
  /** The project being planned, with the people chosen so far, or null. */
  plan: { project: string; on?: string; who: string[] } | null
  /** The projects under way, in the order started. */
  running: RunningProject[]
  /** The number of projects ever started. */
  started: number
  /** The number of times each project, on each target, has come off and failed. */
  ended: { project: string; on?: string; done: number; failed: number }[]
  /** The people on the project whose fields are being read. It's set only for as long as they are, never in a save. */
  asked?: string[]
}

/** An entity in the projects' view, a target or a person. */
export type ProjectEntity = {
  /** The entity's reference. */
  ref: string
  /** The entity's name. */
  name: string
  /** The entity's picture's path, through `artSrc`. Left out when it has none. */
  image?: string
}

/** A project the player can plan, in `ProjectsView.offers`. */
export type ProjectOffer = {
  /** The project's id. */
  id: string
  /** The project's name. */
  name: string
  /** The project's description, or an empty string. */
  description: string
  /** The project's picture's path, through `artSrc`. Null when it has none. */
  image: string | null
  /** The price of starting it, or null when it's free. */
  price: Price | null
  /** The choice that plans it. Null for a project with targets, which has one on each. */
  plan: RenderedChoice | null
  /** The entities it can be done on, each with the choice that plans it there. Empty for a project with no target. */
  targets: (ProjectEntity & { plan: RenderedChoice })[]
}

/** A person who could go on the planned project, in `ProjectPlan.people`. */
export type ProjectPerson = ProjectEntity & {
  /** True when they're chosen. */
  picked: boolean
  /** The choice that takes them on, or leaves them out when they're chosen. */
  choice: RenderedChoice
}

/** The project being planned, in `ProjectsView.plan`. */
export type ProjectPlan = {
  /** The project's id. */
  id: string
  /** The project's name. */
  name: string
  /** The project's description, or an empty string. */
  description: string
  /** The project's picture's path, through `artSrc`. Null when it has none. */
  image: string | null
  /** The entity it's done on, or null when it has no target. */
  on: ProjectEntity | null
  /** The people who could go, in order. Empty when the player goes alone. */
  people: ProjectPerson[]
  /** The fewest people it takes, 0 when the player goes alone. */
  min: number
  /** The most people it takes, or null for any number. */
  max: number | null
  /** The number of turns it would take. */
  turns: number
  /** The chance with the people chosen so far, from 0 to 100. Null when it always comes off. */
  chance: number | null
  /** The choice that starts it, with its price. */
  start: RenderedChoice
  /** The choice that drops the plan. */
  cancel: RenderedChoice
}

/** A project under way, in `ProjectsView.running`. */
export type ProjectUnderWay = {
  /** The key that tells it apart from the others under way, for the `projects/cancel` command. */
  key: string
  /** The project's id. */
  id: string
  /** The project's name. */
  name: string
  /** The entity it's done on, or null when it has no target. */
  on: ProjectEntity | null
  /** The people on it who are still in the game. */
  who: ProjectEntity[]
  /** The number of turns it takes. */
  turns: number
  /** The number of turns still to go. */
  left: number
  /** The chance it was started with, from 0 to 100. Null when it always comes off. */
  chance: number | null
  /** The choice that calls it off. */
  cancel: RenderedChoice
}

/** The projects as the player sees them, in `view.plugins.projects`. */
export type ProjectsView = ProjectsPanel & {
  /**
   * The projects on the open `projects` panel, or null while it's closed. What's on offer is left out while one is being
   * planned.
   */
  panel: ProjectsPanel | null
}

/** The projects to show, all of them in {@link ProjectsView} and those on the open panel in its `panel`. */
export type ProjectsPanel = {
  /** The projects on offer, in the order declared. */
  offers: ProjectOffer[]
  /** The project being planned, or null. */
  plan: ProjectPlan | null
  /** The projects under way, in the order started. */
  running: ProjectUnderWay[]
}

const ID = 'projects'
/** The panel a UI draws the projects in. */
const PANEL = 'projects'

/** The plugin's one list, as content writes it in `data.projects.projects`, with the words a player reads in each. */
const DATA = defineData(ID, {
  projects: list<ProjectDef>({
    noun: 'project',
    words: { name: true, description: true, blocked: [{ reason: true }], starts: 'effects', done: 'effects', failed: 'effects' },
  }),
})

/** What picks out projects: one, one on a target, or any. */
const WHICH = {
  /** The project. Any, with none. */
  project: arg.entry(DATA.projects).optional(),
  /** Only on this entity. */
  on: arg.entity().optional(),
  ...arg.bounds,
}

/** The plugin's calls, and what each takes. */
const CALLS = defineCalls(ID, {
  conditions: {
    /** On the project whose own fields ask. */
    onThis: { entity: arg.entity() },
    /** On any project under way. */
    busy: { entity: arg.entity() },
    /** Projects under way, in a range. */
    running: WHICH,
    /** Projects that came off, in a range. */
    done: WHICH,
    /** Projects that failed, in a range. */
    failed: WHICH,
  },
  commands: {
    /** Plan the project `id`, on an entity if it has a target. */
    plan: { id: arg.entry(DATA.projects), on: arg.entity().optional() },
    /** Choose the person `id` for the plan. */
    pick: { id: arg.entity() },
    /** Leave the person `id` out of the plan. */
    drop: { id: arg.entity() },
    /** Pay for the plan and begin. */
    start: {},
    /** Drop the plan, or call off the project under way with the key `id`. */
    cancel: { id: arg.string().optional() },
  },
})

/**
 * What content writes for each of the plugin's calls (from `CALLS`) and its
 * view, so a call with a misspelled argument fails to compile.
 */
declare module '@ifloom/engine' {
  interface ConditionRegistry extends ConditionsOf<typeof CALLS> {}
  interface CommandRegistry extends CommandsOf<typeof CALLS> {}
  interface ViewRegistry {
    projects: ProjectsView
  }
}

/** Returns the game's projects, `data.projects.projects` from its content and packs, in declared order. */
export function projectsOf(game: Game): ProjectDef[] {
  return DATA.projects.all(game)
}

/** Returns the project with this id, or undefined when the game has none. */
export function projectOf(game: Game, id: string): ProjectDef | undefined {
  return DATA.projects.get(game, id)
}

type Context = PluginContext<ProjectsState>

/**
 * A project with its target put in. `who` is bound as a selection inside the project, so its `'$'` stays each person,
 * and its name and description are left as they are.
 */
function bound(state: GameState, game: Game, def: ProjectDef, on: string | undefined): ProjectDef {
  if (def.on === undefined || on === undefined) return def
  const { id, name, description, on: select, who, ...rest } = def
  const all = bindSelected(state, game, { ...rest, ...(who ? { each: who } : {}) }, select!, on as EntityRef) as typeof rest & { each?: ProjectPeople }
  const { each, ...fields } = all
  return { id, name, description, on: select, ...(each ? { who: each } : {}), ...fields }
}

/** The state while a project's fields are read, with the people on it for `projects/onThis`. */
const asking = (state: GameState, who: readonly string[], context: Context): GameState => context.set({ ...context.get(state), asked: [...who] }, state)

/** A project's effects run with its people asked about, then whoever was before: one that ends a turn can end another project on the way. */
function applied(state: GameState, effects: readonly EffectRef[], who: readonly string[], context: Context): GameState {
  const before = context.get(state).asked
  const next = context.apply([...effects], asking(state, who, context))
  const { asked: _, ...rest } = context.get(next)
  return context.set({ ...rest, ...(before === undefined ? {} : { asked: before }) }, next)
}

const isBusy = (slice: ProjectsState, ref: string): boolean => slice.running.some((one) => one.who.includes(ref))

const isRunning = (slice: ProjectsState, project: string, on: string | undefined): boolean =>
  slice.running.some((one) => one.project === project && one.on === on)

/** A chance as a whole number from 0 to 100, or null for a project that always comes off. */
function chanceOf(state: GameState, game: Game, def: ProjectDef): number | null {
  return def.chance === undefined ? null : Math.min(100, Math.max(0, Math.round(amountOf(state, game, def.chance))))
}

const turnsOf = (state: GameState, game: Game, def: ProjectDef): number => Math.max(1, Math.floor(amountOf(state, game, def.turns)))

/** What is being planned now: the project with its target in, who could go and who of them is chosen. */
type Planned = {
  def: ProjectDef
  on: string | undefined
  /** Everyone who could go, busy or not. */
  could: EntityRef[]
  /** Those chosen who still can. */
  who: string[]
  min: number
  max: number | null
  /** The state its fields are read in, with those chosen as the people on it. */
  state: GameState
}

/** The plan as it stands, or undefined with none, or when its project or target has gone. */
function plannedOf(state: GameState, context: Context): Planned | undefined {
  const { game } = context
  const slice = context.get(state)
  const plan = slice.plan
  const declared = plan && projectOf(game, plan.project)
  if (!plan || !declared || (plan.on !== undefined && !hasEntity(state, game, plan.on))) return undefined
  const def = bound(state, game, declared, plan.on)
  const could = def.who ? selectedEntities(state, game, def.who) : []
  const who = plan.who.filter((ref) => could.includes(ref as EntityRef) && !isBusy(slice, ref))
  const count = (amount: Amount) => Math.max(0, Math.floor(amountOf(state, game, amount)))
  return {
    def,
    on: plan.on,
    could,
    who,
    min: def.who ? count(def.who.min ?? 1) : 0,
    max: def.who?.max === undefined ? null : count(def.who.max),
    state: asking(state, who, context),
  }
}

/** Why the player can't plan a project on a target, and whether it's left off for it. */
function planRefusal(state: GameState, id: string, on: string | undefined, context: Context): { reason: string; hide?: boolean } | undefined {
  const { game } = context
  const declared = projectOf(game, id)
  if (!declared) return { reason: stringOf(game, 'projects/unknown'), hide: true }
  const covered = declared.on === undefined ? on === undefined : on !== undefined && isSelected(state, game, declared.on, on as EntityRef)
  return covered ? refusalOn(state, declared, on, context) : { reason: stringOf(game, 'projects/notHere'), hide: true }
}

/** The same, on a target its `on` covers. */
function refusalOn(state: GameState, declared: ProjectDef, on: string | undefined, context: Context): { reason: string; hide?: boolean } | undefined {
  const { game } = context
  // Asked of every target each time the view is made, so only the parts it reads are bound.
  const { id, name, turns, on: select, when, blocked } = declared
  const def = bound(state, game, { id, name, turns, on: select, when, blocked }, on)
  if (!holds(state, game, def.when)) return { reason: stringOf(game, 'projects/notHere'), hide: true }
  for (const entry of def.blocked ?? []) if (holds(state, game, entry.when)) return { reason: reasonOf(game, entry.reason), hide: entry.hide }
  if (isRunning(context.get(state), declared.id, on)) return { reason: stringOf(game, 'projects/underWay') }
  return undefined
}

/** Why a person can't be chosen for the plan, or undefined. */
function pickRefusal(ref: string, planned: Planned | undefined, context: Context): string | undefined {
  const { game, slice } = context
  if (!planned) return stringOf(game, 'projects/noPlan')
  if (!planned.could.includes(ref as EntityRef)) return stringOf(game, 'projects/notThem')
  if (isBusy(slice, ref)) return stringOf(game, 'projects/busy')
  if (planned.who.includes(ref)) return stringOf(game, 'projects/chosen')
  if (planned.max !== null && planned.who.length >= planned.max) return stringOf(game, 'projects/full')
  return undefined
}

/** Why the plan can't be started, or undefined. */
function startRefusal(state: GameState, context: Context): string | undefined {
  const planned = plannedOf(state, context)
  if (!planned) return stringOf(context.game, 'projects/noPlan')
  const refused = planRefusal(state, planned.def.id, planned.on, context)
  if (refused) return refused.reason
  if (planned.who.length < planned.min) return stringOf(context.game, 'projects/tooFew', { n: planned.min - planned.who.length })
  // `highest` and `take` can leave out someone chosen while `max` was higher.
  if (planned.max !== null && planned.who.length > planned.max) return stringOf(context.game, 'projects/full')
  return undefined
}

const plan = (id: string, on?: string): CommandRef => CALLS.commands.plan({ id, ...(on === undefined ? {} : { on: on as EntityRef }) })
const pick = (who: string): CommandRef => CALLS.commands.pick({ id: who as EntityRef })
const drop = (who: string): CommandRef => CALLS.commands.drop({ id: who as EntityRef })
const start = (): CommandRef => CALLS.commands.start()
const cancel = (key?: string): CommandRef => CALLS.commands.cancel(key === undefined ? {} : { id: key })

/** A project's name with its target's, for a notice. */
function titleOf(state: GameState, game: Game, def: ProjectDef, on: string | undefined): string {
  return on === undefined || !hasEntity(state, game, on) ? def.name : stringOf(game, 'projects/titleOn', { title: def.name, on: entityName(state, game, on) })
}

/** The plan begun: its people busy, its chance fixed, and its `starts` run. */
function begun(state: GameState, planned: Planned, context: Context): GameState {
  const { game } = context
  const { def, on, who } = planned
  // Worked out as the player saw them, before the cost was taken.
  const turns = turnsOf(planned.state, game, def)
  const chance = chanceOf(planned.state, game, def)
  const slice = context.get(state)
  const n = slice.started + 1
  const running = [...slice.running, { n, project: def.id, ...(on === undefined ? {} : { on }), who, turns, left: turns, chance }]
  const next = context.set({ ...slice, plan: null, running, started: n }, state)
  return def.starts?.length ? applied(next, def.starts, who, context) : next
}

/**
 * The count of how a project on a target has ended, one higher. Targets that have left the game are counted together,
 * under the project alone, so a game that keeps making new ones keeps a short list.
 */
function counted(state: GameState, game: Game, ended: ProjectsState['ended'], over: RunningProject, how: 'done' | 'failed'): ProjectsState['ended'] {
  const all = new Map<string, ProjectsState['ended'][number]>()
  for (const { project, on, done, failed } of [...ended, { project: over.project, on: over.on, done: 0, failed: 0, [how]: 1 }]) {
    const at = on !== undefined && hasEntity(state, game, on) ? on : undefined
    const key = `${project} ${at ?? ''}`
    const was = all.get(key) ?? { project, ...(at === undefined ? {} : { on: at }), done: 0, failed: 0 }
    all.set(key, { ...was, done: was.done + done, failed: was.failed + failed })
  }
  return [...all.values()]
}

/** A project over: its outcome's effects while its people are still on it, then they're free and the player is told. */
function finished(state: GameState, one: RunningProject, how: 'done' | 'failed' | 'gone', context: Context): GameState {
  const { game } = context
  const declared = projectOf(game, one.project)
  let next = state
  if (declared && how !== 'gone') {
    const who = one.who.filter((ref) => hasEntity(state, game, ref))
    next = applied(state, bound(state, game, declared, one.on)[how] ?? [], who, context)
  }
  const slice = context.get(next)
  const ended = how === 'gone' ? slice.ended : counted(next, game, slice.ended, one, how)
  next = context.set({ ...slice, running: slice.running.filter((other) => other.n !== one.n), ended }, next)
  const title = declared ? stringOf(game, `projects/${how}`, { title: titleOf(state, game, declared, one.on) }) : ''
  return title.trim() ? notify(next, { id: `project.${one.n}`, title, tag: `project-${how}` }) : next
}

/** A turn gone from every project under way, and those whose last it was, or whose people have all left, ended in order. */
function turned(state: GameState, context: TurnContext<ProjectsState>): GameState {
  const { game, slice } = context
  if (!slice.running.length) return state
  let next = context.set({ ...slice, running: slice.running.map((one) => ({ ...one, left: one.left - 1 })) }, state)
  for (const { n } of slice.running) {
    // Read again each time: what one project does can change the next.
    const one = context.get(next).running.find((other) => other.n === n)
    if (!one) continue
    if (one.on !== undefined && !hasEntity(next, game, one.on)) next = finished(next, one, 'gone', context)
    else if (one.who.length && !one.who.some((ref) => hasEntity(next, game, ref))) next = finished(next, one, 'failed', context)
    else if (one.left <= 0)
      next = finished(next, one, one.chance === null || drawChance(one.chance, 100, 'projects', state.seed, n) ? 'done' : 'failed', context)
  }
  return next
}

/** How many of some projects there are, by project and target. */
const countOf = <T extends { project: string; on?: string }>(
  all: readonly T[],
  { project, on }: { project?: string; on?: string },
  of: (one: T) => number,
): number => all.reduce((sum, one) => ((project === undefined || one.project === project) && (on === undefined || one.on === on) ? sum + of(one) : sum), 0)

function entityView(state: GameState, game: Game, ref: string): ProjectEntity {
  const image = entityImage(state, game, ref)
  return { ref, name: entityName(state, game, ref), ...(image ? { image: artSrc(image) } : {}) }
}

const pictureOf = (def: ProjectDef): string | null => (def.image === undefined ? null : artSrc(def.image))

function projectsView(state: GameState, context: Context): ProjectsView {
  const { game, slice } = context
  const button = (id: string, label: string, command: CommandRef) => renderAction(state, game, { id, label, command })
  const offers = projectsOf(game).flatMap((def): ProjectOffer[] => {
    const shown = (on?: string) => !refusalOn(state, def, on, context)?.hide
    const targets = def.on === undefined ? [] : selectedEntities(state, game, def.on).filter(shown)
    if (def.on === undefined ? !shown() : !targets.length) return []
    return [
      {
        id: def.id,
        name: def.name,
        description: def.description ?? '',
        image: pictureOf(def),
        price: priceView(game, def.cost?.stats ?? {}),
        plan: def.on === undefined ? button(`plan.${def.id}`, stringOf(game, 'projects/plan'), plan(def.id)) : null,
        targets: targets.map((ref) => {
          const target = entityView(state, game, ref)
          return { ...target, plan: button(`plan.${def.id}`, target.name, plan(def.id, ref)) }
        }),
      },
    ]
  })
  const planned = plannedOf(state, context)
  const all: ProjectsPanel = {
    offers,
    plan: planned
      ? {
          id: planned.def.id,
          name: planned.def.name,
          description: planned.def.description ?? '',
          image: pictureOf(planned.def),
          on: planned.on === undefined ? null : entityView(state, game, planned.on),
          people: planned.could.map((ref) => {
            const person = entityView(state, game, ref)
            const picked = planned.who.includes(ref)
            return { ...person, picked, choice: button(`${picked ? 'drop' : 'pick'}.${ref}`, person.name, picked ? drop(ref) : pick(ref)) }
          }),
          min: planned.min,
          max: planned.max,
          turns: turnsOf(planned.state, game, planned.def),
          chance: chanceOf(planned.state, game, planned.def),
          start: button('start', stringOf(game, 'projects/start'), start()),
          cancel: button('cancel', stringOf(game, 'projects/cancel'), cancel()),
        }
      : null,
    running: slice.running.flatMap((one): ProjectUnderWay[] => {
      const def = projectOf(game, one.project)
      if (!def) return []
      const key = String(one.n)
      return [
        {
          key,
          id: def.id,
          name: def.name,
          on: one.on === undefined || !hasEntity(state, game, one.on) ? null : entityView(state, game, one.on),
          who: one.who.filter((ref) => hasEntity(state, game, ref)).map((ref) => entityView(state, game, ref)),
          turns: one.turns,
          left: one.left,
          chance: one.chance,
          cancel: button(`cancel.${key}`, stringOf(game, 'projects/callOff'), cancel(key)),
        },
      ]
    }),
  }
  const open = panelOf(state, game)?.panel === PANEL
  return { ...all, panel: open ? { ...all, offers: all.plan ? [] : offers } : null }
}

/** What a project names, for the checker, with any entity of its target's kind in. */
function projectReferences(declared: ProjectDef): Reference[] {
  const { on, name, description, who, ...fields } = declared
  const all = on === undefined ? { ...fields, each: who } : (bindAnySelected({ ...fields, each: who }, on) as typeof fields & { each?: ProjectPeople })
  const { each: people, ...def } = all
  return [
    { words: name, field: 'name' },
    { words: description, field: 'description' },
    ...(on === undefined ? [] : [{ within: 'on', refs: selectionReferences(on) }]),
    ...(people
      ? [
          {
            within: 'who',
            refs: [...selectionReferences(people), ...[people.min, people.max].flatMap((amount) => (amount === undefined ? [] : [{ amount }]))],
          },
        ]
      : []),
    { when: def.when },
    ...(def.blocked ?? []).map((entry): Reference => ({ within: 'blocked', refs: [{ when: entry.when }, { reason: entry.reason }] })),
    ...Object.keys(def.cost?.stats ?? {}).map((stat): Reference => ({ within: 'cost', refs: [{ stat, writes: true }] })),
    { within: 'turns', refs: [{ amount: def.turns }] },
    ...(def.chance === undefined ? [] : [{ within: 'chance', refs: [{ amount: def.chance }] }]),
    ...(['starts', 'done', 'failed'] as const).map((part): Reference => ({ within: part, refs: [{ effects: def[part] }] })),
    ...(def.image === undefined ? [] : [{ picture: def.image }]),
  ]
}

/** The plugin. Add it to the game's `plugins`, and put projects in the content's `data.projects.projects`. */
function projectsPlugin(): DefinedPlugin<ProjectsState, ProjectsView> {
  return definePlugin<ProjectsState, ProjectsView, typeof CALLS>({
    id: ID,
    version: 1,
    shapes: SHAPES,
    calls: CALLS,
    data: DATA,
    start: () => ({ plan: null, running: [], started: 0, ended: [] }),
    strings: {
      // The buttons.
      plan: 'Plan it',
      start: 'Start',
      cancel: 'Never mind',
      callOff: 'Call it off',
      // Why one is refused.
      unknown: 'There’s no such project.',
      notHere: 'That can’t be done now.',
      underWay: 'It’s already under way.',
      noPlan: 'Nothing is being planned.',
      notRunning: 'That’s over already.',
      notThem: 'They can’t go on this.',
      busy: 'Busy on something else.',
      chosen: 'They’re going already.',
      notChosen: 'They aren’t going.',
      full: 'There’s no room for anyone else.',
      tooFew: 'Not enough people. Choose {n} more.',
      // The notices as one ends. Reworded to '', no notice.
      titleOn: '{title}, {on}',
      done: 'Done: {title}',
      failed: 'It didn’t come off: {title}',
      gone: 'Called off: {title}',
    },
    conditions: {
      /** `{ 'projects/onThis': { entity } }`: on the project whose own fields ask. */
      onThis: (_state, { entity }, { slice }) => slice.asked?.includes(entity) ?? false,
      /** `{ 'projects/busy': { entity } }`: on any project under way. */
      busy: (_state, { entity }, { slice }) => isBusy(slice, entity),
      /** `{ 'projects/running': { project, on } }`: under way, once or in a range. */
      running: (state, args, { slice, game }) =>
        inRange(
          state,
          game,
          countOf(slice.running, args, () => 1),
          args,
        ),
      /** `{ 'projects/done': { project, on, gte: 2 } }`: has come off, once or in a range. */
      done: (state, args, { slice, game }) =>
        inRange(
          state,
          game,
          countOf(slice.ended, args, (one) => one.done),
          args,
        ),
      /** `{ 'projects/failed': { project, on } }`: has failed, once or in a range. */
      failed: (state, args, { slice, game }) =>
        inRange(
          state,
          game,
          countOf(slice.ended, args, (one) => one.failed),
          args,
        ),
    },
    commands: {
      /** `{ 'projects/plan': { id, on } }`: plan it. A plan already open is dropped. */
      plan: {
        whyNot: (state, { id, on }, context) => planRefusal(state, id, on, context)?.reason,
        run: (state, { id, on }, context) => context.set({ ...context.slice, plan: { project: id, ...(on === undefined ? {} : { on }), who: [] } }, state),
      },
      /** `{ 'projects/pick': { id } }`: choose someone for it. */
      pick: {
        whyNot: (state, { id }, context) => pickRefusal(id, plannedOf(state, context), context),
        run: (state, { id }, context) => {
          const planned = plannedOf(state, context)!
          return context.set({ ...context.slice, plan: { ...context.slice.plan!, who: [...planned.who, id] } }, state)
        },
      },
      /** `{ 'projects/drop': { id } }`: leave someone out of it. */
      drop: {
        whyNot: (_state, { id }, { slice, game }) =>
          !slice.plan ? stringOf(game, 'projects/noPlan') : slice.plan.who.includes(id) ? undefined : stringOf(game, 'projects/notChosen'),
        run: (state, { id }, { slice, set }) => set({ ...slice, plan: { ...slice.plan!, who: slice.plan!.who.filter((ref) => ref !== id) } }, state),
      },
      /** `{ 'projects/start': true }`: pay for it and begin. */
      start: {
        whyNot: (state, _args, context) => startRefusal(state, context),
        cost: (state, _args, context) => plannedOf(state, context)?.def.cost,
        effectsOf: (state, _args, context) => buildEffects(context.game, plannedOf(state, context)?.def.starts ?? []),
        run: (state, _args, context) => begun(state, plannedOf(context.before, context)!, context),
      },
      /** `{ 'projects/cancel': { id } }`: call one off, or with no `id` drop the plan. */
      cancel: {
        whyNot: (_state, { id }, { slice, game }) => {
          if (id === undefined) return slice.plan ? undefined : stringOf(game, 'projects/noPlan')
          return slice.running.some((one) => String(one.n) === id) ? undefined : stringOf(game, 'projects/notRunning')
        },
        run: (state, { id }, { slice, set }) =>
          set(id === undefined ? { ...slice, plan: null } : { ...slice, running: slice.running.filter((one) => String(one.n) !== id) }, state),
      },
    },
    onTurn: turned,
    view: projectsView,
    references: { content: (game) => DATA.projects.content(game, projectReferences) },
    check: (game) => {
      const problems: PluginProblem[] = []
      for (const def of projectsOf(game)) {
        const problem = (what: string) => problems.push(DATA.projects.problem(def.id, what))
        if (typeof def.turns === 'number' && !(Number.isInteger(def.turns) && def.turns >= 1)) problem('turns must be a whole number, 1 or more')
        if (typeof def.chance === 'number' && !(def.chance >= 0 && def.chance <= 100)) problem('chance must be from 0 to 100')
        const { min = 1, max } = def.who ?? {}
        if (typeof min === 'number' && typeof max === 'number' && max < min) problem(`who takes at most ${max} and at least ${min}`)
        // Nobody is on it yet when these are asked, so it would never hold.
        for (const field of ['on', 'who', 'when', 'blocked'] as const) {
          if (JSON.stringify(def[field] ?? null).includes(CALLS.conditions.onThis.call))
            problem(`its ${field} can't ask who is on it: nobody is until it starts`)
        }
        const as = typeof def.on === 'object' ? def.on.as : undefined
        for (const field of ['name', 'description'] as const) {
          if (as !== undefined && def[field]?.includes(`$${as}`)) problem(`its ${field} can't use $${as}: it's shown before a target is chosen`)
        }
      }
      return problems
    },
  })
}

type Which = Range & { project?: string; on?: string }
const which = (project?: string, on?: string, range?: Range) => ({
  ...(project === undefined ? {} : { project }),
  ...(on === undefined ? {} : { on: on as EntityRef }),
  ...range,
})
const asked$ = ({ project, on, ...range }: Which = {}) => which(project, on, range)

/** The effect that opens the `projects` panel. */
const openProjects = (): Effect => ({ panel: PANEL })
/** A condition: on the project whose own fields ask. */
const onThis = (entity: string): Condition => CALLS.conditions.onThis({ entity: entity as EntityRef })
/** A condition: on any project under way. */
const busy = (entity: string): Condition => CALLS.conditions.busy({ entity: entity as EntityRef })
/** A condition: under way. */
const running = (asks?: Which): Condition => CALLS.conditions.running(asked$(asks))
/** A condition: has come off. */
const done = (asks?: Which): Condition => CALLS.conditions.done(asked$(asks))
/** A condition: has failed. */
const failed = (asks?: Which): Condition => CALLS.conditions.failed(asked$(asks))

/**
 * Returns the projects plugin, for the game's `plugins`. Its helpers write its calls, such as
 * `projects.busy('staff:ana')` and `projects.plan('repaint')`.
 *
 * Content declares the projects in `data.projects.projects`.
 */
export const projects = Object.assign(projectsPlugin, {
  /** Returns the effect that opens the `projects` panel. */
  open: openProjects,
  /** Returns the `projects/plan` command, which plans a project, on an entity if it has a target. */
  plan,
  /** Returns the `projects/pick` command, which chooses someone for the plan. */
  pick,
  /** Returns the `projects/drop` command, which leaves someone out of the plan. */
  drop,
  /** Returns the `projects/start` command, which pays for the plan and begins it. */
  start,
  /** Returns the `projects/cancel` command, which drops the plan, or calls off the project under way with this key. */
  cancel,
  /** Returns the `projects/onThis` condition, which holds for the people on the project whose own fields ask it. */
  onThis,
  /** Returns the `projects/busy` condition, which holds for anyone on a project under way. */
  busy,
  /** Returns the `projects/running` condition, which holds while a project is under way, or so many are. */
  running,
  /** Returns the `projects/done` condition, which holds once a project has come off, or has so many times. */
  done,
  /** Returns the `projects/failed` condition, which holds once a project has failed, or has so many times. */
  failed,
})
