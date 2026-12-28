import { useId } from 'react'
import { Changes } from './changes.tsx'
import { ChoiceList } from './choices.tsx'
import { useGame } from './context.tsx'
import { groupActions, type ActionGroup } from './groups.ts'
import { InputFields } from './inputs.tsx'
import { JournalSection } from './journal.tsx'
import { GameMenu } from './menu.tsx'
import { Notices } from './notices.tsx'
import { PanelHost } from './panels.tsx'
import { overridable, usePart } from './overrides.tsx'
import { Plugins } from './plugins.tsx'
import { Game, Overlay, Section, Sidebar, Story } from './regions.tsx'
import { Scene } from './scene.tsx'
import { Clock, StatList } from './sidebar.tsx'
import { useWords } from './words.ts'
import { cn, PROSE } from '../lib/utils.ts'

function TitleImpl({ className }: { className?: string }) {
  const { view } = useGame()
  return <h1 {...usePart('title', 'font-heading text-title font-semibold', className)}>{view.title}</h1>
}

/** Renders the game's title from `view.title`, the `title` part. */
export const Title = overridable('Title', TitleImpl)

function RoomActionsImpl({ className }: { className?: string }) {
  const { view } = useGame()
  const attrs = usePart('action-groups', cn(PROSE, 'flex flex-col gap-4'), className)
  const groups = groupActions(view.actions)
  if (groups.every((group) => group.id === undefined)) return <ChoiceList choices={view.actions} part="actions" className={className} />
  return (
    <div {...attrs}>
      {groups.map((group) =>
        group.id === undefined ? <ChoiceList key="" choices={group.actions} part="actions" /> : <Group key={group.id} id={group.id} actions={group.actions} />,
      )}
    </div>
  )
}

function Group({ id, actions }: ActionGroup & { id: string }) {
  const { runner } = useGame()
  const heading = useId()
  const title = usePart('action-group-title', 'font-heading text-sm font-semibold')
  return (
    <section {...usePart('action-group', 'flex flex-col gap-2')} data-group={id} aria-labelledby={heading}>
      <h3 {...title} id={heading}>
        {runner.game.strings?.[`ui.group.${id}`] ?? id}
      </h3>
      <ChoiceList choices={actions} part="actions" />
    </section>
  )
}

/**
 * Renders the room's actions from `view.actions`, the game's own and its plugins', such as a location's. Its list is
 * the `actions` part.
 *
 * Actions with a `ui.group` come after the rest, each group in an `action-group` part under its heading.
 */
export const RoomActions = overridable('RoomActions', RoomActionsImpl)

/**
 * Renders the React UI's own layout, which `GameShell` and `mountGame` render when you give them none. The `react` and
 * `next` templates start you with a copy of it in `src/layout.tsx`.
 *
 * Each section hides itself when the game has nothing for it, so the same layout suits a novel and a town. The plugin
 * UIs' components go at each `<Plugins at="…" />`, in the order of the game's `plugins` list.
 */
export function DefaultLayout() {
  const words = useWords()
  return (
    <Game>
      <Sidebar>
        <Title />
        <Clock />
        <GameMenu />
        <Section id="stats" title={words('stats')} collapsible open>
          <StatList />
          <Plugins at="stats" />
        </Section>
        <JournalSection />
        <Plugins at="sidebar" />
      </Sidebar>
      <Story>
        <Scene />
        <Changes />
        <InputFields />
        <Plugins at="room" />
        <RoomActions />
        <Plugins at="story" />
      </Story>
      <PanelHost />
      <Overlay>
        <Notices />
      </Overlay>
    </Game>
  )
}
