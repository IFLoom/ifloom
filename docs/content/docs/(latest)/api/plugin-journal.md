---
title: "@ifloom/plugin-journal"
description: "Every export of @ifloom/plugin-journal and its /react subpath: its signature and its fields."
---
Generated from the source of `@ifloom/plugin-journal` and `@ifloom/plugin-journal/react` and its TSDoc by `npm run api-docs`. Each export links to the page that explains it, where one does.

## @ifloom/plugin-journal

- Functions: [`journal`](#journal), [`journalEntriesOf`](#journalentriesof), [`journalTagsOf`](#journaltagsof)
- Types: [`JournalEntry`](#journalentry), [`JournalEntryDef`](#journalentrydef), [`JournalState`](#journalstate), [`JournalTagDef`](#journaltagdef), [`JournalView`](#journalview), [`WrittenEntry`](#writtenentry)

### journal

Function. Explained in [Journal](/docs/reference/plugins/journal#journal).

Returns the journal plugin, for the game's `plugins`. Its helpers write its calls, such as
`journal.write('delivery', { area: 'street:mill' })`.

Content declares the entries in `data.journal.entries` and their tags in `data.journal.tags`.

```ts shape
import { journal } from '@ifloom/plugin-journal'
function journal(): DefinedPlugin<JournalState, JournalView>
```

Uses: [`DefinedPlugin`](/docs/api/engine-plugin#definedplugin), [`JournalState`](#journalstate), [`JournalView`](#journalview).

| Helper | Signature | Description |
|---|---|---|
| `journal.write` | `(entry: string, args?:` [`WordArgs`](/docs/api/engine#wordargs)`):` [`EffectRef`](/docs/api/engine#effectref) | Returns the `journal/write` effect, which writes an entry down with its arguments. |
| `journal.wrote` | `(asked: { entry?: string; within?:` [`Amount`](/docs/api/engine#amount)`; gte?:` [`Amount`](/docs/api/engine#amount)`; gt?:` [`Amount`](/docs/api/engine#amount)`; lte?:` [`Amount`](/docs/api/engine#amount)`; lt?:` [`Amount`](/docs/api/engine#amount)`; tag?: string; with?: Readonly<Record<string,` [`Amount`](/docs/api/engine#amount)`>>; }):` [`Condition`](/docs/api/engine#condition) | Returns the `journal/wrote` condition, which holds when an entry, or one with a tag, was written, or so many were. |
| `journal.written` | `(asked:` [`Asked`](/docs/api/engine-plugin#asked)`):` [`ValueRef`](/docs/api/engine#valueref) | Returns the `journal/wrote` value, an amount that counts the entries written. |

### journalEntriesOf

Function. Explained in [Journal](/docs/reference/plugins/journal#journalentriesof).

Returns the game's journal entries, `data.journal.entries` from its content and packs, in declared order.

```ts shape
import { journalEntriesOf } from '@ifloom/plugin-journal'
function journalEntriesOf(game: Game): JournalEntryDef[]
```

Uses: [`Game`](/docs/api/engine#game), [`JournalEntryDef`](#journalentrydef).

### JournalEntry

Type. Explained in [Journal](/docs/reference/plugins/journal#journalentry).

An entry as the player sees it, in `view.plugins.journal.entries`.

```ts shape
import type { JournalEntry } from '@ifloom/plugin-journal'
type JournalEntry = {
  key: string
  id: string
  title: string | null
  text: string
  image: string | null
  tag: string | null
  weight: number
  turn: number
  when: string
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `key` | `string` |  |  | The entry's key, unique in the list, for a UI that needs one. |
| `id` | `string` |  |  | The entry's id in content. |
| `title` | `string \| null` |  |  | The entry's heading, filled in, or null when it has none. |
| `text` | `string` |  |  | The entry's words, with its arguments and tokens filled in. |
| `image` | `string \| null` |  |  | The entry's picture's path, through `artSrc`. It's null when there is none. |
| `tag` | `string \| null` |  |  | The id of the entry's tag, or null when it has none. |
| `weight` | `number` |  |  | The entry's weight, 1 unless content gives another. |
| `turn` | `number` |  |  | The turn the entry was written in, counted as `view.turn` is. |
| `when` | `string` |  |  | The entry's date as the player reads it, the calendar's line for that day or the turn. |

### JournalEntryDef

Type. Explained in [Journal](/docs/reference/plugins/journal#journalentrydef).

An entry the game declares in `data.journal.entries`, written down in play by the `journal/write` effect as often as
it happens.

```ts shape
import type { JournalEntryDef } from '@ifloom/plugin-journal'
type JournalEntryDef = {
  id: string
  title?: string
  text: string
  args?: string[]
  tag?: string
  weight?: number
  image?: string
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `id` | `string` |  |  | The entry's id, unique among the game's journal entries. |
| `title` | `string` | yes |  | The entry's heading, such as a headline. It can use the entry's arguments, as `text` can. |
| `text` | `string` |  |  | The entry's words. `$area` in them stands for the argument `area`, and tokens are filled when the entry is shown. |
| `args` | `string[]` | yes |  | The names of the arguments the words use, without the `$`. |
| `tag` | `string` | yes |  | The id of the entry's tag, from `data.journal.tags`. |
| `weight` | `number` | yes |  | The entry's weight against the others of its turn, for a front page that leads with the heaviest. It's 1 if left out. |
| `image` | `string` | yes |  | The entry's picture, a path in the game's `art/` folder. |

### JournalState

Type. Explained in [Journal](/docs/reference/plugins/journal#journalstate).

The journal a save keeps for the player. It holds no words, which the plugin reads from content.

```ts shape
import type { JournalState } from '@ifloom/plugin-journal'
type JournalState = {
  written: WrittenEntry[]
  dropped: Record<string, number>
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `written` | [`WrittenEntry[]`](#writtenentry) |  |  | The entries written, oldest first. |
| `dropped` | `Record<string, number>` |  |  | The number of older entries the save no longer keeps, by entry id, so a count never goes down. |

### JournalTagDef

Type. Explained in [Journal](/docs/reference/plugins/journal#journaltagdef).

A tag the game declares in `data.journal.tags`, which sorts entries, such as the news from the diary.

```ts shape
import type { JournalTagDef } from '@ifloom/plugin-journal'
type JournalTagDef = {
  id: string
  name: string
  keep?: number
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `id` | `string` |  |  | The tag's id, unique among the journal's tags. |
| `name` | `string` |  |  | The tag's name, such as "News". |
| `keep` | `number` | yes |  | The number of the tag's entries the save keeps, the newest. It's 200 if left out. |

### journalTagsOf

Function. Explained in [Journal](/docs/reference/plugins/journal#journaltagsof).

Returns the game's journal tags, `data.journal.tags` from its content and packs, in declared order.

```ts shape
import { journalTagsOf } from '@ifloom/plugin-journal'
function journalTagsOf(game: Game): JournalTagDef[]
```

Uses: [`Game`](/docs/api/engine#game), [`JournalTagDef`](#journaltagdef).

### JournalView

Type. Explained in [Journal](/docs/reference/plugins/journal#journalview).

The journal as the player sees it, in `view.plugins.journal`.

```ts shape
import type { JournalView } from '@ifloom/plugin-journal'
type JournalView = {
  entries: JournalEntry[]
  tags: { id: string; name: string }[]
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `entries` | [`JournalEntry[]`](#journalentry) |  |  | The entries the save keeps, newest first. |
| `tags` | `{ id: string; name: string }[]` |  |  | The game's tags, in the order declared, for tabs or headings. |

### WrittenEntry

Type. Explained in [Journal](/docs/reference/plugins/journal#writtenentry).

An entry as a save keeps it, in the order written. Its words stay in content.

```ts shape
import type { WrittenEntry } from '@ifloom/plugin-journal'
type WrittenEntry = {
  n: number
  entry: string
  turn: number
  day?: number
  period?: string
  with?: Record<string, string | number>
  names?: Record<string, string>
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `n` | `number` |  |  | The entry's number, counting every entry ever written from 1. |
| `entry` | `string` |  |  | The entry's id in `data.journal.entries`. |
| `turn` | `number` |  |  | The turn the entry was written in, from 0. |
| `day` | `number` | yes |  | The calendar's day then, in a game with the calendar. |
| `period` | `string` | yes |  | The calendar's period then, in a game with the calendar. |
| `with` | `Record<string, string \| number>` | yes |  | The entry's arguments, each an entity, some text or the number it was then. |
| `names` | `Record<string, string>` | yes |  | The names of the entities made in play among the arguments, for when one is gone. |

## @ifloom/plugin-journal/react

- Components: [`JournalSection`](#journalsection)
- Functions: [`useJournal`](#usejournal)
- Constants: [`JOURNAL_WORDS`](#journal_words), [`JournalList`](#journallist), [`journalUi`](#journalui)
- Types: [`JournalListProps`](#journallistprops)

### JOURNAL_WORDS

Const. Explained in [Journal](/docs/reference/plugins/journal#journal_words).

The journal plugin's words in English, keyed by name. A game rewords any of them with `ui.<key>` in its strings.

```ts shape
import { JOURNAL_WORDS } from '@ifloom/plugin-journal/react'
const JOURNAL_WORDS: { readonly journal: 'Journal'; readonly journalEmpty: 'Nothing written yet.'; }
```

### JournalList

Const. Explained in [Journal](/docs/reference/plugins/journal#journallist).

Renders the entries from `view.plugins.journal`, newest first under the date each was written, or one tag's. A
preset styles its `journal`, `journal-when`, `journal-entry`, `journal-title` and related parts.

It renders nothing in a game without the plugin.

```ts shape
import { JournalList } from '@ifloom/plugin-journal/react'
const JournalList: ComponentType<JournalListProps>
```

Uses: [`JournalListProps`](#journallistprops).

### JournalListProps

Type.

The props of `JournalList`.

```ts shape
import type { JournalListProps } from '@ifloom/plugin-journal/react'
type JournalListProps = {
  tag?: string
  limit?: number
  className?: string
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `tag` | `string` | yes |  | The tag whose entries are listed. All of them if left out. |
| `limit` | `number` | yes |  | The most entries listed, the newest. All of them if left out. |
| `className` | `string` | yes |  | Classes added to the `journal` part. |

### JournalSection

Component. Explained in [Journal](/docs/reference/plugins/journal#journalsection).

Renders the default layout's Journal section, a button that opens the `JournalList` in a dialog. It's hidden in a game without the plugin.

```ts shape
import { JournalSection } from '@ifloom/plugin-journal/react'
function JournalSection(): JSX.Element | null
```

### journalUi

Const. Explained in [Journal](/docs/reference/plugins/journal#journalui).

The journal plugin's React UI, for `plugins` on `mountGame` or `GameProvider`. It adds the `JournalSection` to the
sidebar, renders the `journal` panel as a `JournalList`, and adds the plugin's words.

```ts shape
import { journalUi } from '@ifloom/plugin-journal/react'
const journalUi: PluginUi
```

Uses: [`PluginUi`](/docs/api/react-kit#pluginui).

### useJournal

Function. Explained in [Journal](/docs/reference/plugins/journal#usejournal).

Returns the journal plugin's view from the running game, or null in a game without the plugin. It re-renders when
the view changes.

```ts shape
import { useJournal } from '@ifloom/plugin-journal/react'
function useJournal(): JournalView | null
```

Uses: [`JournalView`](#journalview).
