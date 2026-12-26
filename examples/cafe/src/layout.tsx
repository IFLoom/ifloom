import {
  Clock,
  EntityTable,
  Game,
  GameMenu,
  InputFields,
  Notices,
  Overlay,
  PanelHost,
  RegionMap,
  RoomActions,
  Scene,
  Section,
  Sidebar,
  StatList,
  Story,
  Title,
  useWords,
} from '@ifloom/react'

/**
 * The café's layout: the books in the story, where the eye goes. The staff
 * and the menu (`EntityTable`) and the streets nearby (`RegionMap`) sit over
 * the week's buttons; the side column keeps the title, the week, the menu and the takings.
 */
export function Layout() {
  const words = useWords()
  return (
    <Game>
      <Sidebar>
        <Title />
        <Clock />
        <GameMenu />
        <Section id="stats" title={words('stats')} collapsible open>
          <StatList />
        </Section>
      </Sidebar>
      <Story>
        <Scene />
        <EntityTable kinds={['staff', 'dish']} />
        <Section id="streets" title="The neighbourhood" collapsible open>
          <RegionMap kind="street" by={{ stat: 'regulars' }} aspect="3/2" />
        </Section>
        <RoomActions />
        <InputFields />
      </Story>
      <PanelHost />
      <Overlay>
        <Notices />
      </Overlay>
    </Game>
  )
}
