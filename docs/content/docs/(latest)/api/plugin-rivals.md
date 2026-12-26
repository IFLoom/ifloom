---
title: "@ifloom/plugin-rivals"
description: "Every export of @ifloom/plugin-rivals and its /react subpath: its signature and its fields."
---
Generated from the source of `@ifloom/plugin-rivals` and `@ifloom/plugin-rivals/react` and its TSDoc by `npm run api-docs`. Each export links to the page that explains it, where one does.

## @ifloom/plugin-rivals

- Functions: [`rivalMovesOf`](#rivalmovesof), [`rivals`](#rivals), [`rivalsOf`](#rivalsof)
- Types: [`MadeMove`](#mademove), [`Rival`](#rival), [`RivalEntity`](#rivalentity), [`RivalMove`](#rivalmove), [`RivalMoveDef`](#rivalmovedef), [`RivalsState`](#rivalsstate), [`RivalsView`](#rivalsview)

### MadeMove

Type. Explained in [Rivals](/docs/reference/plugins/rivals#rivalsstate-and-mademove).

A move a rival made as the last turn ended, as a save keeps it.

```ts shape
import type { MadeMove } from '@ifloom/plugin-rivals'
type MadeMove = {
  rival: string
  move: string
  on?: string
  seen: boolean
  names?: { rival?: string; on?: string }
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `rival` | `string` |  |  | The rival that made it, as a reference. |
| `move` | `string` |  |  | The move's id in `data.rivals.moves`. |
| `on` | `string` | yes |  | The entity it was made on, for a move with an `each`. |
| `seen` | `boolean` |  |  | True when the player hears of it. |
| `names` | `{ rival?: string; on?: string }` | yes |  | The names of those of the two that were made in play, for when the move or a later one removes them. |

### Rival

Type.

The data of the `rivals/rival` trait, which makes an entity a rival. Its fields can name the rival itself as `'$'`.

```ts shape
import type { Rival } from '@ifloom/plugin-rivals'
type Rival = {
  moves: string[]
  acts?: Amount
  choose?: 'weighted' | 'best'
  when?: Condition
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `moves` | `string[]` |  |  | The ids of the moves it can make, from `data.rivals.moves`. |
| `acts` | [`Amount`](/docs/api/engine#amount) | yes |  | The number of moves it makes each turn. It's 1 if left out. |
| `choose` | `'weighted' \| 'best'` | yes |  | The way it chooses. `'weighted'` draws a move by its score, so it leans one way without being predictable, and `'best'` always takes the highest. It's `'weighted'` if left out. |
| `when` | [`Condition`](/docs/api/engine#condition) | yes |  | The condition under which it acts. Always, if left out. |

### RivalEntity

Type. Explained in [Rivals](/docs/reference/plugins/rivals#rivalmove-and-rivalentity).

An entity in the rivals' view, a rival or what it made a move on.

```ts shape
import type { RivalEntity } from '@ifloom/plugin-rivals'
type RivalEntity = {
  ref: string
  name: string
  image?: string
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `ref` | `string` |  |  | The entity's reference. |
| `name` | `string` |  |  | The entity's name. |
| `image` | `string` | yes |  | The entity's picture's path, through `artSrc`. Left out when it has none. |

### RivalMove

Type. Explained in [Rivals](/docs/reference/plugins/rivals#rivalmove-and-rivalentity).

A move the player heard of, in `view.plugins.rivals.last`.

```ts shape
import type { RivalMove } from '@ifloom/plugin-rivals'
type RivalMove = {
  key: string
  move: string
  rival: RivalEntity
  on: RivalEntity | null
  text: string
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `key` | `string` |  |  | The move's key, unique in the list, for a UI that needs one. |
| `move` | `string` |  |  | The move's id. |
| `rival` | [`RivalEntity`](#rivalentity) |  |  | The rival that made it. |
| `on` | [`RivalEntity`](#rivalentity) `\| null` |  |  | The entity it was made on, or null for a move on nothing in particular. |
| `text` | `string` |  |  | The line about it, with the names filled in. |

### RivalMoveDef

Type. Explained in [Rivals](/docs/reference/plugins/rivals#rivalmovedef).

A move the game declares in `data.rivals.moves`. In every field, `$rival` is the rival making it, and the name `each`
gives in its `as` is the entity it's made on.

```ts shape
import type { RivalMoveDef } from '@ifloom/plugin-rivals'
type RivalMoveDef = {
  id: string
  each?: string | Select
  when?: Condition
  score: Amount
  effects?: EffectRef[]
  text?: string
  visible?: Condition
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `id` | `string` |  |  | The move's id, unique among the game's moves. |
| `each` | `string \|` [`Select`](/docs/api/engine#select) | yes |  | The entities the move can be made on, a kind or a `Select`, each scored apart. `{ of: 'street', as: 'street' }` makes `$street` the one. Left out, the move is on nothing in particular. |
| `when` | [`Condition`](/docs/api/engine#condition) | yes |  | The condition under which the move can be made. Always, if left out. |
| `score` | [`Amount`](/docs/api/engine#amount) |  |  | The score, how much a rival wants the move now. One of 0 or less is never made. |
| `effects` | [`EffectRef[]`](/docs/api/engine#effectref) | yes |  | The effects that run when a rival makes the move. |
| `text` | `string` | yes |  | The line the player reads about it, such as `'$rival puts up posters on $street.'`. One with none is never shown. |
| `visible` | [`Condition`](/docs/api/engine#condition) | yes |  | The condition under which the player hears of it, asked as it's made. Always, if left out. |

### rivalMovesOf

Function. Explained in [Rivals](/docs/reference/plugins/rivals#rivalmovesof).

Returns the game's moves, `data.rivals.moves` from its content and packs, in declared order.

```ts shape
import { rivalMovesOf } from '@ifloom/plugin-rivals'
function rivalMovesOf(game: Game): RivalMoveDef[]
```

Uses: [`Game`](/docs/api/engine#game), [`RivalMoveDef`](#rivalmovedef).

### rivals

Function. Explained in [Rivals](/docs/reference/plugins/rivals#rivals).

Returns the rivals plugin, for the game's `plugins`. Its helpers write its trait and its condition, such as
`rivals.rival({ moves: ['posters'] })`.

Content declares the moves in `data.rivals.moves`, and puts the trait on each entity that makes them.

```ts shape
import { rivals } from '@ifloom/plugin-rivals'
function rivals(): DefinedPlugin<RivalsState, RivalsView>
```

Uses: [`DefinedPlugin`](/docs/api/engine-plugin#definedplugin), [`RivalsState`](#rivalsstate), [`RivalsView`](#rivalsview).

| Helper | Signature | Description |
|---|---|---|
| `rivals.rival` | `(data:` [`Rival`](#rival)`): { 'rivals/rival':` [`Rival`](#rival) `}` | Returns the `rivals/rival` trait, to spread into an entity's or a kind's `traits`. |
| `rivals.made` | `(options?:` [`Range`](/docs/api/engine#range) `& { move?: string; rival?: string; on?: string }):` [`Condition`](/docs/api/engine#condition) | Returns the `rivals/made` condition, which holds when a move was made as the last turn ended, or so many were. |

### rivalsOf

Function. Explained in [Rivals](/docs/reference/plugins/rivals#rivalsof).

Returns every rival in the game now, as references, whether or not it's acting.

```ts shape
import { rivalsOf } from '@ifloom/plugin-rivals'
function rivalsOf(state: GameState, game: Game): EntityRef[]
```

Uses: [`GameState`](/docs/api/engine#gamestate), [`Game`](/docs/api/engine#game), [`EntityRef`](/docs/api/engine#entityref).

### RivalsState

Type. Explained in [Rivals](/docs/reference/plugins/rivals#rivalsstate-and-mademove).

The rivals' state in a save.

```ts shape
import type { RivalsState } from '@ifloom/plugin-rivals'
type RivalsState = {
  last: MadeMove[]
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `last` | [`MadeMove[]`](#mademove) |  |  | The moves made as the last turn ended, in the order made. |

### RivalsView

Type. Explained in [Rivals](/docs/reference/plugins/rivals#rivalsview).

The rivals as the player sees them, in `view.plugins.rivals`.

```ts shape
import type { RivalsView } from '@ifloom/plugin-rivals'
type RivalsView = {
  last: RivalMove[]
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `last` | [`RivalMove[]`](#rivalmove) |  |  | The moves the player heard of as the last turn ended, in the order made. |

## @ifloom/plugin-rivals/react

- Components: [`RivalsSection`](#rivalssection)
- Functions: [`useRivals`](#userivals)
- Constants: [`RivalList`](#rivallist), [`RIVALS_WORDS`](#rivals_words), [`rivalsUi`](#rivalsui)

### RivalList

Const. Explained in [Rivals](/docs/reference/plugins/rivals#rivallist).

Renders what the rivals did as the last turn ended, from `view.plugins.rivals.last`, a line for each move the player
heard of. It renders nothing in a game without the plugin.

```ts shape
import { RivalList } from '@ifloom/plugin-rivals/react'
const RivalList: ComponentType<{ className?: string; }>
```

### RIVALS_WORDS

Const. Explained in [Rivals](/docs/reference/plugins/rivals#rivals_words).

The rivals plugin's words in English, keyed by name. A game rewords any of them with `ui.<key>` in its strings.

```ts shape
import { RIVALS_WORDS } from '@ifloom/plugin-rivals/react'
const RIVALS_WORDS: {
  rivals: 'Meanwhile'
  rivalsEmpty: 'Nothing you’ve heard of.'
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `rivals` | `'Meanwhile'` |  |  | The title of the rivals' section and their panel. |
| `rivalsEmpty` | `'Nothing you’ve heard of.'` |  |  | The line the list shows when the player heard of nothing. |

### RivalsSection

Component. Explained in [Rivals](/docs/reference/plugins/rivals#rivalssection).

Renders the side column's section of what the rivals did. It's hidden in a game without the plugin.

```ts shape
import { RivalsSection } from '@ifloom/plugin-rivals/react'
function RivalsSection(): JSX.Element | null
```

### rivalsUi

Const. Explained in [Rivals](/docs/reference/plugins/rivals#rivalsui).

The rivals plugin's React UI, for `plugins` on `mountGame` or `GameProvider`. It adds the `RivalsSection` to the
sidebar, renders the `rivals` panel as a `RivalList`, and adds the plugin's words.

```ts shape
import { rivalsUi } from '@ifloom/plugin-rivals/react'
const rivalsUi: PluginUi
```

Uses: [`PluginUi`](/docs/api/react-kit#pluginui).

### useRivals

Function. Explained in [Rivals](/docs/reference/plugins/rivals#userivals).

Returns the rivals plugin's view from the running game, or null in a game without the plugin. It re-renders when the
view changes.

```ts shape
import { useRivals } from '@ifloom/plugin-rivals/react'
function useRivals(): RivalsView | null
```

Uses: [`RivalsView`](#rivalsview).
