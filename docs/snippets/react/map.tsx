import { Game, RegionMap, Scene, Section, Story } from '@ifloom/react'

// A layout of your own, for mountGame's `layout`, with the map where you want it.
export function Layout() {
  return (
    <Game>
      <Story>
        <Scene />
        <Section id="streets" title="The neighbourhood" collapsible open>
          {/* Every street with a `ui.region`, deeper the more regulars it has. */}
          <RegionMap kind="street" by={{ stat: 'regulars' }} aspect="3/2" />
        </Section>
      </Story>
    </Game>
  )
}
