/**
 * @ifloom/plugin-projects/react: the projects plugin's React UI, for a game
 * drawn with `@ifloom/react`. List `projectsUi` in the game's `plugins` to have
 * a Projects section in the side column and the `projects` panel; or place
 * `ProjectBoard` yourself, or draw your own from `useProjects`.
 */
import type { ProjectOffer, ProjectPlan, ProjectsView, ProjectUnderWay } from '../index.ts'
import { useId, type ComponentProps } from 'react'
import { ChoiceButton, Picture, Section, usePart } from '@ifloom/react'
import { buttonVariants, overridable, pluginKit, useKitPart, usePlugin, type Override, type PluginUi } from '@ifloom/react/kit'

/** The projects plugin's words in English, keyed by name. A game rewords any of them with `ui.<key>` in its strings. */
export const PROJECTS_WORDS = {
  /** The title of the projects' section and their panel. */
  projects: 'Projects',
  /** The line the board shows with nothing on offer and nothing under way. */
  projectsEmpty: 'Nothing to take on just now.',
  /** The chance that a project comes off, `{n}` from 0 to 100. */
  projectChance: '{n}% chance',
  /** The time a project takes when it's one turn. */
  projectTurn: 'Takes 1 turn',
  /** The time a project takes, `{n}` turns. */
  projectTurns: 'Takes {n} turns',
  /** The time a project has to go when this turn is its last. */
  projectLastTurn: 'Done this turn',
  /** The time a project has to go, `{n}` turns. */
  projectLeft: '{n} turns to go',
  /** The question over the people who could go. */
  projectWho: 'Who’s going?',
  /** The line in place of the people when nobody in the game can go. */
  projectNobody: 'There’s nobody to send.',
} as const

/** The projects plugin's UI, declared once: its id and its words, for `usePlugin` and `projectsUi`. */
const PROJECTS = pluginKit('projects', PROJECTS_WORDS)

declare module '@ifloom/react' {
  interface OverridableComponents {
    ProjectBoard: Override<ComponentProps<typeof ProjectBoard>>
  }
  interface PartNames {
    'projects': true
    'projects-title': true
    'projects-empty': true
    'project': true
    'project-title': true
    'project-text': true
    'project-details': true
    'project-image': true
    'project-chance': true
    'project-left': true
    'project-meter': true
    'project-people': true
    'project-person': true
    'project-targets': true
    'project-actions': true
  }
}

/**
 * Returns the projects plugin's view from the running game, or null in a game without the plugin. It re-renders when
 * the view changes.
 */
export function useProjects(): ProjectsView | null {
  return usePlugin(PROJECTS).view ?? null
}

/** The parts every project's card has, whichever way it stands. */
function useCard() {
  return {
    card: useKitPart('card', 'project'),
    title: useKitPart('title', 'project-title'),
    text: useKitPart('note', 'project-text'),
    details: useKitPart('note', 'project-details'),
    image: useKitPart('thumb', 'project-image'),
    actions: useKitPart('commands', 'project-actions'),
  }
}

/** A project's name with its target's, its picture and its description. */
function Heading({ project, on }: { project: { name: string; description?: string; image?: string | null }; on?: string }) {
  const { title, text, image } = useCard()
  return (
    <div className="flex items-start gap-3">
      {project.image ? <Picture {...image} src={project.image} alt="" /> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p {...title}>{on ? `${project.name}: ${on}` : project.name}</p>
        {project.description ? <p {...text}>{project.description}</p> : null}
      </div>
    </div>
  )
}

/** A project on offer, with a button to plan it, or one for each entity it can be done on. */
function Offer({ offer }: { offer: ProjectOffer }) {
  const { card, details, actions } = useCard()
  const targets = usePart('project-targets', 'flex flex-wrap gap-2')
  return (
    <li {...card} data-project={offer.id}>
      <Heading project={offer} />
      {offer.price ? <p {...details}>{offer.price.text}</p> : null}
      {offer.plan ? (
        <div {...actions}>
          <ChoiceButton choice={offer.plan} />
        </div>
      ) : (
        <div {...targets}>
          {offer.targets.map((target) => (
            <Pick key={target.ref} choice={target.plan} part="project-actions" />
          ))}
        </div>
      )}
    </li>
  )
}

/** A small button for one entity, with the reason beside its name while it's refused. */
function Pick({ choice, part, picked }: { choice: ProjectPlan['start']; part: 'project-person' | 'project-actions'; picked?: boolean }) {
  const { send } = usePlugin(PROJECTS)
  const button = usePart(part, buttonVariants({ size: 'sm', variant: picked ? 'default' : 'outline' }))
  return (
    <button type="button" {...button} aria-pressed={picked} disabled={Boolean(choice.disabled)} onClick={() => send(choice.command)}>
      {choice.disabled ? `${choice.label} · ${choice.disabled}` : choice.label}
    </button>
  )
}

/** The project being planned: who could go, the chance as it stands, and Start. */
function Plan({ plan }: { plan: ProjectPlan }) {
  const { words } = usePlugin(PROJECTS)
  const { card, details, actions } = useCard()
  const who = useId()
  const chance = usePart('project-chance', 'text-sm font-medium')
  const people = usePart('project-people', 'flex flex-wrap gap-2')
  return (
    <div {...card} data-project={plan.id} data-planning="">
      <Heading project={plan} on={plan.on?.name} />
      <p {...details}>{plan.turns === 1 ? words('projectTurn') : words('projectTurns', { n: plan.turns })}</p>
      {plan.people.length ? (
        <>
          <p {...details} id={who}>
            {words('projectWho')}
          </p>
          <div {...people} role="group" aria-labelledby={who}>
            {plan.people.map((person) => (
              <Pick key={person.ref} choice={person.choice} part="project-person" picked={person.picked} />
            ))}
          </div>
        </>
      ) : plan.min ? (
        <p {...details}>{words('projectNobody')}</p>
      ) : null}
      {plan.chance === null ? null : (
        <p {...chance} aria-live="polite">
          {words('projectChance', { n: plan.chance })}
        </p>
      )}
      <div {...actions}>
        <ChoiceButton choice={plan.start} />
        <ChoiceButton choice={plan.cancel} />
      </div>
    </div>
  )
}

/** A project under way: who's on it, how far along it is, and a button to call it off. */
function UnderWay({ project }: { project: ProjectUnderWay }) {
  const { words, send } = usePlugin(PROJECTS)
  const { card, details } = useCard()
  const left = useKitPart('note', 'project-left')
  const meter = useKitPart('meter', 'project-meter')
  const cancel = usePart('project-actions', `${buttonVariants({ size: 'sm', variant: 'ghost' })} self-start`)
  const facts = [...project.who.map((one) => one.name), ...(project.chance === null ? [] : [words('projectChance', { n: project.chance })])]
  return (
    <li {...card} data-project={project.id} data-running="">
      <Heading project={project} on={project.on?.name} />
      {facts.length ? <p {...details}>{facts.join(' · ')}</p> : null}
      <div {...meter} aria-hidden="true">
        <span style={{ width: `${Math.round((100 * (project.turns - project.left)) / project.turns)}%` }} />
      </div>
      <p {...left}>{project.left <= 1 ? words('projectLastTurn') : words('projectLeft', { n: project.left })}</p>
      <button type="button" {...cancel} disabled={Boolean(project.cancel.disabled)} onClick={() => send(project.cancel.command)}>
        {project.cancel.label}
      </button>
    </li>
  )
}

function ProjectBoardImpl({ className, title, offers: listed = true }: { className?: string; title?: string | false; offers?: boolean }) {
  const { words } = usePlugin(PROJECTS)
  const view = useProjects()
  const board = usePart('projects', 'flex flex-col gap-3', className)
  const heading = useKitPart('heading', 'projects-title')
  const empty = useKitPart('note', 'projects-empty')
  if (!view) return null
  const { plan, running } = view
  const offers = listed ? view.offers : []
  if (!listed && !plan && !running.length) return null
  return (
    <section {...board} data-projects>
      {title === false ? null : <h3 {...heading}>{title ?? words('projects')}</h3>}
      {running.length ? (
        <ul className="flex flex-col gap-3">
          {running.map((project) => (
            <UnderWay key={project.key} project={project} />
          ))}
        </ul>
      ) : null}
      {plan ? <Plan plan={plan} /> : null}
      {!plan && offers.length ? (
        <ul className="flex flex-col gap-3">
          {offers.map((offer) => (
            <Offer key={offer.id} offer={offer} />
          ))}
        </ul>
      ) : null}
      {!plan && !offers.length && !running.length ? <p {...empty}>{words('projectsEmpty')}</p> : null}
    </section>
  )
}

/**
 * Renders the projects under way, then the one being planned, or the ones on offer while nothing is.
 *
 * `title={false}` leaves the heading off, and `offers={false}` the list of what's on offer, for a game that starts each
 * from somewhere else, such as a button on each street.
 *
 * A plan shows who could go, each a button to press, and the chance as people are chosen. A refused button shows the
 * engine's reason. It renders nothing in a game without the plugin.
 */
export const ProjectBoard = overridable('ProjectBoard', ProjectBoardImpl)

/** Renders the default layout's Projects section, a button that opens the `ProjectBoard` in a dialog. It's hidden in a game without the plugin. */
export function ProjectsSection() {
  const { words, view } = usePlugin(PROJECTS)
  if (!view) return null
  return (
    <Section id="projects" title={words('projects')} dialog>
      <ProjectBoard title={false} />
    </Section>
  )
}

/**
 * The projects plugin's React UI, for `plugins` on `mountGame` or `GameProvider`. It adds the `ProjectsSection` to the
 * sidebar, renders the `projects` panel as a `ProjectBoard`, and adds the plugin's words.
 */
export const projectsUi: PluginUi = {
  ...PROJECTS,
  layout: { sidebar: [ProjectsSection] },
  panels: { projects: { component: () => <ProjectBoard title={false} />, title: 'projects' } },
}
