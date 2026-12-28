# @ifloom/engine

## 0.6.1

### Patch Changes

- [#136](https://github.com/IFLoom/ifloom/pull/136) [`1cb0cf4`](https://github.com/IFLoom/ifloom/commit/1cb0cf428f095ca58632b85b4677a1e692b26505) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a minigame state's words show `*italics*` and `**bold**` as a scene's do, rather than with their asterisks, and the React UI's minigame card renders them as beats.

- [#136](https://github.com/IFLoom/ifloom/pull/136) [`1cb0cf4`](https://github.com/IFLoom/ifloom/commit/1cb0cf428f095ca58632b85b4677a1e692b26505) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a minigame state's `label` can be a list of blocks, as a scene's body is, each with its own `when`. What a state says can change with the time of day or a kv key without a state for each, and without starting the state's timer again. A block can be a spoken line or a picture too.

## 0.6.0

### Minor Changes

- [#120](https://github.com/IFLoom/ifloom/pull/120) [`adbc33a`](https://github.com/IFLoom/ifloom/commit/adbc33a43987880738856939daaa6d1aaab2e825) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: an action can be on each entity, with a button on every one it covers: `each: { of: 'staff', as: 'one' }` makes "Give a raise" a button in each of the staff's rows. Everything in the action reads `'$'` as that entity, and `once` counts each one apart. The buttons are in `view.entities`, as each entry's `actions`.

  Added: `actionsOn` in `@ifloom/engine/plugin` gives a plugin the actions on an entity its view shows.

- [#121](https://github.com/IFLoom/ifloom/pull/121) [`7747929`](https://github.com/IFLoom/ifloom/commit/77479296c642b529a0b2aba94a3355a6d14e855e) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: links between entities, such as who can cook what or who knows whom. Declare each sort in `links`, give entities theirs (`links: { cooks: ['soup'] }`), test one with `{ link: 'cooks', of: 'staff:ana', toward: 'dish:soup' }`, and make or part one with the same and `to`. A selection's `linked` finds the entities at the other end, and each entity in the view lists its `links`.

  Added: a stat can be kept on a link, so how much two people trust each other is a stat with a label, a range and levels: `{ stat: 'trust', of: 'staff:ana', toward: 'staff:ben', by: 5 }`.

  Fixed: an entity's stat with a `visible` on that entity was left out of `view.changes`.

- [#122](https://github.com/IFLoom/ifloom/pull/122) [`efe56a9`](https://github.com/IFLoom/ifloom/commit/efe56a98e0db3e22cb7fc70ad445fd597ac741c7) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a link's stat can be a share of a total, such as who has how much of a street's custom. With `share: 100`, one entity's links always add up to 100, so raising one takes from the others in proportion, and rounded shares still add up.

- [#123](https://github.com/IFLoom/ifloom/pull/123) [`a98f31a`](https://github.com/IFLoom/ifloom/commit/a98f31a1d4c1b4a29b5c52c4f2482fe24a8a5b21) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a stat can remember its past. With `history: 52`, content compares now with before, as in `{ stat: 'mood', lt: { stat: 'mood', ago: 4 } }`, and the stat's view lists the past values, ready for a chart.

### Patch Changes

- [#125](https://github.com/IFLoom/ifloom/pull/125) [`296b913`](https://github.com/IFLoom/ifloom/commit/296b913aaadbad4ab60207882fab8ef56414ce1a) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `checkGame(game, { amounts })` checks amounts written outside the content, by name, as `ifloom check` does with a playtest's `metrics`.

- [#131](https://github.com/IFLoom/ifloom/pull/131) [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: an `each` effect with a `where` in its selection and another beside it asks both. It asked only the one beside it.

- [#128](https://github.com/IFLoom/ifloom/pull/128) [`21825d5`](https://github.com/IFLoom/ifloom/commit/21825d5913ee66e9a5c51b1ac011b3583f798ff2) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `fillArgs(state, game, text, args)` fills a line's `$names` and tokens, as a phrase with `args` is filled, and `arg.args()` declares a plugin call's `with` that carries them, so a plugin's content can take arguments in its words.

- [#127](https://github.com/IFLoom/ifloom/pull/127) [`e1c9b0a`](https://github.com/IFLoom/ifloom/commit/e1c9b0ac3cb2b9a3ea925554a888cdfa7d628546) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `formatStat` writes any number with a stat's `format`, such as a value from its `history`, so a UI of your own can word a past value as it words the one now.

- [#131](https://github.com/IFLoom/ifloom/pull/131) [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `namesOfMade` gives the names of the entities made in play among a line's arguments, for a plugin to save and pass to `fillArgs` once they're gone. `fillArgs` finds the name of a removed entity that content declares by itself.

- [#129](https://github.com/IFLoom/ifloom/pull/129) [`511382f`](https://github.com/IFLoom/ifloom/commit/511382fff426993baac8701404a02b3f40207c95) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `selectedEntities`, `isSelected`, `bindSelected`, `bindAnySelected` and `selectionReferences` at `@ifloom/engine/plugin`, so a plugin's content can have a selection of its own, with `where`, an order and a name given by `as`, as an action's `each` has.

- [#115](https://github.com/IFLoom/ifloom/pull/115) [`2151d04`](https://github.com/IFLoom/ifloom/commit/2151d0431b5bf21feee0b6e32c27ee74b2d8432d) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: `{ kv: 'reel', random: [1, 6] }` draws a new number each time it runs. Before, a key drew the same number all turn, so in a game whose turn is a day, a slot machine stopped on the same reels at every spin that day. Going back a step still draws the same number again. A play exported from an older version replays the same unless it drew one key twice in a turn. The count is kept in the new `state.draws`, and older saves load without it.

- [#131](https://github.com/IFLoom/ifloom/pull/131) [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a scene with no `choices` in content written without types is reported by the checker. It stopped the game with an error as it loaded.

- [#119](https://github.com/IFLoom/ifloom/pull/119) [`dcac77e`](https://github.com/IFLoom/ifloom/commit/dcac77e886f1d45a14afb100e01d5e76ebe3c249) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a selection can keep only the highest or lowest few, so an effect can reach whoever is most tired: `{ each: { of: 'staff', lowest: { stat: 'morale', of: '$' }, take: 1 }, effects: [...] }`. It works in a count and a total too.

  Added: an `each` can draw some of its entities at random, none of them twice, with `draw` and an optional `weight`. The draw is seeded by the save, so going back a step reaches the same ones.

- [#131](https://github.com/IFLoom/ifloom/pull/131) [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `min` and `max` of an entity's or a link's stat can read its owner, as in `max: { stat: 'room', of: '$' }`. Inside a selection in a `derive`, a `min`, a `max` or a `visible`, where `'$'` is someone else, `'$of'` is the stat's owner, so each café can have a stat that counts the streets it's busiest in.

- [#116](https://github.com/IFLoom/ifloom/pull/116) [`da983ea`](https://github.com/IFLoom/ifloom/commit/da983ea773c269429783f47304ecc682846e1338) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: the content checker reports a stat's `round` that isn't one, such as `'down'` for `'floor'`, which stopped the game with an error as the stat was read, and a `derive` that isn't a formula, which read 0. TypeScript already refused both in typed content, and mods were already checked.

- [#131](https://github.com/IFLoom/ifloom/pull/131) [`d63f69e`](https://github.com/IFLoom/ifloom/commit/d63f69e441f289b18dd261f0be62283b39cab8fb) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a number that isn't whole reads as `63.2` wherever the player sees one, in a stat, a token, a phrase or a string, where it could read as `63.19999999999999`.

- [#131](https://github.com/IFLoom/ifloom/pull/131) [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: the checker says when a token such as `{{coins}}` names a stat, which a token doesn't print. It said the token may be unset.

- [#118](https://github.com/IFLoom/ifloom/pull/118) [`c502d72`](https://github.com/IFLoom/ifloom/commit/c502d722de4d2805139661fac6bc38d863137307) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: an amount can add up, average or compare entities, so the week's wages need no code: `{ total: { stat: 'wage', of: '$' }, over: 'staff' }`. There's `average` (with an optional `weight`), `highest` and `lowest` too, over a kind or a selection.

  Added: a stat's `derive` reads any amount, such as someone else's stat, a count or a total over entities, so a town's mood can be a stat with a label, levels and a meter.

  Added: a selection's `as` names each entity, so a nested selection can reach the outer one. With `as: 'cook'`, `'$cook'` stands for the entity, and `$cook` in a line the player reads is its name.

  Fixed: an `each` inside another `each` tested its selection's `where` on the outer entity, not on its own.

## 0.5.0

### Minor Changes

- [#103](https://github.com/IFLoom/ifloom/pull/103) [`9038b68`](https://github.com/IFLoom/ifloom/commit/9038b68ae612f1045cb5e2227d78b49f16ee7238) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a plugin's or a game's own command says what it costs in `cost`, which returns `{ stats: { coins: 4 } }`, and the engine shows it, refuses the command when the player can't pay, and takes it. It replaces `spends`, which only labelled the button: rename it, and take the check out of `whyNot` and the payment out of `run` and `effectsOf`. `run` gets the state with the cost taken, and `context.before` is the state before.

- [#107](https://github.com/IFLoom/ifloom/pull/107) [`d68ac12`](https://github.com/IFLoom/ifloom/commit/d68ac12854c205d639c66a4a0ecdcae5b571b142) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a mod with a mistake in it no longer stops the game from starting. `loadGame` leaves it out whole, with a problem that says where the mistake is, such as `left out, because scenes[garden].body needs a list`.

  Added: a mod is checked as the player adds it, so they're told straight away what's wrong. Pass `game.plugins` to `add` or `readMod` to check what belongs to plugins too, as the React UI does. A plugin's `shapes` can describe its data lists and traits as well as its state.

  Changed: `game.packs` lists only the packs that loaded, without any that were left out.

- [#106](https://github.com/IFLoom/ifloom/pull/106) [`b3742d0`](https://github.com/IFLoom/ifloom/commit/b3742d08801b3bf2941304f378b0228888f8d551) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a damaged save no longer loads and then crashes the game. Loading checks that every part of the engine's and the first-party plugins' state is there and of the right kind, and answers `That save is damaged, so it cannot be loaded.` The saves menu lists it beside the good ones, with a button to export its file.

  Added: `shapes` on a plugin, the shape of its saved state, so your own plugin's saves are checked too.

  Changed: a state that couldn't be loaded again, such as one with `NaN` in a stat, is refused as it's saved. `onSaveError` hears where the fault is.

- [#110](https://github.com/IFLoom/ifloom/pull/110) [`9d9f4af`](https://github.com/IFLoom/ifloom/commit/9d9f4af42592f14e4ce2b763332bc067d33e0429) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the content checker reports a name in a lock's `deny`, `except` or `effect` that matches nothing, such as `'jbs/*'` for `'jobs/*'`. Before, the lock never stopped anything and nothing said why. It also reports a value asked with the wrong arguments, in a condition, an amount or a `{{token}}`. `defineCalls` takes `values` for that, each with its arguments. A plugin or rules that pass `calls` must now declare their values too: `values: { stamps: { card: arg.string() } }`, or `{}` for a value that takes none.

- [#103](https://github.com/IFLoom/ifloom/pull/103) [`9038b68`](https://github.com/IFLoom/ifloom/commit/9038b68ae612f1045cb5e2227d78b49f16ee7238) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a choice or an action that also sends a command with a cost, such as `shop.buy`, has one bill: its own cost and the command's. The button shows the total, the player needs all of it, and it's taken before anything runs. A scene's choice no longer shows a shop's price twice, and a player with 10 coins can't take a 5-coin bus to an 8-coin bun.

  A cost now takes only what is there to take: what the player has, down to the stat's `min`. A boost from `statModifiers`, such as a status that adds 10 energy, no longer helps to pay for anything. A stat with a `min` below 0 can be spent down to it.

- [#105](https://github.com/IFLoom/ifloom/pull/105) [`9f159c3`](https://github.com/IFLoom/ifloom/commit/9f159c3017cc7ffd2b096fa4a000dd58dd650c62) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a new save never replaces another. `runner.saveNew(name)` picks the slot as it writes, so a save list that couldn't be read, or a second tab with the game open, no longer costs the player a save. The React UI's save menu uses it.

  Fixed: a save that one of your migrations, or a plugin's, throws on is listed as one that can't be read, beside the good ones. Before, it emptied the whole list. `onSaveError` hears the error, and so does `cause` on the save's entry. A mod whose upgrade throws is left out and reported, and the game starts without it.

  Changed: a save driver of your own needs `add(key, value)`, which writes only if the key is empty and answers whether it did. [Write a save driver](https://ifloom.dev/docs/how-to/write-a-save-driver) shows how.

  Removed: `nextSlot` from `@ifloom/browser`. Call `runner.saveNew()` in place of `runner.save(nextSlot(saves))`.

### Patch Changes

- [#111](https://github.com/IFLoom/ifloom/pull/111) [`e62c8ec`](https://github.com/IFLoom/ifloom/commit/e62c8ece473824fec92fabda062e4435e491bbb2) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: an `onStat` hook that changes a stat with `context.apply` no longer runs itself again without end. It isn't asked about the changes it makes itself, so "a bonus coin whenever coins go up" gives one bonus coin. A `turn` effect applied by an `onStat` hook while a turn is ending now does nothing, as it does in `onTurn`.

- [#102](https://github.com/IFLoom/ifloom/pull/102) [`b553c11`](https://github.com/IFLoom/ifloom/commit/b553c114beced7e7c71f35e8523814075fcc621f) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a flowing scene no longer gets stuck when a choice hides the decision it was made at, or the section around it. It shows what the choice brings and reads on. It also no longer goes back to an earlier decision whose `when` starts to hold later. Saves need no change.

- [#104](https://github.com/IFLoom/ifloom/pull/104) [`23841f9`](https://github.com/IFLoom/ifloom/commit/23841f94b8e0c19bff00788035a0f8f0c059e7ac) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: an error in a plugin's view, or in a condition the runner asks after a command, no longer leaves the game half moved on. The error is still thrown, and the state, the log and undo stay as they were. `load` answers a save the game can't show with a reason, and play goes on.

  Fixed: a listener that sends a command, or throws, no longer upsets the others. Every `runner.subscribe` listener gets every snapshot in order, so a UI that keeps the one it's handed no longer shows an older state.

- [#108](https://github.com/IFLoom/ifloom/pull/108) [`a592acb`](https://github.com/IFLoom/ifloom/commit/a592acb4d0a049c1aae95b0851abd0cc91abdebe) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `ifloom shapes` writes a plugin's `shapes` from its TypeScript types, so saves and mods are checked against your own plugin's state, data lists and traits too. A plugin made from the template runs it before each build.

- [#113](https://github.com/IFLoom/ifloom/pull/113) [`8c3cd39`](https://github.com/IFLoom/ifloom/commit/8c3cd39096fc00ee736831a2455666280130f3a4) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: the content checker reads the `{{tokens}}` in the label of a choice, an action, a reply or a minigame, an entity's name and description, a notice and a checkpoint's name, as it does in prose. A misspelt one there printed nothing, and nothing said why. It also warns there about a token that may be unset and has no words to show instead. A plugin has the same check for its own fields with the new reference `{ tokens: words }`.

- [#109](https://github.com/IFLoom/ifloom/pull/109) [`adb06f0`](https://github.com/IFLoom/ifloom/commit/adb06f0d8421d4b1cbebacb4044be65998fbdd88) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: `withTrait` no longer slows down with the square of the number of entities, so a game with thousands of them asks who has a trait in under a millisecond.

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
