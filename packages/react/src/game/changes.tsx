/**
 * What the last command changed, drawn from `view.changes`: `+£30`, `+1 Charm`,
 * `+4 Ava`. The default layout places `<Changes />` after `<Scene />`.
 */
import type { ChangeView } from '@ifloom/engine'
import { useGame } from './context.tsx'
import { overridable, usePart } from './overrides.tsx'
import { cn, PROSE } from '../lib/utils.ts'
import { useWords } from './words.ts'

function ChangeImpl({ change }: { change: ChangeView }) {
  const item = usePart('change', cn('rounded-full border px-2.5 py-0.5 text-sm font-medium', change.by > 0 ? 'text-foreground' : 'text-destructive'))
  const text = usePart('change-text', '')
  const name = usePart('change-label', 'ml-1')
  return (
    <li {...item} data-stat={change.stat} data-of={change.of} data-dir={change.by > 0 ? 'up' : 'down'} title={`${change.label}: ${change.from} → ${change.to}`}>
      <span {...text}>{change.text}</span>
      {change.name ? <span {...name}>{change.name}</span> : null}
    </li>
  )
}

/**
 * Renders one stat change from `view.changes` as a `change` part, its signed text in the stat's format (`change-text`)
 * and then the change's `name` (`change-label`) when the view gives one.
 *
 * The name is an entity's name, or the stat's label when its format doesn't say what it is. The part carries
 * `data-stat`, `data-of` for an entity's stat and `data-dir="up"` or `"down"`.
 */
export const ChangeItem = overridable('ChangeItem', ChangeImpl)

function ChangesImpl({ className }: { className?: string }) {
  const { view } = useGame()
  const words = useWords()
  const list = usePart('changes', cn(PROSE, 'flex flex-wrap gap-2', !view.changes.length && 'sr-only'), className)
  // Always there, empty or not, so a screen reader hears each change as it lands.
  return (
    <ul {...list} aria-label={words('changes')} aria-live="polite" data-empty={view.changes.length ? undefined : ''}>
      {view.changes.map((change) => (
        <ChangeItem key={`${change.stat}:${change.of ?? ''}`} change={change} />
      ))}
    </ul>
  )
}

/**
 * Renders the stats the last command changed, `view.changes`, as a `changes` list of `ChangeItem`s.
 *
 * A screen reader reads it out politely, and it's visually hidden while none changed. The default layout places it
 * after `<Scene />`.
 */
export const Changes = overridable('Changes', ChangesImpl)
