---
title: "The game"
description: "The loaded Game every engine function takes, with its fields, the room shown while no scene is open, sceneOf and scenesOf."
---
A `Game` is one loaded game: its scenes, stats, entities and the rest of its content, merged with the base that holds its id and code. [`loadGame`](/docs/0.5.0/reference/content#loadgame) makes it, and every engine function takes it as an argument, so nothing is registered globally. [Content, packs and the base](/docs/0.5.0/explanation/content-and-packs) explains where each part comes from.

In the showcase: `examples/showcase/src/game.ts`.

```ts
import { sceneOf, type Game } from '@ifloom/engine'
```

## Game

A loaded game, the base's fields and the merged content's. Every field is in [`Game`](/docs/0.5.0/api/engine#game).

The base gives `id`, `title`, `version`, `plugins`, `receivers` and `rules`. The content and packs give the rest, so a mod can reach it, and `loadGame` sets `prose`, `traits`, `data` and `packs` as it merges. [Content](/docs/0.5.0/reference/content#content) lists how each content key merges. These fields need more than their API description:

| Field | Meaning |
|---|---|
| `id` | The game's id, which [saves](/docs/0.5.0/reference/saves#savedriver) are kept under. A save from another game's id is refused, so the id never changes once players have saves. |
| `version` | The game's own version, a whole number from 1, which saves record. Declaring it, even as 1, stops the engine filling new stats, settings and entities into old saves itself. See [`migrations`](/docs/0.5.0/reference/rules#migrations). |
| `plugins` | The [plugins](/docs/0.5.0/reference/plugins) the game is built with. Their hooks run in this order. |
| `receivers` | The order the [`receive`](/docs/0.5.0/reference/effects#receive) effect asks the plugins that keep things, by id. The order of `plugins` if left out. See [Receivers](/docs/0.5.0/reference/entities#receivers). |
| `introScene` | The scene open on the first frame, counted as seen once at turn 0. A game without one opens on its room with nothing seen. |
| `actions` | The [actions](/docs/0.5.0/reference/actions#actiondef) the room offers. One with a `label` is a button after every plugin's buttons, and one without is done only by `{ type: 'action', id }`. |
| `traits` | Every declared entity's traits, worked out from the content's [`traits`](/docs/0.5.0/reference/content#traits) table, the entities and their kinds. |
| `packs` | The ids of the packs the game was loaded with, in order, without any that were left out. A save records them, and names a missing one in [`missingPacks`](/docs/0.5.0/reference/saves#loadedsave). |

A new game starts at turn 0 with `introScene` open and the content's `kv` in the [kv store](/docs/0.5.0/reference/glossary#kv). Each plugin's state starts at its own `start`, so the places plugin's `start` puts the player at a location. [`startingState`](/docs/0.5.0/reference/commands#startingstate) builds it.

While no scene is open, the screen shows the room. The room is the [`scene`](/docs/0.5.0/reference/plugin-views) of the first provider that answers, the game's own `rules.scene` first, which with the places plugin is the location the player is at. With no provider, it's a scene titled with `game.title` and no body. Under it come the plugins' buttons and then the game's `actions`, unless a [lock](/docs/0.5.0/reference/locks) that denies `'*'` is on. The engine adds no button of its own.

The core keeps no locations and no characters. The [places plugin](/docs/0.5.0/reference/plugins/places) adds locations and the [cast](/docs/0.5.0/reference/plugins/cast) adds characters, each an entity in the content's `entities`. A linear story without them gives an `introScene` and leaves the screen to whichever scene is open.

The showcase's base holds what the game is and its code. Its first scene, starting kv and buttons are content:

```ts
import { loadGame, type Content } from '@ifloom/engine'
import { calendar } from '@ifloom/plugin-calendar'
import { places } from '@ifloom/plugin-places'
import { cast } from '@ifloom/plugin-cast'
import { rules } from './rules.ts'

const movingDay: Content = {
  introScene: 'intro',
  kv: { phase: 'arrival' },
  actions: [{ id: 'wait', label: 'Wait a while', effects: [calendar.pass(1)] }],
}

export const { game, problems } = loadGame([movingDay], {
  id: 'small-town',
  title: 'Small Town',
  plugins: [calendar(), places({ start: 'flat' }), cast()],
  rules,
})
```

[Organise your game's files](/docs/0.5.0/how-to/organise-your-files) shows how a game splits its content across files.

### saveable

The content's reasons to refuse saving, as [`Blocked`](/docs/0.5.0/reference/actions#blocked) entries. Saving is refused while an entry's `when` holds, and the first entry that holds gives the reason. A game without `saveable` always allows saving.

Each content file's entries come after the ones before, and a pack's come after the content's. A pack entry with the `id` of an earlier entry replaces it.

```ts
import type { Content } from '@ifloom/engine'

export const flat: Content = {
  // No saving on moving day until the boxes are unpacked.
  saveable: [{ when: { kv: 'phase', is: 'arrival' }, reason: 'Unpack first.' }],
}
```

The runner's `save` fails with the reason, and the runner skips an [autosave](/docs/0.5.0/reference/runner#autosaveoptions) that falls due. Loading is never refused. [`view.saving`](/docs/0.5.0/reference/view#savingview) gives `{ allowed, reason, visible }`, so a UI greys out its Save button with the reason, or hides it while an entry with `hide` holds. The [content checker](/docs/0.5.0/reference/checks) checks each `when` as it checks any condition.

### checkpoints

The moments in the story the runner saves at by itself, each a [`CheckpointDef`](/docs/0.5.0/api/engine#checkpointdef) with a slot of its own. A chapter's start is one, so the player can try the chapter again after losing.

```ts
import type { Content } from '@ifloom/engine'

export const chapters: Content = {
  checkpoints: [{ id: 'chapter', name: 'Start of chapter {{chapter}}', when: { scene: ['chapter.start'] } }],
}
```

`id` is the slot the save goes in, so it's one of your own and not `'auto'`, the [autosave](/docs/0.5.0/reference/runner#autosaveoptions)'s. `name` is the save's name on a load page. The runner saves after the command that makes `when` hold, and saves over it each time `when` starts to hold again after it didn't. A [new game](/docs/0.5.0/reference/runner#newgame) saves at each checkpoint that holds in its first state.

The [`load`](/docs/0.5.0/reference/commands#load) command goes back to a checkpoint from a choice, and [Let the player try again](/docs/0.5.0/how-to/end-the-game#let-the-player-try-again) uses it. Saving at one changes nothing in the state. The runner skips a checkpoint while `saveable` refuses saving, and a runner with no `saves` ignores them all. Checkpoints are merged by `id`, each declared once across the content.

## Functions

### sceneOf

Returns the scene with this id as the content declares it, or `undefined` when there is none. Its signature is in [`sceneOf`](/docs/0.5.0/api/engine#sceneof).

```ts given
import { sceneOf } from '@ifloom/engine'

sceneOf(game, 'ava.hi')?.title // 'Ava'
```

### scenesOf

Returns every scene in the game, as the content and packs declare them, so a test or a tool can walk each one. Its signature is in [`scenesOf`](/docs/0.5.0/api/engine#scenesof).

```ts given
import { scenesOf } from '@ifloom/engine'

scenesOf(game).map((scene) => scene.id) // ['ava.hi', 'ava.river', …]
```

Every lookup follows one naming rule. One definition by id is `xOf(game, id)`, as in `sceneOf`, [`statOf`](/docs/0.5.0/reference/stats#statof) and [`actionOf`](/docs/0.5.0/reference/actions#actionof). A list is `xsOf(game)`, as in the quests plugin's `questsOf`. What an entity is in play takes the state too, `xOf(state, game, ref)`, as in the cast's `personOf`. Every function that reads the game in play takes the state first and the game second.

A scene as the player sees it in a state is in the [view](/docs/0.5.0/reference/view#view), so a tool that previews a scene opens it in a state and reads `view(state, game).scene`. [`entityOf`](/docs/0.5.0/reference/entities#entityof) looks up an entity.

## Caveats

- `game.scenes` holds each scene as the content declares it. The engine works out what a scene shows each time it renders it.
- Plugins go on the base and only there. Content and packs can carry a plugin's `data`, but can't add a plugin.
- [`checkGame`](/docs/0.5.0/reference/checks#checkgame) checks that every id the game names resolves. `loadGame` runs it, and a test that runs it fails on a broken id at commit time.
