import { Game, LinkBoard, Scene, Section, Story } from '@ifloom/react'

// A layout of your own, for mountGame's `layout`, with the board where you want it.
export function Layout() {
  return (
    <Game>
      <Story>
        <Scene />
        <Section id="cooks" title="Who cooks what" collapsible open>
          {/* A line for each link, thicker the more practice there is. */}
          <LinkBoard kinds={['staff', 'dish']} links={['cooks']} stat="practice" />
        </Section>
      </Story>
    </Game>
  )
}
