---
title: "Rivals"
description: "The rivals plugin gives entities a turn of their own, such as another café or a neighbouring town, by moves with scores."
---
`@ifloom/plugin-rivals` gives entities a turn of their own, such as the café across the road, another crew or a neighbouring town. A rival is an entity of any [kind](/docs/reference/entities#kinddef) with the [`rivals/rival`](#rivalsrival) trait, which lists its moves. Each move has a score for how much a rival wants it, and as a [turn](/docs/reference/state#turn) ends each rival makes one. Moves are content, so a mod adds or changes one. The plugin needs no other plugin. [Add a plugin](/docs/how-to/add-a-plugin) installs it.

In the café: `examples/cafe/src/world/rivals.ts`, where The Copper Kettle opens after a month and goes after the regulars.

```ts
import {
  rivals,
  rivalMovesOf,
  rivalsOf,
  type MadeMove,
  type Rival,
  type RivalEntity,
  type RivalMove,
  type RivalMoveDef,
  type RivalsState,
  type RivalsView,
} from '@ifloom/plugin-rivals'
```

## rivals

The plugin's factory, which returns the plugin with the id `rivals`. It takes no options. Every field of its result is in [`rivals`](/docs/api/plugin-rivals#rivals), and its helpers are listed under [Functions](#functions).

```ts
import { loadGame, type Content } from '@ifloom/engine'
import { rivals } from '@ifloom/plugin-rivals'

declare const town: Content

export const { game } = loadGame([town], { id: 'small-town', title: 'Small Town', plugins: [rivals()] })
```

Rivals act where the plugin comes in the game's `plugins`. With [projects](/docs/reference/plugins/projects) after it, they act before the player's projects end.

## Content

### rivals/rival

The trait that makes an entity a rival. `rivals.rival({ ... })` writes it, on an entity or as a kind's default. Its data is a `Rival`, with every field in [`Rival`](/docs/api/plugin-rivals#rival).

```ts
import type { EntityDef } from '@ifloom/engine'
import { rivals } from '@ifloom/plugin-rivals'

export const kettle: EntityDef = {
  id: 'kettle',
  of: 'rival',
  name: 'The Copper Kettle',
  traits: rivals.rival({ moves: ['poach', 'refit'], when: { turn: { gte: 4 } } }),
}
```

- **`moves`** lists the ids of the [moves](#rivalmovedef) it can make.
- **`acts`** is how many it makes each turn, 1 if left out. Each is chosen after the one before has run.
- **`choose`** is `'weighted'` or `'best'`. `'weighted'` draws a move by its score, so one with a score of 30 comes up three times as often as one with 10. `'best'` takes the highest, and the first declared of any that tie. It's `'weighted'` if left out.
- **`when`** stops it acting while it doesn't hold. In a game where the player runs one of the rivals, that one has `when: { not: { kv: 'mine', is: 'kettle' } }`.

In `acts` and `when`, `'$'` is the rival.

### RivalMoveDef

A move the game declares in `data.rivals.moves`. Every field is in [`RivalMoveDef`](/docs/api/plugin-rivals#rivalmovedef).

```ts
import type { Content } from '@ifloom/engine'

export const moves: Content = {
  data: {
    rivals: {
      moves: [
        {
          id: 'poach',
          each: { of: 'street', as: 'street' },
          score: { stat: 'regulars', of: '$street' },
          effects: [{ stat: 'regulars', of: '$street', by: { scale: { stat: 'pull', of: '$rival' }, by: -1 } }],
          text: '$rival gives out free buns on $street.',
        },
        { id: 'refit', score: 10, effects: [{ stat: 'pull', of: '$rival', by: 1 }], text: '$rival has new chairs again.' },
      ],
    },
  },
}
```

- **`each`** is a [selection](/docs/reference/entities#select) of the entities the move can be made on, and each is scored apart. Its `as` names the one, such as `$street`. A move with no `each` is on nothing in particular.
- **`score`** is an [amount](/docs/reference/amounts#amount). A move whose score is 0 or less is never made, so a rival with nothing it wants does nothing.
- **`when`** is asked on each entity, and rules the move out there while it doesn't hold.
- **`text`** is the line the player reads. A move with none is made and never shown.
- **`visible`** is asked as the move is made, before its effects. The player hears of the move only when it holds. Without it, they always do.

`$rival` is whoever makes the move, in every field and in the `where` of `each`. In words the player reads it's the rival's name.

Rivals act one after another, each seeing what the last one did, in an order drawn each turn. Every draw goes by the save's seed and the turn, so the same save plays the same way.

To write a move down, put a [`journal.write`](/docs/reference/plugins/journal#journalwrite) in its `effects`, with `{ who: '$rival' }`.

## Conditions

### rivals/made

Holds when a rival made a move as the last turn ended, whether or not the player heard of it. It takes a `move`, a `rival`, an `on` for what it was made on, and a range for how many, and each is optional. Without a range, one is enough.

```ts fragment
{ 'rivals/made': { move: 'poach', on: 'street:mill' } } // rivals.made({ move: 'poach', on: 'street:mill' })
```

A [trigger](/docs/reference/triggers) with it can answer a rival's move with a scene.

## State

### RivalsState and MadeMove

`RivalsState` is what a save keeps at `state.plugins.rivals`, the moves made as the last turn ended in `last`, each a `MadeMove`. Every field is in [`RivalsState`](/docs/api/plugin-rivals#rivalsstate) and [`MadeMove`](/docs/api/plugin-rivals#mademove). The next turn's moves replace them. A `MadeMove` keeps the name of an entity made in play, so a move that removes its target can still be told.

## View

### RivalsView

The rivals as the player sees them, in `view.plugins.rivals`. Every field is in [`RivalsView`](/docs/api/plugin-rivals#rivalsview). [Render what the rivals did](/docs/how-to/render/world-plugins#render-what-the-rivals-did) renders this view in Plain JS, React and Vue.

### RivalMove and RivalEntity

`RivalMove` is one move the player heard of, in `last`, with its line in `text`. `RivalEntity` is its `rival`, or what it was made `on`. Every field is in [`RivalMove`](/docs/api/plugin-rivals#rivalmove) and [`RivalEntity`](/docs/api/plugin-rivals#rivalentity). A move whose rival or target has left the game isn't listed.

A rival is an entity, so its name, stats and picture are in [`view.entities`](/docs/reference/view#entitiesview-and-entityview) too, unless its kind has `listed: false`.

## React UI

The React UI is optional: the `@ifloom/plugin-rivals/react` subpath renders the rivals' moves for a game that uses [`@ifloom/react`](/docs/reference/react), and a game rendered another way never loads it. [Show plugins in the React UI](/docs/how-to/react/show-plugin-uis) adds it to a game.

### rivalsUi

The plugin's [`PluginUi`](/docs/reference/react/kit#pluginui), listed in `mountGame`'s `plugins`. It puts the [`RivalsSection`](#rivalssection) in the side column and renders [`RivalList`](#rivallist) as the `rivals` panel. Its type is in [`rivalsUi`](/docs/api/plugin-rivals#rivalsui).

### RIVALS_WORDS

The words the rivals UI uses, by key, which a game rewords as `ui.<key>` in its strings. Its value is in [`RIVALS_WORDS`](/docs/api/plugin-rivals#rivals_words).

| Key | Meaning |
|---|---|
| `ui.rivals` | `Meanwhile`, the title of the section and the panel. |
| `ui.rivalsEmpty` | `Nothing you’ve heard of.`, the line when there are no moves to show. |

### RivalList

Renders a line for each move the player heard of as the last turn ended. Its signature is in [`RivalList`](/docs/api/plugin-rivals#rivallist).

It renders nothing in a game without the plugin. A game replaces it as `RivalList` in [`components`](/docs/reference/react/components#components). Its parts are under [Rivals](/docs/reference/react/parts#rivals).

### RivalsSection

Renders the side column's section with the `RivalList` in it. Its signature is in [`RivalsSection`](/docs/api/plugin-rivals#rivalssection).

### useRivals

Returns the [`RivalsView`](#rivalsview) from the running game, or `null` in a game without the plugin. It re-renders when the view changes. Its signature is in [`useRivals`](/docs/api/plugin-rivals#userivals).

::include[../../../../../snippets/react/use-rivals.tsx]

## Functions

The helpers are properties of `rivals`, typed:

- **`rivals.rival({ moves, acts, choose, when })`** returns the [`rivals/rival`](#rivalsrival) trait, for an entity's or a kind's `traits`.
- **`rivals.made({ move, rival, on })`** returns the [`rivals/made`](#rivalsmade) condition.

### rivalsOf

Returns every rival in the game now, as references, acting or not. Its signature is in [`rivalsOf`](/docs/api/plugin-rivals#rivalsof).

### rivalMovesOf

Returns the game's moves from `data.rivals.moves`, merged from its content and packs, in order. Its signature is in [`rivalMovesOf`](/docs/api/plugin-rivals#rivalmovesof).

## Checks

When the game loads, the plugin reports problems with its content and its calls:

| Problem | Cause |
|---|---|
| `a rival needs its moves, a list` | A `rivals/rival` trait has no moves. |
| `choose is 'weighted' or 'best'` | A trait's `choose` is something else. |
| `unknown rival move "poch"` | A trait or a call names a move the game doesn't have. |
| `each can't be as: "rival"` | A move gives its `each` the name `$rival` already has. |
| `$street is in its text, which can use $rival` | A move's `text` uses a name it doesn't have. |

The [content checker](/docs/reference/checks) looks inside each move with a rival of every kind that has it, so a stat the rival's kind lacks is reported. It can't look up what a move asks of its rival when no rival in content has that move.
