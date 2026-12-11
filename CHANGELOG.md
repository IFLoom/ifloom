# Changelog

Every change you'd notice as someone making a game with IFLoom is listed here, newest first, a section for each release. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

From 0.1.2, each package has its own version, and a release publishes only the packages that changed: its section names each version it published. Before that, every package shared one version. Each package's own changes are also in its `CHANGELOG.md`, on its npm page.

IFLoom is before 1.0, so nothing is a stable API yet: a new minor version of a package, such as 0.2.0, can change what the one before it offered.

## 2026-12-11

`@ifloom/cli` 0.2.1, `@ifloom/react` 0.2.1, `create-ifloom` 0.2.1, `ifloom` 0.2.1.

### Changed

- Newer dependencies. `@ifloom/react` needs the current Radix UI primitives, lucide-react 1.88 and tailwind-merge 3.7.3, and `@ifloom/cli` needs Vite 8.4.1 and vite-plugin-singlefile 2.3.4; a game that installs them gets these with no change to its code. (`@ifloom/react`, `@ifloom/cli`)
- Tests only: each @ifloom package's range is checked against its own version. No release.

## 2026-11-28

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
