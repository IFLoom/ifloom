/**
 * @ifloom/plugin-journal/react: the journal plugin's React UI, for a game drawn
 * with `@ifloom/react`. List `journalUi` in the game's `plugins` to have a
 * Journal section in the side column and the `journal` panel; or place
 * `JournalList` yourself, with one tag's entries, or draw them from `useJournal`.
 */
import type { JournalEntry, JournalView } from '../index.ts'
import type { ComponentProps } from 'react'
import { Picture, Section, usePart } from '@ifloom/react'
import { overridable, pluginKit, useKitPart, usePlugin, type Override, type PluginUi } from '@ifloom/react/kit'

/** The journal plugin's words in English, keyed by name. A game rewords any of them with `ui.<key>` in its strings. */
export const JOURNAL_WORDS = {
  /** The title of the journal's section and its panel. */
  journal: 'Journal',
  /** The line the list shows while nothing is written. */
  journalEmpty: 'Nothing written yet.',
} as const

/** The journal plugin's UI, declared once: its id and its words, for `usePlugin` and `journalUi`. */
const JOURNAL = pluginKit('journal', JOURNAL_WORDS)

declare module '@ifloom/react' {
  interface OverridableComponents {
    JournalList: Override<ComponentProps<typeof JournalList>>
  }
  interface PartNames {
    'journal': true
    'journal-day': true
    'journal-when': true
    'journal-entry': true
    'journal-title': true
    'journal-text': true
    'journal-image': true
    'journal-empty': true
  }
}

/**
 * Returns the journal plugin's view from the running game, or null in a game without the plugin. It re-renders when
 * the view changes.
 */
export function useJournal(): JournalView | null {
  return usePlugin(JOURNAL).view ?? null
}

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
  const { words } = usePlugin(JOURNAL)
  const data = useJournal()
  const list = usePart('journal', 'flex flex-col gap-4', className)
  const day = usePart('journal-day', 'flex flex-col gap-2')
  const when = useKitPart('note', 'journal-when')
  const row = useKitPart('item', 'journal-entry', 'flex-row items-start gap-3')
  const title = useKitPart('title', 'journal-title')
  const text = usePart('journal-text', 'text-sm')
  const image = useKitPart('thumb', 'journal-image')
  const empty = usePart('journal-empty', 'text-sm text-muted-foreground')
  if (!data) return null
  const entries = data.entries.filter((entry) => tag === undefined || entry.tag === tag).slice(0, limit)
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
 * Renders the entries from `view.plugins.journal`, newest first under the date each was written, or one tag's. A
 * preset styles its `journal`, `journal-when`, `journal-entry`, `journal-title` and related parts.
 *
 * It renders nothing in a game without the plugin.
 */
export const JournalList = overridable('JournalList', JournalListImpl)

/** Renders the default layout's Journal section, a button that opens the `JournalList` in a dialog. It's hidden in a game without the plugin. */
export function JournalSection() {
  const { words, view } = usePlugin(JOURNAL)
  if (!view) return null
  return (
    <Section id="journal" title={words('journal')} dialog>
      <JournalList />
    </Section>
  )
}

/**
 * The journal plugin's React UI, for `plugins` on `mountGame` or `GameProvider`. It adds the `JournalSection` to the
 * sidebar, renders the `journal` panel as a `JournalList`, and adds the plugin's words.
 */
export const journalUi: PluginUi = {
  ...JOURNAL,
  layout: { sidebar: [JournalSection] },
  panels: { journal: { component: () => <JournalList />, title: 'journal' } },
}
