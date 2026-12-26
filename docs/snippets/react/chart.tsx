import { Game, Scene, Section, Sidebar, StatChart, StatList, Story } from '@ifloom/react'

// A layout of your own, for mountGame's `layout`, with the chart beside the stats.
export function Layout() {
  return (
    <Game>
      <Sidebar>
        <StatList />
        <Section id="till" title="The till" collapsible open>
          {/* Each stat needs a `history` in content. */}
          <StatChart stats={['coins']} marks={[{ turn: 6, label: 'The new menu' }]} />
        </Section>
      </Sidebar>
      <Story>
        <Scene />
      </Story>
    </Game>
  )
}
