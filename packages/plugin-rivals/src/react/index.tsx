/**
 * @ifloom/plugin-rivals/react: the rivals plugin's React UI, for a game drawn
 * with `@ifloom/react`. List `rivalsUi` in the game's `plugins` to have a
 * section in the side column with what the rivals did last turn, and the
 * `rivals` panel; or place `RivalList` yourself, or draw your own from `useRivals`.
 */
import type { RivalsView } from '../index.ts'
import type { ComponentProps } from 'react'
import { Picture, Section, usePart } from '@ifloom/react'
import { overridable, pluginKit, useKitPart, usePlugin, type Override, type PluginUi } from '@ifloom/react/kit'

/** The rivals plugin's words in English, keyed by name. A game rewords any of them with `ui.<key>` in its strings. */
export const RIVALS_WORDS = {
  /** The title of the rivals' section and their panel. */
  rivals: 'Meanwhile',
  /** The line the list shows when the player heard of nothing. */
  rivalsEmpty: 'Nothing you’ve heard of.',
} as const

/** The rivals plugin's UI, declared once: its id and its words, for `usePlugin` and `rivalsUi`. */
const RIVALS = pluginKit('rivals', RIVALS_WORDS)

declare module '@ifloom/react' {
  interface OverridableComponents {
    RivalList: Override<ComponentProps<typeof RivalList>>
  }
  interface PartNames {
    'rivals': true
    'rivals-empty': true
    'rival-move': true
    'rival-image': true
    'rival-text': true
  }
}

/**
 * Returns the rivals plugin's view from the running game, or null in a game without the plugin. It re-renders when the
 * view changes.
 */
export function useRivals(): RivalsView | null {
  return usePlugin(RIVALS).view ?? null
}

function RivalListImpl({ className }: { className?: string }) {
  const { words } = usePlugin(RIVALS)
  const view = useRivals()
  const list = usePart('rivals', 'flex flex-col gap-2', className)
  const move = useKitPart('item', 'rival-move', 'flex-row items-start gap-3')
  const image = useKitPart('thumb', 'rival-image')
  const text = usePart('rival-text', 'text-sm')
  const empty = useKitPart('note', 'rivals-empty')
  if (!view) return null
  if (!view.last.length) return <p {...empty}>{words('rivalsEmpty')}</p>
  return (
    <ul {...list}>
      {view.last.map((one) => (
        <li key={one.key} {...move} data-move={one.move} data-rival={one.rival.ref}>
          {one.rival.image ? <Picture {...image} src={one.rival.image} alt="" /> : null}
          <p {...text}>{one.text}</p>
        </li>
      ))}
    </ul>
  )
}

/**
 * Renders what the rivals did as the last turn ended, from `view.plugins.rivals.last`, a line for each move the player
 * heard of. It renders nothing in a game without the plugin.
 */
export const RivalList = overridable('RivalList', RivalListImpl)

/** Renders the side column's section of what the rivals did. It's hidden in a game without the plugin. */
export function RivalsSection() {
  const { words, view } = usePlugin(RIVALS)
  if (!view) return null
  return (
    <Section id="rivals" title={words('rivals')} collapsible open>
      <RivalList />
    </Section>
  )
}

/**
 * The rivals plugin's React UI, for `plugins` on `mountGame` or `GameProvider`. It adds the `RivalsSection` to the
 * sidebar, renders the `rivals` panel as a `RivalList`, and adds the plugin's words.
 */
export const rivalsUi: PluginUi = {
  ...RIVALS,
  layout: { sidebar: [RivalsSection] },
  panels: { rivals: { component: () => <RivalList />, title: 'rivals' } },
}
