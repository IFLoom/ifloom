# @ifloom/plugin-calendar

## 0.4.0

### Minor Changes

- Changed: `@ifloom/plugin-calendar` needs `@ifloom/engine` 0.4.0.

### Patch Changes

- Updated dependencies [[`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6), [`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6)]:
  - @ifloom/engine@0.4.0
  - @ifloom/react@0.4.0

## 0.3.0

### Minor Changes

- [#73](https://github.com/IFLoom/ifloom/pull/73) [`6a691f8`](https://github.com/IFLoom/ifloom/commit/6a691f8f941dacae408c911f0f311f1c04da5969) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: the calendar counts days from 1 everywhere, as the player reads them. `calendar.day`, `calendar.before`, `calendar.after`, `calendar/set`, the `start` option, the `calendar/now` query and `debug/time` used to count from 0, while the `calendar/day` value counted from 1. Add 1 to each day your content and rules write: `calendar.day({ gte: 6 })` is now `calendar.day({ gte: 7 })`. Weekdays still count from 0. Saves, command logs and packs that record the calendar's version are carried forward, and the content checker reports a day before 1.

### Patch Changes

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`af24180`](https://github.com/IFLoom/ifloom/commit/af24180c2bcfc0598ce700af4d016a795257fdc4) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `calendar/moment` value, the whole clock as one number, to keep a deadline set during play and compare the clock with it. The `day` of `calendar/before` and `calendar/after` takes an amount, such as `{ kv: 'backOn' }`.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a plugin's or the game's `price` is asked with `{ command, effects }`, as `guard` is, so it can tell one button from another. Change `price: (state, effects) => …` to `price: (state, { effects }) => …`.
- Updated dependencies [[`5cf1a77`](https://github.com/IFLoom/ifloom/commit/5cf1a77cec65ede5970ae8b9527ac9d5b15497eb), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`5cf1a77`](https://github.com/IFLoom/ifloom/commit/5cf1a77cec65ede5970ae8b9527ac9d5b15497eb), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`2bd02e2`](https://github.com/IFLoom/ifloom/commit/2bd02e2ba337c4433286214d87e136200d1c779c), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc)]:
  - @ifloom/react@0.3.0
  - @ifloom/engine@0.3.0

## 0.2.1

### Patch Changes

- [#45](https://github.com/IFLoom/ifloom/pull/45) [`9333045`](https://github.com/IFLoom/ifloom/commit/93330456d6b31b6ebb55eb72658de96e600ddf92) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `calendar/before` and `calendar/after` conditions compare the clock with a moment, a day and a period together: `calendar.before(1, 'evening')` holds until day 1's evening, and `calendar.after(1, 'evening')` from then on. And the `calendar/wake` effect, `calendar.wake()`, which a choice runs to send the player to bed: it passes time to the next day's waking period as the sleep command does, priced `until tomorrow morning`.

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`5717ef9`](https://github.com/IFLoom/ifloom/commit/5717ef9206a2a19a2dc736da3535300beacf589e) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `calendar/until` effect, `calendar.until('evening')`, passes time until it's that period, and none if it already is, priced `until evening` on a button. The content checker reports a period the calendar doesn't have.
- Updated dependencies [[`116900d`](https://github.com/IFLoom/ifloom/commit/116900d98119ed3a70547a301432ac04f317159e), [`116900d`](https://github.com/IFLoom/ifloom/commit/116900d98119ed3a70547a301432ac04f317159e), [`e31c85d`](https://github.com/IFLoom/ifloom/commit/e31c85dc231e9aead29092e0c10f57f2fab6383c), [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2), [`3b7597b`](https://github.com/IFLoom/ifloom/commit/3b7597b339010e4b01d27c0ab5449936355b1233), [`4f0e168`](https://github.com/IFLoom/ifloom/commit/4f0e168c68a4e79f3928a999589e2fa575ef353f), [`3246d17`](https://github.com/IFLoom/ifloom/commit/3246d17a2846f0c16c93bdcddec297e702986ecb), [`688efe8`](https://github.com/IFLoom/ifloom/commit/688efe8a6769ab1e311415825bc188c38601369a), [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2), [`2a34094`](https://github.com/IFLoom/ifloom/commit/2a34094e8edb8216e908b7a92e74113b1b93f987), [`c7a7416`](https://github.com/IFLoom/ifloom/commit/c7a74168de0249d31cba30de0de6493af9323bfe)]:
  - @ifloom/react@0.2.1
  - @ifloom/engine@0.2.1

## 0.2.0

### Minor Changes

- Changed: `@ifloom/plugin-calendar` needs `@ifloom/engine` 0.2.0 and `@ifloom/react` 0.2.0.

### Patch Changes

- [#18](https://github.com/IFLoom/ifloom/pull/18) [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: the calendar declares `calendar/now`, `calendar/periods` and `calendar/bedtime`, and places declares `places/here`, `places/holder` and `places/known`, in their own query registries, so a game that imports one reads its queries typed.

- [#19](https://github.com/IFLoom/ifloom/pull/19) [`7d00d9f`](https://github.com/IFLoom/ifloom/commit/7d00d9f0a8a4c4931aa40fbde0bd2d1b5ade0a13) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: every upgrade step for saves, packs and command logs from before this release. `SAVE_VERSION` and `SCHEMA` start again at 1, and each first-party plugin's state, content and command versions are 1 with no migrations. A save, pack or log from an earlier release is refused instead of carried forward. The machinery stays: the engine's step tables, a plugin's `migrations`, `contentMigrations` and `commandMigrations`, and the game's own `rules.migrations` work as before. `ContentTools.effects` and `PackContext`'s `entities` and `you`, which only the removed steps used, are gone, and a pack that records no version for a plugin is read as written for the plugin's current version.

- [#17](https://github.com/IFLoom/ifloom/pull/17) [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: every library package declares `sideEffects` (`false`, and only its CSS for `@ifloom/react`), so a bundler drops the modules a game never uses. Importing `@ifloom/react/styles.css` and the themes is kept.
- Updated dependencies [[`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67), [`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67), [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`7d00d9f`](https://github.com/IFLoom/ifloom/commit/7d00d9f0a8a4c4931aa40fbde0bd2d1b5ade0a13), [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5), [`2bf9e78`](https://github.com/IFLoom/ifloom/commit/2bf9e7801ab43a3d072be092aa46f855bd78cde0), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429)]:
  - @ifloom/engine@0.2.0
  - @ifloom/react@0.2.0
