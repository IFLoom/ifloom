import {
  Clock,
  EntityTable,
  Game,
  GameMenu,
  InputFields,
  JournalList,
  LinkBoard,
  Notices,
  Overlay,
  PanelHost,
  RegionMap,
  RoomActions,
  Scene,
  Section,
  Sidebar,
  StatChart,
  StatList,
  Story,
  Title,
  useGame,
  useWords,
} from '@ifloom/react'

/**
 * The café's layout: the books in the story, where the eye goes. The staff
 * and the menu (`EntityTable`) and the streets nearby (`RegionMap`) sit over
 * the week's buttons; the side column keeps the title, the week, the menu and the takings.
 */
export function Layout() {
  const { view } = useGame()
  const words = useWords()
  // The news, as notes along the bottom of the till's chart.
  const marks = view.journal.entries.map((entry) => ({ turn: entry.turn, label: entry.title ?? entry.text }))
  return (
    <Game>
      <Sidebar>
        <Title />
        <Clock />
        <GameMenu />
        <Section id="stats" title={words('stats')} collapsible open>
          <StatList />
        </Section>
        <Section id="till" title="The till" collapsible open>
          <StatChart stats={['coins']} marks={marks} />
        </Section>
        <Section id="book" title="The book" collapsible open={false}>
          <JournalList />
        </Section>
      </Sidebar>
      <Story>
        <Scene />
        <EntityTable kinds={['staff', 'dish']} />
        <Section id="cooks" title="Who cooks what" collapsible>
          <LinkBoard kinds={['staff', 'dish']} links={['cooks']} stat="practice" />
        </Section>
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
