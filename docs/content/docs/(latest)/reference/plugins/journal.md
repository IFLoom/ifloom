---
title: "Journal"
description: "The journal plugin writes down what happened and when, for a diary, the news or a chart's notes, and answers conditions about it."
---
`@ifloom/plugin-journal` writes down what happened in a game and when. Content declares the entries, and an effect writes one with its arguments, such as who was hired and for how much. The same record can be a diary, a front page, a firm's history or the notes under a [chart](/docs/how-to/render/charts-and-boards). The plugin cooperates with the [calendar](/docs/reference/plugins/calendar), which dates each entry, and counts [turns](/docs/reference/state#turn) without it. [Add a plugin](/docs/how-to/add-a-plugin) installs it.

In the showcase: `examples/showcase/src/world/diary.ts`, the player's diary. In the café: `examples/cafe/src/world/news.ts`, whose entries also mark the till's chart.

```ts
import {
  journal,
  journalEntriesOf,
  journalTagsOf,
  type JournalEntry,
  type JournalEntryDef,
  type JournalState,
  type JournalTagDef,
  type JournalView,
  type WrittenEntry,
} from '@ifloom/plugin-journal'
```

## journal

The plugin's factory, which returns the plugin with the id `journal`. It takes no options. Every field of its result is in [`journal`](/docs/api/plugin-journal#journal), and its helpers are listed under [Functions](#functions).

A new game starts with nothing written, and so does a [New Game+](/docs/how-to/offer-new-game-plus).

```ts
import { loadGame, type Content } from '@ifloom/engine'
import { journal } from '@ifloom/plugin-journal'

declare const town: Content

export const { game } = loadGame([town], { id: 'small-town', title: 'Small Town', plugins: [journal()] })
```

## Content

### JournalEntryDef

An entry the game declares in `data.journal.entries`. Every field is in [`JournalEntryDef`](/docs/api/plugin-journal#journalentrydef).

`text` and `title` can use the names in `args`, each written with a `$`. In the words, an argument that names an entity reads as the entity's name. Inside a [token](/docs/reference/prose#tokens) it's the entity's reference, as in `{{kv:mood of=$who}}`. A [phrase](/docs/reference/phrases) takes its arguments the same way.

The plugin fills the words each time they're shown. An argument that is a number stays as it was when the entry was written, and a token such as `{{weather}}` reads the game as it is now. No token reads a stat, so pass one as an argument.

```ts
import type { Content } from '@ifloom/engine'

export const news: Content = {
  data: {
    journal: {
      tags: [{ id: 'news', name: 'News', keep: 50 }],
      entries: [
        { id: 'hired', title: '$who starts', text: '$who starts on £$wage a week.', args: ['who', 'wage'], tag: 'news' },
        { id: 'review', title: 'A good review', text: 'A glowing review in the local paper.', tag: 'news', weight: 3 },
      ],
    },
  },
}
```

### JournalTagDef

A tag the game declares in `data.journal.tags`, which an entry names in its `tag`. Every field is in [`JournalTagDef`](/docs/api/plugin-journal#journaltagdef).

`keep` is the number of the tag's entries a save holds, 200 unless you set it. The oldest goes first. Entries with no tag share a limit of 200.

## Conditions

### journal/wrote

Holds when an entry, or any entry with a tag, was written. It takes these arguments, of which `entry` or `tag` is needed:

| Key | Meaning |
|---|---|
| `entry` | The entry's id. |
| `tag` | A tag's id, for any entry with it. |
| `with` | Arguments the entry was written with. Any it was given besides these don't matter. |
| `within` | The number of turns to look back, an [amount](/docs/reference/amounts#amount). It's 1 for this turn alone. |
| `gte`, `gt`, `lte`, `lt` | A range for how many were written. Without one, a single entry is enough. |

Entries the save no longer keeps still count, unless the condition has `with` or `within`, which only the kept ones can answer.

```ts fragment
{ 'journal/wrote': { tag: 'news', within: 4, gte: 2 } } // journal.wrote({ tag: 'news', within: 4, gte: 2 })
```

A selection can ask it of each entity, such as the streets no one has put leaflets through yet:

```ts
import type { Condition } from '@ifloom/engine'
import { journal } from '@ifloom/plugin-journal'

export const someUntold: Condition = {
  count: { of: 'street', where: { not: journal.wrote({ entry: 'leaflets', with: { street: '$' } }) } },
}
```

## Effects

### journal/write

Writes an entry down now, with its arguments in `with`. An entry the game doesn't have does nothing. The same entry can be written any number of times.

A string in `with` is an entity's reference or text, never a stat. A number that comes from the game is an [amount](/docs/reference/amounts#amount) written as an object, and the plugin works it out as it writes the entry:

```ts
import type { EffectRef } from '@ifloom/engine'
import { journal } from '@ifloom/plugin-journal'

export const hire: EffectRef = {
  create: 'staff',
  with: { name: 'Dev' },
  effects: [journal.write('hired', { who: '$', wage: { stat: 'wage', of: '$' } })],
}
```

An entity's name is read when the entry is shown, so a new name reaches the old entries. The save also keeps the name of an entity made in play, for the entries that outlast it.

An entry written as a turn ends, by another plugin's hook or the game's rules, is dated with the turn that begins.

## Values

| Key | Meaning |
|---|---|
| `{{journal/wrote tag=news}}` | The number of entries written, picked out by the `entry`, `tag`, `with` and `within` of [`journal/wrote`](#journalwrote). In content, `journal.written({ tag: 'news' })` is the same number as an [amount](/docs/reference/amounts#amount). |

## State

### JournalState

The journal a save keeps at `state.plugins.journal`: the entries in `written`, oldest first, and in `dropped` how many older ones each entry had. Every field is in [`JournalState`](/docs/api/plugin-journal#journalstate).

The save holds no words, so a corrected line or a translation reaches the entries already written. An entry whose id has gone from content isn't shown.

### WrittenEntry

One entry in `written`, with its id, its arguments, its turn and the calendar's day and period. Every field is in [`WrittenEntry`](/docs/api/plugin-journal#writtenentry).

## View

### JournalView

The journal as the player sees it, in `view.plugins.journal`. Every field is in [`JournalView`](/docs/api/plugin-journal#journalview).

`entries` lists what the save keeps, newest first, and `tags` lists the game's tags with their names. [Render the journal](/docs/how-to/render/progress-plugins#render-the-journal) renders this view in Plain JS, React and Vue.

### JournalEntry

One entry in `entries`, with its words filled in. Every field is in [`JournalEntry`](/docs/api/plugin-journal#journalentry).

`when` is the calendar's line for the day the entry was written, such as `Day 3 · Wednesday morning`. Without the calendar it's the engine's [`turnLabel`](/docs/reference/strings#saves), such as `Turn 3`. `turn` counts from 0, as `view.turn` does.

## React UI

The React UI is optional: the `@ifloom/plugin-journal/react` subpath renders the journal for a game that uses [`@ifloom/react`](/docs/reference/react), and a game rendered another way never loads it. [Show plugins in the React UI](/docs/how-to/react/show-plugin-uis) adds it to a game.

### journalUi

The plugin's [`PluginUi`](/docs/reference/react/kit#pluginui), listed in `mountGame`'s `plugins`. It puts the [`JournalSection`](#journalsection) in the side column and renders [`JournalList`](#journallist) as the `journal` panel. Its type is in [`journalUi`](/docs/api/plugin-journal#journalui).

### JOURNAL_WORDS

The words the journal UI uses, by key, which a game rewords as `ui.<key>` in its strings. Its value is in [`JOURNAL_WORDS`](/docs/api/plugin-journal#journal_words).

| Key | Meaning |
|---|---|
| `ui.journal` | `Journal`, the title of the section and the panel. |
| `ui.journalEmpty` | `Nothing written yet.`, the line while the list has no entries. |

### JournalList

Renders the entries, newest first, with each date above what was written then. Its props are `JournalListProps`, in [`JournalListProps`](/docs/api/plugin-journal#journallistprops).

`tag` lists one tag's entries, and `limit` only the newest few. It renders nothing in a game without the plugin. A game replaces it as `JournalList` in [`components`](/docs/reference/react/components#components). Its parts are under [Journal](/docs/reference/react/parts#journal).

### JournalSection

Renders the side column's Journal section, a button that opens the `JournalList` in a dialog. Its signature is in [`JournalSection`](/docs/api/plugin-journal#journalsection).

### useJournal

Returns the [`JournalView`](#journalview) from the running game, or `null` in a game without the plugin. It re-renders when the view changes. Its signature is in [`useJournal`](/docs/api/plugin-journal#usejournal).

::include[../../../../../snippets/react/use-journal.tsx]

The café passes the entries to its [`StatChart`](/docs/reference/react/components#statchart) as marks, so the chart says what happened when:

```tsx
import { StatChart } from '@ifloom/react'
import { useJournal } from '@ifloom/plugin-journal/react'

export function Till() {
  const marks = useJournal()?.entries.map((entry) => ({ turn: entry.turn, label: entry.title ?? entry.text }))
  return <StatChart stats={['coins']} marks={marks} />
}
```

## Functions

The helpers are properties of `journal` and write its calls, typed:

- **`journal.write(id, args)`** returns the [`journal/write`](#journalwrite) effect.
- **`journal.wrote({ entry, tag, with, within })`** returns the [`journal/wrote`](#journalwrote) condition.
- **`journal.written({ entry, tag, with, within })`** returns the [value](#values) that counts them, for any amount.

### journalEntriesOf

Returns the game's entries from `data.journal.entries`, merged from its content and packs, in order. Its signature is in [`journalEntriesOf`](/docs/api/plugin-journal#journalentriesof).

### journalTagsOf

Returns the game's tags from `data.journal.tags`, merged from its content and packs, in order. Its signature is in [`journalTagsOf`](/docs/api/plugin-journal#journaltagsof).

## Checks

When the game loads, the plugin reports problems with its content and its calls:

| Problem | Cause |
|---|---|
| `$who is in its words but not in its args` | An entry's `text` or `title` uses an argument its `args` doesn't list. |
| `keep must be a whole number, 1 or more` | A tag's `keep` is 0, less, or not whole. |
| `unknown journal tag "nwes"` | An entry or a call names a tag the game doesn't have. |
| `unknown journal entry "hird"` | A call names an entry the game doesn't have. |
| `the journal entry "hired" takes who, wage, not who` | A `journal/write` leaves out an argument the entry takes, or gives one it doesn't. |
| `"journal/wrote" needs an "entry" or a "tag"` | The condition or the value names neither. |

`ifloom check` also reports an `image` with no file, and an entity or a stat in `with` that the game doesn't have.
