# @ifloom/plugin-debug

## 0.4.0

### Minor Changes

- Changed: `@ifloom/plugin-debug` needs `@ifloom/engine` 0.4.0.

### Patch Changes

- Updated dependencies [[`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6), [`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6)]:
  - @ifloom/engine@0.4.0
  - @ifloom/react@0.4.0

## 0.3.0

### Minor Changes

- [#73](https://github.com/IFLoom/ifloom/pull/73) [`6a691f8`](https://github.com/IFLoom/ifloom/commit/6a691f8f941dacae408c911f0f311f1c04da5969) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: the calendar counts days from 1 everywhere, as the player reads them. `calendar.day`, `calendar.before`, `calendar.after`, `calendar/set`, the `start` option, the `calendar/now` query and `debug/time` used to count from 0, while the `calendar/day` value counted from 1. Add 1 to each day your content and rules write: `calendar.day({ gte: 6 })` is now `calendar.day({ gte: 7 })`. Weekdays still count from 0. Saves, command logs and packs that record the calendar's version are carried forward, and the content checker reports a day before 1.

### Patch Changes

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `ifloom replay <file>` plays a tester's file back against the game, prints the last screens and says where it stops. The debug card's Log tab has buttons that copy that file and save it.
- Updated dependencies [[`5cf1a77`](https://github.com/IFLoom/ifloom/commit/5cf1a77cec65ede5970ae8b9527ac9d5b15497eb), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`5cf1a77`](https://github.com/IFLoom/ifloom/commit/5cf1a77cec65ede5970ae8b9527ac9d5b15497eb), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`2bd02e2`](https://github.com/IFLoom/ifloom/commit/2bd02e2ba337c4433286214d87e136200d1c779c), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc)]:
  - @ifloom/react@0.3.0
  - @ifloom/engine@0.3.0

## 0.2.0

### Minor Changes

- [#21](https://github.com/IFLoom/ifloom/pull/21) [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: holding left the engine (ADR 0016). A devices section's `things` is `{ of, where? }`, `where` a condition with `'$'` as each thing, such as `{ owned: '$' }`. A generators template runs `effects` after it creates, such as `[{ receive: '$' }]`, in place of `at`. Debug's `held` sets a thing's count through `receive` and `release`, and shows only in a game with a plugin that keeps things.

### Patch Changes

- [#18](https://github.com/IFLoom/ifloom/pull/18) [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: `PartnerQueries` from `@ifloom/engine/plugin`, so the engine no longer names any plugin. A plugin of your own that asks a first-party plugin's query without importing it gives the answer's type, as in `query<{ day: number }>('calendar/now')`. A game that imports the calendar, places or the cast still reads their queries typed.

- [#19](https://github.com/IFLoom/ifloom/pull/19) [`7d00d9f`](https://github.com/IFLoom/ifloom/commit/7d00d9f0a8a4c4931aa40fbde0bd2d1b5ade0a13) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: every upgrade step for saves, packs and command logs from before this release. `SAVE_VERSION` and `SCHEMA` start again at 1, and each first-party plugin's state, content and command versions are 1 with no migrations. A save, pack or log from an earlier release is refused instead of carried forward. The machinery stays: the engine's step tables, a plugin's `migrations`, `contentMigrations` and `commandMigrations`, and the game's own `rules.migrations` work as before. `ContentTools.effects` and `PackContext`'s `entities` and `you`, which only the removed steps used, are gone, and a pack that records no version for a plugin is read as written for the plugin's current version.

- [#17](https://github.com/IFLoom/ifloom/pull/17) [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: every library package declares `sideEffects` (`false`, and only its CSS for `@ifloom/react`), so a bundler drops the modules a game never uses. Importing `@ifloom/react/styles.css` and the themes is kept.
- Updated dependencies [[`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67), [`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67), [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`7d00d9f`](https://github.com/IFLoom/ifloom/commit/7d00d9f0a8a4c4931aa40fbde0bd2d1b5ade0a13), [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5), [`2bf9e78`](https://github.com/IFLoom/ifloom/commit/2bf9e7801ab43a3d072be092aa46f855bd78cde0), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429)]:
  - @ifloom/engine@0.2.0
  - @ifloom/react@0.2.0
