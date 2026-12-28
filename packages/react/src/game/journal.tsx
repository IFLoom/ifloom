/**
 * The journal on screen: what the game has written down, newest first under
 * the date it was written. `JournalSection` is the side column's button for
 * it, and the `journal` panel shows the same list.
 */
import type { JournalEntry } from '@ifloom/engine'
import { useGame } from './context.tsx'
import { useKitPart } from './kit.ts'
import { overridable, usePart } from './overrides.tsx'
import { Picture } from './picture.tsx'
import { Section } from './regions.tsx'
import { useWords } from './words.ts'

/** The props of `JournalList`. */
export type JournalListProps = {
  /** The tag whose entries are listed. All of them if left out. */
  tag?: string
  /** The most entries listed, the newest. All of them if left out. */
  limit?: number
  /** Classes added to the `journal` part. */
  className?: string
}

/** Entries that follow each other with one date, under it. */
function byDate(entries: readonly JournalEntry[]): JournalEntry[][] {
  const days: JournalEntry[][] = []
  for (const entry of entries) {
    const day = days.at(-1)
    if (day && day[0]!.when === entry.when && day[0]!.turn === entry.turn) day.push(entry)
    else days.push([entry])
  }
  return days
}

function JournalListImpl({ tag, limit, className }: JournalListProps) {
  const { view } = useGame()
  const words = useWords()
  const list = usePart('journal', 'flex flex-col gap-4', className)
  const day = usePart('journal-day', 'flex flex-col gap-2')
  const when = useKitPart('note', 'journal-when')
  const row = useKitPart('item', 'journal-entry', 'flex-row items-start gap-3')
  const title = useKitPart('title', 'journal-title')
  const text = usePart('journal-text', 'text-sm')
  const image = useKitPart('thumb', 'journal-image')
  const empty = usePart('journal-empty', 'text-sm text-muted-foreground')
  const entries = view.journal.entries.filter((entry) => tag === undefined || entry.tag === tag).slice(0, limit)
  if (!entries.length) return <p {...empty}>{words('journalEmpty')}</p>
  return (
    <ol {...list}>
      {byDate(entries).map((group) => (
        <li key={group[0]!.key} {...day}>
          <p {...when}>{group[0]!.when}</p>
          <ul className="flex flex-col gap-2">
            {group.map((entry) => (
              <li key={entry.key} {...row} data-entry={entry.id} data-tag={entry.tag ?? undefined}>
                {entry.image ? <Picture {...image} src={entry.image} alt="" /> : null}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {entry.title ? <p {...title}>{entry.title}</p> : null}
                  <p {...text}>{entry.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

/**
 * Renders the entries in `view.journal`, newest first under the date each was written, or one tag's. A preset styles
 * its `journal`, `journal-when`, `journal-entry`, `journal-title` and related parts.
 */
export const JournalList = overridable('JournalList', JournalListImpl)

/**
 * Renders the default layout's Journal section, a button that opens the `JournalList` in a dialog. It renders nothing
 * in a game that declares no journal entries.
 */
export function JournalSection() {
  const { runner } = useGame()
  const words = useWords()
  if (!runner.game.journal?.length) return null
  return (
    <Section id="journal" title={words('journal')} dialog>
      <JournalList />
    </Section>
  )
}
