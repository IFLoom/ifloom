# Changelog

Every change you'd notice as someone making a game with IFLoom is listed here, newest first, a section for each release. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

From 0.1.2, each package has its own version, and a release publishes only the packages that changed: its section is headed by the engine's version, when it has a new one, and names each version it published. Before that, every package shared one version. Each package's own changes are also in its `CHANGELOG.md`, on its npm page.

IFLoom is before 1.0, so nothing is a stable API yet: a new minor version of a package, such as 0.2.0, can change what the one before it offered.

## 2026-12-24

`@ifloom/cli` 0.4.1, `create-ifloom` 0.4.1, `ifloom` 0.4.1.

### Changed

- A new game's `AGENTS.md` sends a coding agent to the short list of docs pages first, and to the pages on scenes, a first story and testing, rather than to all the docs in one 3 MB file. (`@ifloom/cli`, `create-ifloom`)

## Engine 0.4.0 - 2026-12-24

`@ifloom/audio` 0.4.0, `@ifloom/browser` 0.4.0, `@ifloom/cli` 0.4.0, `@ifloom/engine` 0.4.0, `@ifloom/plugin-achievements` 0.4.0, `@ifloom/plugin-calendar` 0.4.0, `@ifloom/plugin-cast` 0.4.0, `@ifloom/plugin-debug` 0.4.0, `@ifloom/plugin-devices` 0.4.0, `@ifloom/plugin-feed` 0.4.0, `@ifloom/plugin-inventory` 0.4.0, `@ifloom/plugin-jobs` 0.4.0, `@ifloom/plugin-messages` 0.4.0, `@ifloom/plugin-places` 0.4.0, `@ifloom/plugin-quests` 0.4.0, `@ifloom/plugin-shop` 0.4.0, `@ifloom/plugin-statuses` 0.4.0, `@ifloom/plugin-unlocks` 0.4.0, `@ifloom/plugin-wardrobe` 0.4.0, `@ifloom/react` 0.4.0, `create-ifloom` 0.4.0, `ifloom` 0.4.0.

### Added

- `create` draws the fields of what it makes, so a park visitor with a name from a list needs no plugin. In its `with`, a name, a description, a stat or a kv key can be `{ pool }`, `{ random: [1, 3] }` or `{ join: [...] }`, and an `image` can be a pool in `media.pools`. `by` makes several, and pools of values go in the new `pools` key of your content. See [Pools and drawn fields](https://ifloom.dev/docs/reference/pools). (`@ifloom/engine`)

### Changed

- A new React or Next.js game starts with the `paper` theme when you don't name one with `--theme`. It used to get one at random. (`@ifloom/cli`, `create-ifloom`)
- These need `@ifloom/engine` 0.4.0, so each has a new version too: `@ifloom/audio`, `@ifloom/browser`, `@ifloom/cli`, `@ifloom/plugin-achievements`, `@ifloom/plugin-calendar`, `@ifloom/plugin-cast`, `@ifloom/plugin-debug`, `@ifloom/plugin-devices`, `@ifloom/plugin-feed`, `@ifloom/plugin-inventory`, `@ifloom/plugin-jobs`, `@ifloom/plugin-messages`, `@ifloom/plugin-places`, `@ifloom/plugin-quests`, `@ifloom/plugin-shop`, `@ifloom/plugin-statuses`, `@ifloom/plugin-unlocks`, `@ifloom/plugin-wardrobe`, `@ifloom/react`.

### Removed

- The generators plugin, `@ifloom/plugin-generators`, whose last version is for the engine's 0.3. `create` does its work now. Take `generators()` out of your plugins, move `data.generators.pools` to `pools`, keyed by id, and write each template as the `create` it stood for, with `random` for `between`: ```ts // Before: { id: 'visitor', of: 'visitor', name: { pool: 'first-names' }, kv: { laps: { between: [1, 3] } } } // and generators.generate('visitor', 2) const visitors = (by: number): EffectRef => ({   create: 'visitor',   by,   with: { name: { pool: 'first-names' }, kv: { laps: { random: [1, 3] } } }, }) ``` Entities already in a save keep their values. New ones draw different values from the same seed than the plugin did. (`@ifloom/engine`)

### Fixed

- A new game copied from an example with another `--theme` no longer keeps the example's own colours, which left The Letter unreadable in `terminal`. (`@ifloom/cli`, `create-ifloom`)

## Engine 0.3.0 - 2026-12-23

`@ifloom/audio` 0.3.0, `@ifloom/browser` 0.3.0, `@ifloom/cli` 0.3.0, `@ifloom/engine` 0.3.0, `@ifloom/plugin-achievements` 0.3.0, `@ifloom/plugin-calendar` 0.3.0, `@ifloom/plugin-cast` 0.3.0, `@ifloom/plugin-debug` 0.3.0, `@ifloom/plugin-devices` 0.3.0, `@ifloom/plugin-feed` 0.3.0, `@ifloom/plugin-generators` 0.3.0, `@ifloom/plugin-inventory` 0.3.0, `@ifloom/plugin-jobs` 0.3.0, `@ifloom/plugin-messages` 0.3.0, `@ifloom/plugin-places` 0.3.0, `@ifloom/plugin-quests` 0.3.0, `@ifloom/plugin-shop` 0.3.0, `@ifloom/plugin-statuses` 0.3.0, `@ifloom/plugin-unlocks` 0.3.0, `@ifloom/plugin-wardrobe` 0.3.0, `@ifloom/react` 0.3.0, `create-ifloom` 0.3.0, `ifloom` 0.3.0.

### Added

- The `group` hint on an action, `ui: { group: 'food' }`, lists the room's actions under a heading for each group. The string `ui.group.food` gives the heading its words. (`@ifloom/react`)
- The `calendar/moment` value, the whole clock as one number, to keep a deadline set during play and compare the clock with it. The `day` of `calendar/before` and `calendar/after` takes an amount, such as `{ kv: 'backOn' }`. (`@ifloom/plugin-calendar`)
- The `cases` effect, `{ cases: [{ when, effects }, { effects }] }`, which runs the effects of the first case that holds. A button's price, guards and locks see the effects of that case, and the content checker reads every case. (`@ifloom/engine`)
- `checkpoints` in content, moments in the story the runner saves at by itself, each in a slot of its own, and the `load` command that goes back to one from a choice, such as a "Try again" after losing. `runner.load` now waits for the saves queued before it. (`@ifloom/engine`, `@ifloom/cli`)
- The `idle` condition, `{ idle: true }`, which holds while no scene is open and no minigame runs. A trigger that opens a scene asks it to wait for a quiet moment. (`@ifloom/engine`)
- `ifloom replay <file>` plays a tester's file back against the game, prints the last screens and says where it stops. The debug card's Log tab has buttons that copy that file and save it. (`@ifloom/cli`, `@ifloom/plugin-debug`)
- `keepLog` on `createRunner` keeps the command log in each save, so a loaded game goes on with it. `runner.exportPlay()` returns the game in play as the text of a save file with its log, and `replay` takes a function that hears about each command as it's played. (`@ifloom/engine`)
- The `kv` effect takes `upTo` and `downTo` with `by`, as the `stat` effect does: `{ kv: 'heat', by: -1, downTo: 0 }`. Its `to` takes an amount written as an object, `{ kv: 'bestScore', to: { kv: 'score' } }`. Text in `to` is still the text itself. (`@ifloom/engine`)
- Three things a minigame's states can say. A state in a transition's `to` takes a `when`, so a draw leaves out the ones that don't hold, and `otherwise` names where it goes when none does. An `on` entry takes `blocked`, as a choice does, so an input shows greyed out with its reason (`disabled` on the input in `view.minigame.inputs`). A state takes `ui` hints, in `view.minigame.ui`, typed by `MinigameUi`; the React UI reads `tone` there. (`@ifloom/engine`, `@ifloom/react`, `@ifloom/cli`)
- A `timeout` on `Notices` takes each notice off the page once the player has had time to read it. It's off unless you set it, waits while the notices are pointed at or focused, and leaves the notice unseen in the game. (`@ifloom/react`)
- A storylet draw takes an `order`. `{ scene: { from: 'ava.chat', order: 'shuffle' } }` goes through the whole set before any scene comes round again, never the same one twice running, and `order: 'once'` leaves out each scene the player has seen. The `drawable` condition takes the same `order`. The state has a new field, `dealt`, which older saves load without any. (`@ifloom/engine`)
- A person's talk option can draw its scene from a storylet set, `scene: { from: 'sam.chat' }`, and can be refused with a reason of its own in `blocked`, such as "Sam is asleep." (`@ifloom/plugin-cast`)
- The `wardrobe/wear` and `wardrobe/takeOff` effects, so a scene, a trigger or a rule can change what anyone is wearing. The commands of the same names list them as their effects, so a lock by `effect`, a guard or a price sees a change of clothes. (`@ifloom/plugin-wardrobe`)

### Changed

- The calendar counts days from 1 everywhere, as the player reads them. `calendar.day`, `calendar.before`, `calendar.after`, `calendar/set`, the `start` option, the `calendar/now` query and `debug/time` used to count from 0, while the `calendar/day` value counted from 1. Add 1 to each day your content and rules write: `calendar.day({ gte: 6 })` is now `calendar.day({ gte: 7 })`. Weekdays still count from 0. Saves, command logs and packs that record the calendar's version are carried forward, and the content checker reports a day before 1. (`@ifloom/plugin-calendar`, `@ifloom/plugin-debug`)
- A plugin's or the game's `price` is asked with `{ command, effects }`, as `guard` is, so it can tell one button from another. Change `price: (state, effects) => …` to `price: (state, { effects }) => …`. (`@ifloom/engine`, `@ifloom/plugin-calendar`)
- These need `@ifloom/engine` 0.3.0, so each has a new version too: `@ifloom/audio`, `@ifloom/browser`, `@ifloom/cli`, `@ifloom/plugin-achievements`, `@ifloom/plugin-cast`, `@ifloom/plugin-devices`, `@ifloom/plugin-feed`, `@ifloom/plugin-generators`, `@ifloom/plugin-inventory`, `@ifloom/plugin-jobs`, `@ifloom/plugin-messages`, `@ifloom/plugin-places`, `@ifloom/plugin-quests`, `@ifloom/plugin-shop`, `@ifloom/plugin-unlocks`, `@ifloom/plugin-wardrobe`, `@ifloom/react`.

### Fixed

- A `variants` block in a room, such as a location's body, deals its next line when the player comes back to the room or a turn ends in it. It used to show one line all turn, and `order` never got past the first. The words stay the same while the player is in the room. (`@ifloom/engine`)
- A status applied as a turn ends, from the game's `onTurn` or another status's `turn` effects, lasts the turn that is starting. A `turns: 1` status used to be gone before the player saw it, so if you wrote `turns: 2` to get round that, write 1. A saved stack now keeps the turn it `ends` at rather than the turns `left`, and older saves are carried forward. (`@ifloom/plugin-statuses`)
- Undo after closing a notice takes back the last choice, where it only brought the notice back. Closing a notice is no longer an undo step. (`@ifloom/engine`)

## Engine 0.2.1 - 2026-12-20

`@ifloom/browser` 0.2.1, `@ifloom/cli` 0.2.1, `@ifloom/engine` 0.2.1, `@ifloom/plugin-achievements` 0.2.1, `@ifloom/plugin-calendar` 0.2.1, `@ifloom/plugin-cast` 0.2.1, `@ifloom/plugin-places` 0.2.1, `@ifloom/plugin-statuses` 0.2.1, `@ifloom/plugin-wardrobe` 0.2.1, `@ifloom/react` 0.2.1, `create-ifloom` 0.2.1, `ifloom` 0.2.1.

### Added

- A New Game+ carries the achievements earned before, and the `achievements/carried` condition (`achievements.carried('regular')`) holds for each one, so a second run can give a perk for what the first earned. The save keeps them in `AchievementsState.carried`. (`@ifloom/plugin-achievements`)
- The `calendar/before` and `calendar/after` conditions compare the clock with a moment, a day and a period together: `calendar.before(1, 'evening')` holds until day 1's evening, and `calendar.after(1, 'evening')` from then on. And the `calendar/wake` effect, `calendar.wake()`, which a choice runs to send the player to bed: it passes time to the next day's waking period as the sleep command does, priced `until tomorrow morning`. (`@ifloom/plugin-calendar`)
- The `calendar/until` effect, `calendar.until('evening')`, passes time until it's that period, and none if it already is, priced `until evening` on a button. The content checker reports a period the calendar doesn't have. (`@ifloom/plugin-calendar`)
- `HERE`, a location that keeps a character with the player. A `home: HERE`, or a schedule entry `{ location: HERE, when }`, puts them wherever the player is, among the people here with their Talk button, such as a friend travelling along. (`@ifloom/plugin-cast`)
- `once: true` on a talk option, a conversation that happens once: once its scene has been seen the option is passed over, so the next one opens, and with none left Talk is refused as `{name} has nothing to say just now.` A conversation that raises a stat can no longer be had again and again. (`@ifloom/plugin-cast`)
- `startClock(runner, { pace })` runs the game's timers and minigames at a share of real time, `0.5` for half speed and `0` to stop them, read at each tick when it's a function. The React UI's `ui.settings.pace` names a ui choice setting of numbers it reads it from, so a game can offer a timer-speed setting for players who need longer. The showcase has one. (`@ifloom/browser`, `@ifloom/react`)
- A scene's choice in the view names the decision it's offered at, `choice.decision`, and the React UI's choice buttons carry it as `data-decision`, so the moves partway through a scene can look different from the choices that end it. The React UI also reads a `ui.tone` hint on a scene, a choice or a block, a word of the game's own rendered as `data-tone` for its CSS. (`@ifloom/engine`, `@ifloom/react`)
- The `drawable` condition, `{ drawable: 'cafe' }`, holds while a `{ scene: { from: 'cafe' } }` draw would find a scene, so an action that draws from a set can be offered, or refused with `blocked`, only while something is left to draw. (`@ifloom/engine`)
- The `newGame` command takes `carry: true`, so an ending's choice can start a New Game+ itself: `{ type: 'newGame', carry: true }` carries what `carryOver` lists from the state the choice was chosen in, as `runner.newGame({ carry })` does. `apply` reports the state it carried from as `carry`. (`@ifloom/engine`)
- `scenesOf(game)` returns every scene the game has, so a test or a tool can walk each one, as `sceneOf(game, id)` finds one. (`@ifloom/engine`)
- `upTo` and `downTo` on the `stat` effect, which stop a change by `by` at a value: `{ stat: 'nerve', by: 2, upTo: 8 }` raises nerve by 2 but never past 8, and leaves a stat already past it alone. A choice's price counts only what a fall to `downTo` spends. (`@ifloom/engine`)
- `until` on a status, a condition that ends it early, every stack at once, checked after each command, such as `until: calendar.period('evening')` for a coffee that wears off by the evening in a game whose turn is a day. Its `end` effects run once per stack. (`@ifloom/plugin-statuses`)
- A new game from the `react`, `vanilla`, `vue`, `svelte` or `next` template ships with Vitest, an `npm test` script and one test, `tests/game.test.ts`, that plays a choice and checks the state and the view. `tsconfig.json` type-checks `tests/` too. (`@ifloom/cli`)
- `order` on a `variants` block deals its members in the order the set lists them, rather than from a rotation: `'sequence'` stays on the last, so a first-meeting line gives way to the usual one, `'cycle'` starts again, and `'once'` deals each once and then nothing. The content checker reports any other order. (`@ifloom/engine`)
- `modifiers` on the `wardrobe/wearable` trait change the player's stats while the player wears the thing, as a status's do, read and never written: `wardrobe.wearable('body', { modifiers: [{ stat: 'charm', add: 2 }] })`. (`@ifloom/plugin-wardrobe`)

### Changed

- The React UI's default layout, and the `react` and `next` templates' `src/layout.tsx`, place `<Changes />` after the scene, so a game that names stats in `changes.stats` shows what each choice moved without a layout of its own. `Changes` is now a polite live region that a screen reader reads out, visually hidden while it's empty. (`@ifloom/react`, `@ifloom/cli`)
- Newer dependencies. `@ifloom/react` needs the current Radix UI primitives, lucide-react 1.88 and tailwind-merge 3.7.3, and `@ifloom/cli` needs Vite 8.4.1 and vite-plugin-singlefile 2.3.4; a game that installs them gets these with no change to its code. (`@ifloom/react`, `@ifloom/cli`)
- `ifloom playtest`'s transcript writes what each command moved (`~ +30 coins`) and an open panel with its buttons, and the explorer presses each of a panel's buttons once a turn (never one that quits, sells, drops or gives away) and then closes it, so a run applies for jobs and buys from vendors. The metrics count only the entities the view lists, so a kind listed by a condition no longer counts the ones it hides. (`@ifloom/cli`)
- A price names a stat whose `format` is only a number, so a button that spends Energy formatted `{n}%` reads `15% Energy · until afternoon`, not `15% · until afternoon`. A format with words in it, such as `{n} coins`, reads as before. (`@ifloom/engine`)
- A scene's type is `SceneDef`, matching `PlaceDef`, `PersonDef` and the other `*Def` types, so `const scenes: SceneDef[]` types a list of scenes. `DataScene` is still exported as a deprecated alias and goes in the next minor release. (`@ifloom/engine`)
- A new game's `AGENTS.md` names the types content is written with, such as `SceneDef`. (`@ifloom/cli`)

### Fixed

- Walking to another location with `places/go` closes a panel left open, such as a vendor's counter or the wardrobe, so a UI that draws panels beside the story no longer shows one from the location the player left. A location's `arrive` can still open one. (`@ifloom/plugin-places`)
- `ifloom playtest`'s explorer plays a running minigame, pressing its live inputs in turn and waiting out its timer, where it used to stop the run; the transcript writes the minigame's state, inputs and numbers; and a minigame's own state counts in the check for going round in circles, so twelve hands of the same game are no longer taken for a loop. (`@ifloom/cli`)

## Engine 0.2.0 - 2026-11-28

`@ifloom/audio` 0.2.0, `@ifloom/browser` 0.2.0, `@ifloom/cli` 0.2.0, `@ifloom/engine` 0.2.0, `@ifloom/plugin-achievements` 0.2.0, `@ifloom/plugin-calendar` 0.2.0, `@ifloom/plugin-cast` 0.2.0, `@ifloom/plugin-debug` 0.2.0, `@ifloom/plugin-devices` 0.2.0, `@ifloom/plugin-feed` 0.2.0, `@ifloom/plugin-generators` 0.2.0, `@ifloom/plugin-inventory` 0.2.0, `@ifloom/plugin-jobs` 0.2.0, `@ifloom/plugin-messages` 0.2.0, `@ifloom/plugin-places` 0.2.0, `@ifloom/plugin-quests` 0.2.0, `@ifloom/plugin-shop` 0.2.0, `@ifloom/plugin-statuses` 0.2.0, `@ifloom/plugin-unlocks` 0.2.0, `@ifloom/plugin-wardrobe` 0.2.0, `@ifloom/react` 0.2.0, `create-ifloom` 0.2.0, `ifloom` 0.2.0.

### Added

- `credits` in content, groups of the people and sources a game thanks (the team, patrons, photographs, models), each credit with a `name` and an optional `role`, `description`, `href`, `licence` and `art`. Groups merge by id, so a mod can credit itself, and the checker reports a credit with no name or a link that isn't `http(s):` or `mailto:`. `creditsOf(game)` lists the groups that have credits. (`@ifloom/engine`)
- The `receive` and `release` effects and the `owned` condition, which hand things to the plugins that keep them in the order of the game's new `receivers` list, and do nothing in a game with none: `{ receive: 'clothing:shirt' }`, `{ release: 'food:coffee', by: 2 }`, `{ owned: 'food:coffee', gte: 1 }`. A plugin keeps things with its new `receiver`, and carries its state into a New Game+ with its new `carry`. A `create` runs its own `effects` with `'$'` as the new entity, such as `[{ receive: '$' }]`. `ownedCount`, `receiveThing`, `releaseThing`, `receiversOf`, `Someone`, `Played` and `resolveYou` (which replaces `resolveHolder`) are exported, and `everyEntity` and `hasEntity` from `@ifloom/engine/plugin`. `arg.holder()` is now `arg.someone()`. (`@ifloom/engine`)
- Splash cards, shown one after another as the game opens, before the gate and the title screen. With `pages` on, a game shows an animated "Powered by IFLoom" card, with a link to ifloom.dev, unless it sets `pages.splash`. List your own cards (`art`, `title`, `text` or a `component`, each with its `ms` and `transition`) in `splash.cards`, with `poweredByIFLoom()` among them where it should go, or set `splash: false` to show none. A click, Enter or Space skips a card, and Escape skips them all unless `skippable` is `false`. (`@ifloom/react`, `@ifloom/cli`)
- A `value` condition, which compares a plugin's or the game's value by name the way `kv` compares a key, with `is`, a range, or neither: `{ value: 'messages/unread', with: { channel: 'texts' }, gte: 1 }`. A value nobody declares never holds. (`@ifloom/engine`)

### Changed

- `CastContact` and `SenderView` are exported by the cast plugin, beside the `cast/portrait`, `cast/contacts` and `cast/sender` queries they answer, and no longer by `@ifloom/engine/plugin`. Import them from `@ifloom/plugin-cast`. (`@ifloom/plugin-cast`)
- The credits page renders the game's `credits` content in groups, with roles, descriptions, licences and pictures. `PagesOptions.credits` and the `Credit` type are removed: move each line into a group in your content's `credits`, such as `{ id: 'team', title: 'Team', credits: [{ name: 'Written by you' }] }`. (`@ifloom/react`)
- Holding left the engine (ADR 0016). A devices section's `things` is `{ of, where? }`, `where` a condition with `'$'` as each thing, such as `{ owned: '$' }`. A generators template runs `effects` after it creates, such as `[{ receive: '$' }]`, in place of `at`. Debug's `held` sets a thing's count through `receive` and `release`, and shows only in a game with a plugin that keeps things. (`@ifloom/plugin-devices`, `@ifloom/plugin-generators`, `@ifloom/plugin-debug`)
- The inventory keeps who holds what in its own state and receives things (ADR 0016). A thing starts held with `inventory.at('player')` or `inventory.at({ player: 2, 'place:larder': 6 })`. Added the `inventory/move` and `inventory/set` effects, the `inventory/count` value, `inventory({ carryOver })` for a New Game+, and `heldBy`, `heldCount`, `holderOf` and `canHold`, which were the engine's. A dropped thing lies where the player is through `places/put`. Its React UI draws its own sidebar section, with the words and parts the engine's core list had. (`@ifloom/plugin-inventory`)
- The calendar declares `calendar/now`, `calendar/periods` and `calendar/bedtime`, and places declares `places/here`, `places/holder` and `places/known`, in their own query registries, so a game that imports one reads its queries typed. (`@ifloom/plugin-calendar`, `@ifloom/plugin-places`)
- Places keeps what lies in each location in its own state (ADR 0016). A thing starts lying somewhere with `places.lies('kitchen')`, and `places.lies(at, { when, onFind, onPickUp })` hides it until a condition holds, runs `onFind` the first time it's found and `onPickUp` when it's taken. Picking up hands the thing over with `receive`. Added the `places/put` effect and `places({ onPickUp })`. Removed the `places/holder` query. (`@ifloom/plugin-places`)
- The `you` effect and `state.you` belong to the player feature, not holdings, and the checker reads its target as a `{ protagonist }` reference, with its own problems: `unknown protagonist "…"` and `"…" can't be played: its kind "…" isn't unique`. The holder reference no longer takes `protagonist`. (`@ifloom/engine`)
- Vendors hold nothing (ADR 0016). Buying hands the good over with `receive`, unless the good says `deliver: false` (a purchase that's only its `onBuy`, such as a flag) or names one plugin with `deliver: 'wardrobe'`. A good's `stock` is a number with `restock`, `'unlimited'` (the default) or `'once'`. Selling needs the player to own the thing and runs `release`. Added `onBuy` and `onSell` on a good, a vendor and game-wide in `shop({ … })`. (`@ifloom/plugin-shop`)
- The wardrobe keeps each body's clothes in its own state and receives things that are worn, so a bought shirt can be worn at once (ADR 0016). Clothes start owned with `wardrobe.owned('player')`. `wardrobe({ claims: false })` leaves clothes to be carried, and a body wears what it owns anywhere. Added `onWear` and `onTakeOff` on a wearable (`wardrobe.wearable(slot, { onWear, onTakeOff })`) and game-wide in `wardrobe({ … })`, the `wardrobe/add`, `wardrobe/remove`, `wardrobe/store` and `wardrobe/takeOut` effects and the `wardrobe/owns` value. Anything whose owned total drops to 0 is taken off. (`@ifloom/plugin-wardrobe`)
- These need `@ifloom/engine` 0.2.0, so each has a new version too: `@ifloom/audio`, `@ifloom/browser`, `@ifloom/cli`.
- These need `@ifloom/engine` 0.2.0 and `@ifloom/react` 0.2.0, so each has a new version too: `@ifloom/plugin-achievements`, `@ifloom/plugin-calendar`, `@ifloom/plugin-feed`, `@ifloom/plugin-jobs`, `@ifloom/plugin-messages`, `@ifloom/plugin-quests`, `@ifloom/plugin-statuses`, `@ifloom/plugin-unlocks`.

### Removed

- `PartnerQueries` from `@ifloom/engine/plugin`, so the engine no longer names any plugin. A plugin of your own that asks a first-party plugin's query without importing it gives the answer's type, as in `query<{ day: number }>('calendar/now')`. A game that imports the calendar, places or the cast still reads their queries typed. (`@ifloom/engine`, `@ifloom/plugin-shop`, `@ifloom/plugin-jobs`, `@ifloom/plugin-messages`, `@ifloom/plugin-feed`, `@ifloom/plugin-devices`, `@ifloom/plugin-inventory`, `@ifloom/plugin-wardrobe`, `@ifloom/plugin-debug`, `@ifloom/cli`)
- Holding is no longer the engine's (ADR 0016). `state.held`, `view.held`, an entity's `at`, the `entity` and `move` effects, `at` and ranges on the `entity` condition, `at` on a `Select` and `units` on `count`, `create`'s `at`, `carryOver.held`, and the exports `give`, `take`, `move`, `holding`, `heldBy`, `heldCount`, `holderOf`, `canHold`, `Holder`, `Placement` and `HeldView` are gone. A game keeps things in kv keys, or with a plugin that keeps them, such as the inventory or the wardrobe. (`@ifloom/engine`)
- The core `Inventory` component, its panel, its `inventory` and `thing*` parts, its `inventory` and `heldCount` words and its `DefaultLayout` section. The inventory plugin's React UI draws what the player carries. The templates no longer draw the core list. (`@ifloom/react`, `@ifloom/cli`)
- Every upgrade step for saves, packs and command logs from before this release. `SAVE_VERSION` and `SCHEMA` start again at 1, and each first-party plugin's state, content and command versions are 1 with no migrations. A save, pack or log from an earlier release is refused instead of carried forward. The machinery stays: the engine's step tables, a plugin's `migrations`, `contentMigrations` and `commandMigrations`, and the game's own `rules.migrations` work as before. `ContentTools.effects` and `PackContext`'s `entities` and `you`, which only the removed steps used, are gone, and a pack that records no version for a plugin is read as written for the plugin's current version. (`@ifloom/engine`, `@ifloom/plugin-achievements`, `@ifloom/plugin-calendar`, `@ifloom/plugin-cast`, `@ifloom/plugin-debug`, `@ifloom/plugin-devices`, `@ifloom/plugin-feed`, `@ifloom/plugin-generators`, `@ifloom/plugin-inventory`, `@ifloom/plugin-jobs`, `@ifloom/plugin-messages`, `@ifloom/plugin-places`, `@ifloom/plugin-quests`, `@ifloom/plugin-shop`, `@ifloom/plugin-statuses`, `@ifloom/plugin-unlocks`, `@ifloom/plugin-wardrobe`)

### Fixed

- Every library package declares `sideEffects` (`false`, and only its CSS for `@ifloom/react`), so a bundler drops the modules a game never uses. Importing `@ifloom/react/styles.css` and the themes is kept. (`@ifloom/engine`, `@ifloom/browser`, `@ifloom/audio`, `@ifloom/react`, `@ifloom/plugin-achievements`, `@ifloom/plugin-calendar`, `@ifloom/plugin-cast`, `@ifloom/plugin-debug`, `@ifloom/plugin-devices`, `@ifloom/plugin-feed`, `@ifloom/plugin-generators`, `@ifloom/plugin-inventory`, `@ifloom/plugin-jobs`, `@ifloom/plugin-messages`, `@ifloom/plugin-places`, `@ifloom/plugin-quests`, `@ifloom/plugin-shop`, `@ifloom/plugin-statuses`, `@ifloom/plugin-unlocks`, `@ifloom/plugin-wardrobe`)

## [0.1.2] - 2026-11-25

### Added

- The game's own calls can be declared and typed, as a plugin's are. Declare them with `defineCalls('game', …)` and pass the rules through the new [`defineRules`](/docs/reference/custom#definerules) (from `@ifloom/engine/plugin`): each condition, effect, macro and command gets its arguments typed, in place of `unknown`, and the checker reports a `game/` call that leaves an argument out, misspells one or gives the wrong type. `GameRules` takes `calls`. [Typed calls](/docs/reference/custom#typed-calls) shows it, with the registries that type content's calls.
- [`ifloom dev`](/docs/reference/cli#ifloom-dev) takes Vite's `--port <n>`, `--host [address]` and `--open`, and says which flags it ignores. It ignored every flag before, so `--port 5199` silently ran on 5173.
- A shift that pays raises a notice, `Paid 12 coins at Weekend help`, with the pay of the rank it was worked at, as a promotion or a firing does. Reword the [`jobs/paid`](/docs/reference/plugins/jobs#strings) string to `''` for none.
- Named levels: a stat's [`levels`](/docs/reference/stats#statlevels) take `names`, one for each level from 0, such as `['Couch potato', 'Jogger', 'Runner']`. The view gives the current one as `level.name`, the React UI's stat list shows it in place of "Level 2", a level notice names it as `{name}`, and a translation can reword them. The checker reports names that aren't one per level.
- A location's picture is shown in the room. A [`RoomScene`](/docs/reference/plugin-views#roomscene) takes an `image`, which the view gives as `view.scene.image`, and the places plugin passes the location entity's `image`, so the React UI shows it above the words as a banner. Before, a location's `image` was only on its exits and its card.
- A portrait beside every spoken line. Each `say` beat in the view carries its speaker's picture as `image`: the speaker entity's, or for the player's own lines the new content key [`player`](/docs/reference/content#content), `player: { image: 'people/you.png' }`. The React UI shows it beside the line whenever there is one, in the `line` and `line-portrait` parts, and `ui: { portraits: false }` on the game or a scene leaves them out. Before, only a scene's single `speaker` had a picture, in the header.

### Changed

- `ifloom playtest`'s transcript writes each spoken line under who says it, as `Ava: "Morning."`, from a `say()` block or an `@id:` line, which it left without a speaker or printed as written. A picture or a video shows as a `[picture: …]` note.
- The [Twine phrasebook](/docs/reference/twine-phrasebook#a-speech-macro-and-portraits) has an entry for a speech macro: a spoken line under an entity, with the entity's picture as its portrait and `player.image` for the player's.

### Fixed

- A [notice](/docs/reference/notices)'s title fills its [tokens](/docs/reference/prose#tokens) as it's shown, as its `text` does and as the docs said: `{ notify: 'Now {{rank}}' }` showed the braces.
- A plugin's call put where another kind belongs no longer compiles: a command's helper such as `wardrobe.wear('clothing:scarf')` in `effects`, a condition in `effects`, or an effect as a `command`. A name declared as one kind of call was let through as an undeclared one of another, so only `ifloom check` caught it. A name no plugin declares still type-checks loosely. [Dress the player](/docs/how-to/dress-the-player) shows a choice sending `wardrobe.wear()` as its `command`.
- A `jump()` written in a choice's `then` instead of its `effects` is reported for what it is. It's the same object as `point()`, so the checker said only `two points share the id "ask"`; now it names the choice and says to put `jump('ask')` in the choice's `effects`. The [Twine phrasebook](/docs/reference/twine-phrasebook#passages-and-links) and the [flows reference](/docs/reference/flows#jump) say so too.

## [0.1.1] - 2026-11-24

### Fixed

- A game made with `yarn create ifloom` from the `react`, `next`, `novel`, `cafe` or `town` template builds. Yarn doesn't install the packages the React UI needs beside it, `@ifloom/audio` and `@ifloom/browser`, as npm and pnpm do, so those templates and the `plugin` template now list them. [Set up the React UI](/docs/how-to/react/set-up-the-react-ui) and [Build with Next](/docs/how-to/build-with-next) install them too.
