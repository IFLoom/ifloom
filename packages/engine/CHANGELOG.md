# @ifloom/engine

## 0.4.0

### Minor Changes

- [#85](https://github.com/IFLoom/ifloom/pull/85) [`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `create` draws the fields of what it makes, so a park visitor with a name from a list needs no plugin. In its `with`, a name, a description, a stat or a kv key can be `{ pool }`, `{ random: [1, 3] }` or `{ join: [...] }`, and an `image` can be a pool in `media.pools`. `by` makes several, and pools of values go in the new `pools` key of your content. See [Pools and drawn fields](https://ifloom.dev/docs/reference/pools).

- [#85](https://github.com/IFLoom/ifloom/pull/85) [`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: the generators plugin, `@ifloom/plugin-generators`, whose last version is for the engine's 0.3. `create` does its work now. Take `generators()` out of your plugins, move `data.generators.pools` to `pools`, keyed by id, and write each template as the `create` it stood for, with `random` for `between`:

  ```ts
  // Before: { id: 'visitor', of: 'visitor', name: { pool: 'first-names' }, kv: { laps: { between: [1, 3] } } }
  // and generators.generate('visitor', 2)
  const visitors = (by: number): EffectRef => ({
    create: "visitor",
    by,
    with: { name: { pool: "first-names" }, kv: { laps: { random: [1, 3] } } },
  });
  ```

  Entities already in a save keep their values. New ones draw different values from the same seed than the plugin did.

## 0.3.0

### Minor Changes

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a plugin's or the game's `price` is asked with `{ command, effects }`, as `guard` is, so it can tell one button from another. Change `price: (state, effects) => …` to `price: (state, { effects }) => …`.

### Patch Changes

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `cases` effect, `{ cases: [{ when, effects }, { effects }] }`, which runs the effects of the first case that holds. A button's price, guards and locks see the effects of that case, and the content checker reads every case.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `checkpoints` in content, moments in the story the runner saves at by itself, each in a slot of its own, and the `load` command that goes back to one from a choice, such as a "Try again" after losing. `runner.load` now waits for the saves queued before it.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `idle` condition, `{ idle: true }`, which holds while no scene is open and no minigame runs. A trigger that opens a scene asks it to wait for a quiet moment.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `keepLog` on `createRunner` keeps the command log in each save, so a loaded game goes on with it. `runner.exportPlay()` returns the game in play as the text of a save file with its log, and `replay` takes a function that hears about each command as it's played.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `kv` effect takes `upTo` and `downTo` with `by`, as the `stat` effect does: `{ kv: 'heat', by: -1, downTo: 0 }`. Its `to` takes an amount written as an object, `{ kv: 'bestScore', to: { kv: 'score' } }`. Text in `to` is still the text itself.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: three things a minigame's states can say. A state in a transition's `to` takes a `when`, so a draw leaves out the ones that don't hold, and `otherwise` names where it goes when none does. An `on` entry takes `blocked`, as a choice does, so an input shows greyed out with its reason (`disabled` on the input in `view.minigame.inputs`). A state takes `ui` hints, in `view.minigame.ui`, typed by `MinigameUi`; the React UI reads `tone` there.

- [#73](https://github.com/IFLoom/ifloom/pull/73) [`2bd02e2`](https://github.com/IFLoom/ifloom/commit/2bd02e2ba337c4433286214d87e136200d1c779c) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a `variants` block in a room, such as a location's body, deals its next line when the player comes back to the room or a turn ends in it. It used to show one line all turn, and `order` never got past the first. The words stay the same while the player is in the room.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a storylet draw takes an `order`. `{ scene: { from: 'ava.chat', order: 'shuffle' } }` goes through the whole set before any scene comes round again, never the same one twice running, and `order: 'once'` leaves out each scene the player has seen. The `drawable` condition takes the same `order`. The state has a new field, `dealt`, which older saves load without any.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: undo after closing a notice takes back the last choice, where it only brought the notice back. Closing a notice is no longer an undo step.

## 0.2.1

### Patch Changes

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a scene's choice in the view names the decision it's offered at, `choice.decision`, and the React UI's choice buttons carry it as `data-decision`, so the moves partway through a scene can look different from the choices that end it. The React UI also reads a `ui.tone` hint on a scene, a choice or a block, a word of the game's own rendered as `data-tone` for its CSS.

- [#45](https://github.com/IFLoom/ifloom/pull/45) [`3b7597b`](https://github.com/IFLoom/ifloom/commit/3b7597b339010e4b01d27c0ab5449936355b1233) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `drawable` condition, `{ drawable: 'cafe' }`, holds while a `{ scene: { from: 'cafe' } }` draw would find a scene, so an action that draws from a set can be offered, or refused with `blocked`, only while something is left to draw.

- [#45](https://github.com/IFLoom/ifloom/pull/45) [`4f0e168`](https://github.com/IFLoom/ifloom/commit/4f0e168c68a4e79f3928a999589e2fa575ef353f) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `newGame` command takes `carry: true`, so an ending's choice can start a New Game+ itself: `{ type: 'newGame', carry: true }` carries what `carryOver` lists from the state the choice was chosen in, as `runner.newGame({ carry })` does. `apply` reports the state it carried from as `carry`.

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`3246d17`](https://github.com/IFLoom/ifloom/commit/3246d17a2846f0c16c93bdcddec297e702986ecb) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a price names a stat whose `format` is only a number, so a button that spends Energy formatted `{n}%` reads `15% Energy · until afternoon`, not `15% · until afternoon`. A format with words in it, such as `{n} coins`, reads as before.

- [#45](https://github.com/IFLoom/ifloom/pull/45) [`688efe8`](https://github.com/IFLoom/ifloom/commit/688efe8a6769ab1e311415825bc188c38601369a) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a scene's type is `SceneDef`, matching `PlaceDef`, `PersonDef` and the other `*Def` types, so `const scenes: SceneDef[]` types a list of scenes. `DataScene` is still exported as a deprecated alias and goes in the next minor release.

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `scenesOf(game)` returns every scene the game has, so a test or a tool can walk each one, as `sceneOf(game, id)` finds one.

- [#45](https://github.com/IFLoom/ifloom/pull/45) [`2a34094`](https://github.com/IFLoom/ifloom/commit/2a34094e8edb8216e908b7a92e74113b1b93f987) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `upTo` and `downTo` on the `stat` effect, which stop a change by `by` at a value: `{ stat: 'nerve', by: 2, upTo: 8 }` raises nerve by 2 but never past 8, and leaves a stat already past it alone. A choice's price counts only what a fall to `downTo` spends.

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`c7a7416`](https://github.com/IFLoom/ifloom/commit/c7a74168de0249d31cba30de0de6493af9323bfe) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `order` on a `variants` block deals its members in the order the set lists them, rather than from a rotation: `'sequence'` stays on the last, so a first-meeting line gives way to the usual one, `'cycle'` starts again, and `'once'` deals each once and then nothing. The content checker reports any other order.

## 0.2.0

### Minor Changes

- [#18](https://github.com/IFLoom/ifloom/pull/18) [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: `PartnerQueries` from `@ifloom/engine/plugin`, so the engine no longer names any plugin. A plugin of your own that asks a first-party plugin's query without importing it gives the answer's type, as in `query<{ day: number }>('calendar/now')`. A game that imports the calendar, places or the cast still reads their queries typed.

- [#21](https://github.com/IFLoom/ifloom/pull/21) [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: holding is no longer the engine's (ADR 0016). `state.held`, `view.held`, an entity's `at`, the `entity` and `move` effects, `at` and ranges on the `entity` condition, `at` on a `Select` and `units` on `count`, `create`'s `at`, `carryOver.held`, and the exports `give`, `take`, `move`, `holding`, `heldBy`, `heldCount`, `holderOf`, `canHold`, `Holder`, `Placement` and `HeldView` are gone. A game keeps things in kv keys, or with a plugin that keeps them, such as the inventory or the wardrobe.

- [#20](https://github.com/IFLoom/ifloom/pull/20) [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: the `you` effect and `state.you` belong to the player feature, not holdings, and the checker reads its target as a `{ protagonist }` reference, with its own problems: `unknown protagonist "…"` and `"…" can't be played: its kind "…" isn't unique`. The holder reference no longer takes `protagonist`.

- [#21](https://github.com/IFLoom/ifloom/pull/21) [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `receive` and `release` effects and the `owned` condition, which hand things to the plugins that keep them in the order of the game's new `receivers` list, and do nothing in a game with none: `{ receive: 'clothing:shirt' }`, `{ release: 'food:coffee', by: 2 }`, `{ owned: 'food:coffee', gte: 1 }`. A plugin keeps things with its new `receiver`, and carries its state into a New Game+ with its new `carry`. A `create` runs its own `effects` with `'$'` as the new entity, such as `[{ receive: '$' }]`. `ownedCount`, `receiveThing`, `releaseThing`, `receiversOf`, `Someone`, `Played` and `resolveYou` (which replaces `resolveHolder`) are exported, and `everyEntity` and `hasEntity` from `@ifloom/engine/plugin`. `arg.holder()` is now `arg.someone()`.

### Patch Changes

- [#14](https://github.com/IFLoom/ifloom/pull/14) [`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `credits` in content, groups of the people and sources a game thanks (the team, patrons, photographs, models), each credit with a `name` and an optional `role`, `description`, `href`, `licence` and `art`. Groups merge by id, so a mod can credit itself, and the checker reports a credit with no name or a link that isn't `http(s):` or `mailto:`. `creditsOf(game)` lists the groups that have credits.

- [#19](https://github.com/IFLoom/ifloom/pull/19) [`7d00d9f`](https://github.com/IFLoom/ifloom/commit/7d00d9f0a8a4c4931aa40fbde0bd2d1b5ade0a13) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: every upgrade step for saves, packs and command logs from before this release. `SAVE_VERSION` and `SCHEMA` start again at 1, and each first-party plugin's state, content and command versions are 1 with no migrations. A save, pack or log from an earlier release is refused instead of carried forward. The machinery stays: the engine's step tables, a plugin's `migrations`, `contentMigrations` and `commandMigrations`, and the game's own `rules.migrations` work as before. `ContentTools.effects` and `PackContext`'s `entities` and `you`, which only the removed steps used, are gone, and a pack that records no version for a plugin is read as written for the plugin's current version.

- [#17](https://github.com/IFLoom/ifloom/pull/17) [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: every library package declares `sideEffects` (`false`, and only its CSS for `@ifloom/react`), so a bundler drops the modules a game never uses. Importing `@ifloom/react/styles.css` and the themes is kept.

- [#20](https://github.com/IFLoom/ifloom/pull/20) [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a `value` condition, which compares a plugin's or the game's value by name the way `kv` compares a key, with `is`, a range, or neither: `{ value: 'messages/unread', with: { channel: 'texts' }, gte: 1 }`. A value nobody declares never holds.
