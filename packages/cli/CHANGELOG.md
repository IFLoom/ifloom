# @ifloom/cli

## 0.6.0

### Minor Changes

- [#125](https://github.com/IFLoom/ifloom/pull/125) [`296b913`](https://github.com/IFLoom/ifloom/commit/296b913aaadbad4ab60207882fab8ef56414ce1a) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `ifloom playtest --runs 100` plays the game many times and prints the lowest, middle and highest of each number at a few turns, how many runs finished and in which scene. Name the numbers in the game module's `metrics`, such as `{ till: 'coins', team: { count: 'staff' } }`. `--from` starts from a probe, or from `all` of them, and `--json` writes every number to a file.

- [#125](https://github.com/IFLoom/ifloom/pull/125) [`296b913`](https://github.com/IFLoom/ifloom/commit/296b913aaadbad4ab60207882fab8ef56414ce1a) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a game module's `policy` is now a function that makes the policy, called afresh for each run: write `policy: () => brave` where you had `policy: brave`, and `policy: explorer` where you had `policy: explorer()`.

### Patch Changes

- [#120](https://github.com/IFLoom/ifloom/pull/120) [`adbc33a`](https://github.com/IFLoom/ifloom/commit/adbc33a43987880738856939daaa6d1aaab2e825) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `ifloom playtest` writes the actions on each entity in its transcript and tries them.

- [#125](https://github.com/IFLoom/ifloom/pull/125) [`296b913`](https://github.com/IFLoom/ifloom/commit/296b913aaadbad4ab60207882fab8ef56414ce1a) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a playtest's numbers show a derived stat's worked-out value. It was always its start, or 0.

- [#131](https://github.com/IFLoom/ifloom/pull/131) [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a playtest's numbers for a turn are what the turn left, with what its last command and its end did. They were a command behind, so the last turn's result was never in them. `--from` with no name is refused, where it played from the start.
- Updated dependencies [[`adbc33a`](https://github.com/IFLoom/ifloom/commit/adbc33a43987880738856939daaa6d1aaab2e825), [`296b913`](https://github.com/IFLoom/ifloom/commit/296b913aaadbad4ab60207882fab8ef56414ce1a), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`21825d5`](https://github.com/IFLoom/ifloom/commit/21825d5913ee66e9a5c51b1ac011b3583f798ff2), [`e1c9b0a`](https://github.com/IFLoom/ifloom/commit/e1c9b0ac3cb2b9a3ea925554a888cdfa7d628546), [`7747929`](https://github.com/IFLoom/ifloom/commit/77479296c642b529a0b2aba94a3355a6d14e855e), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`511382f`](https://github.com/IFLoom/ifloom/commit/511382fff426993baac8701404a02b3f40207c95), [`2151d04`](https://github.com/IFLoom/ifloom/commit/2151d0431b5bf21feee0b6e32c27ee74b2d8432d), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`dcac77e`](https://github.com/IFLoom/ifloom/commit/dcac77e886f1d45a14afb100e01d5e76ebe3c249), [`efe56a9`](https://github.com/IFLoom/ifloom/commit/efe56a98e0db3e22cb7fc70ad445fd597ac741c7), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`a98f31a`](https://github.com/IFLoom/ifloom/commit/a98f31a1d4c1b4a29b5c52c4f2482fe24a8a5b21), [`da983ea`](https://github.com/IFLoom/ifloom/commit/da983ea773c269429783f47304ecc682846e1338), [`d63f69e`](https://github.com/IFLoom/ifloom/commit/d63f69e441f289b18dd261f0be62283b39cab8fb), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`c502d72`](https://github.com/IFLoom/ifloom/commit/c502d722de4d2805139661fac6bc38d863137307)]:
  - @ifloom/engine@0.6.0

## 0.5.0

### Minor Changes

- Changed: `@ifloom/cli` needs `@ifloom/engine` 0.5.0.

### Patch Changes

- [#107](https://github.com/IFLoom/ifloom/pull/107) [`d68ac12`](https://github.com/IFLoom/ifloom/commit/d68ac12854c205d639c66a4a0ecdcae5b571b142) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a mod with a mistake in it no longer stops the game from starting. `loadGame` leaves it out whole, with a problem that says where the mistake is, such as `left out, because scenes[garden].body needs a list`.

  Added: a mod is checked as the player adds it, so they're told straight away what's wrong. Pass `game.plugins` to `add` or `readMod` to check what belongs to plugins too, as the React UI does. A plugin's `shapes` can describe its data lists and traits as well as its state.

  Changed: `game.packs` lists only the packs that loaded, without any that were left out.

- [#108](https://github.com/IFLoom/ifloom/pull/108) [`a592acb`](https://github.com/IFLoom/ifloom/commit/a592acb4d0a049c1aae95b0851abd0cc91abdebe) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `ifloom shapes` writes a plugin's `shapes` from its TypeScript types, so saves and mods are checked against your own plugin's state, data lists and traits too. A plugin made from the template runs it before each build.
- Updated dependencies [[`9038b68`](https://github.com/IFLoom/ifloom/commit/9038b68ae612f1045cb5e2227d78b49f16ee7238), [`e62c8ec`](https://github.com/IFLoom/ifloom/commit/e62c8ece473824fec92fabda062e4435e491bbb2), [`d68ac12`](https://github.com/IFLoom/ifloom/commit/d68ac12854c205d639c66a4a0ecdcae5b571b142), [`b3742d0`](https://github.com/IFLoom/ifloom/commit/b3742d08801b3bf2941304f378b0228888f8d551), [`b553c11`](https://github.com/IFLoom/ifloom/commit/b553c114beced7e7c71f35e8523814075fcc621f), [`9d9f4af`](https://github.com/IFLoom/ifloom/commit/9d9f4af42592f14e4ce2b763332bc067d33e0429), [`9038b68`](https://github.com/IFLoom/ifloom/commit/9038b68ae612f1045cb5e2227d78b49f16ee7238), [`23841f9`](https://github.com/IFLoom/ifloom/commit/23841f94b8e0c19bff00788035a0f8f0c059e7ac), [`9f159c3`](https://github.com/IFLoom/ifloom/commit/9f159c3017cc7ffd2b096fa4a000dd58dd650c62), [`a592acb`](https://github.com/IFLoom/ifloom/commit/a592acb4d0a049c1aae95b0851abd0cc91abdebe), [`8c3cd39`](https://github.com/IFLoom/ifloom/commit/8c3cd39096fc00ee736831a2455666280130f3a4), [`adb06f0`](https://github.com/IFLoom/ifloom/commit/adb06f0d8421d4b1cbebacb4044be65998fbdd88)]:
  - @ifloom/engine@0.5.0

## 0.4.1

### Patch Changes

- [#88](https://github.com/IFLoom/ifloom/pull/88) [`1fbe563`](https://github.com/IFLoom/ifloom/commit/1fbe5638b312afbd5a8b34400540d9f7f98a593c) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a new game's `AGENTS.md` sends a coding agent to the short list of docs pages first, and to the pages on scenes, a first story and testing, rather than to all the docs in one 3 MB file.

## 0.4.0

### Minor Changes

- Changed: `@ifloom/cli` needs `@ifloom/engine` 0.4.0.

### Patch Changes

- [#84](https://github.com/IFLoom/ifloom/pull/84) [`c50fe7c`](https://github.com/IFLoom/ifloom/commit/c50fe7cfbe0bbce04816df6088b9e9ab2e1e33f4) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a new game copied from an example with another `--theme` no longer keeps the example's own colours, which left The Letter unreadable in `terminal`.

- [#84](https://github.com/IFLoom/ifloom/pull/84) [`c50fe7c`](https://github.com/IFLoom/ifloom/commit/c50fe7cfbe0bbce04816df6088b9e9ab2e1e33f4) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a new React or Next.js game starts with the `paper` theme when you don't name one with `--theme`. It used to get one at random.
- Updated dependencies [[`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6), [`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6)]:
  - @ifloom/engine@0.4.0

## 0.3.0

### Minor Changes

- Changed: `@ifloom/cli` needs `@ifloom/engine` 0.3.0.

### Patch Changes

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `checkpoints` in content, moments in the story the runner saves at by itself, each in a slot of its own, and the `load` command that goes back to one from a choice, such as a "Try again" after losing. `runner.load` now waits for the saves queued before it.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `ifloom replay <file>` plays a tester's file back against the game, prints the last screens and says where it stops. The debug card's Log tab has buttons that copy that file and save it.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: three things a minigame's states can say. A state in a transition's `to` takes a `when`, so a draw leaves out the ones that don't hold, and `otherwise` names where it goes when none does. An `on` entry takes `blocked`, as a choice does, so an input shows greyed out with its reason (`disabled` on the input in `view.minigame.inputs`). A state takes `ui` hints, in `view.minigame.ui`, typed by `MinigameUi`; the React UI reads `tone` there.
- Updated dependencies [[`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`2bd02e2`](https://github.com/IFLoom/ifloom/commit/2bd02e2ba337c4433286214d87e136200d1c779c), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc)]:
  - @ifloom/engine@0.3.0

## 0.2.1

### Patch Changes

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`116900d`](https://github.com/IFLoom/ifloom/commit/116900d98119ed3a70547a301432ac04f317159e) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: the React UI's default layout, and the `react` and `next` templates' `src/layout.tsx`, place `<Changes />` after the scene, so a game that names stats in `changes.stats` shows what each choice moved without a layout of its own. `Changes` is now a polite live region that a screen reader reads out, visually hidden while it's empty.

- [#35](https://github.com/IFLoom/ifloom/pull/35) [`e31c85d`](https://github.com/IFLoom/ifloom/commit/e31c85dc231e9aead29092e0c10f57f2fab6383c) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: newer dependencies. `@ifloom/react` needs the current Radix UI primitives, lucide-react 1.88 and tailwind-merge 3.7.3, and `@ifloom/cli` needs Vite 8.4.1 and vite-plugin-singlefile 2.3.4; a game that installs them gets these with no change to its code.

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: `ifloom playtest`'s explorer plays a running minigame, pressing its live inputs in turn and waiting out its timer, where it used to stop the run; the transcript writes the minigame's state, inputs and numbers; and a minigame's own state counts in the check for going round in circles, so twelve hands of the same game are no longer taken for a loop.

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`c7a7416`](https://github.com/IFLoom/ifloom/commit/c7a74168de0249d31cba30de0de6493af9323bfe) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: `ifloom playtest`'s transcript writes what each command moved (`~ +30 coins`) and an open panel with its buttons, and the explorer presses each of a panel's buttons once a turn (never one that quits, sells, drops or gives away) and then closes it, so a run applies for jobs and buys from vendors. The metrics count only the entities the view lists, so a kind listed by a condition no longer counts the ones it hides.

- [#45](https://github.com/IFLoom/ifloom/pull/45) [`688efe8`](https://github.com/IFLoom/ifloom/commit/688efe8a6769ab1e311415825bc188c38601369a) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: a new game's `AGENTS.md` names the types content is written with, such as `SceneDef`.

- [#45](https://github.com/IFLoom/ifloom/pull/45) [`c4494e9`](https://github.com/IFLoom/ifloom/commit/c4494e9e6d5e5b083832e92d4a9c1be7e9ea35aa) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a new game from the `react`, `vanilla`, `vue`, `svelte` or `next` template ships with Vitest, an `npm test` script and one test, `tests/game.test.ts`, that plays a choice and checks the state and the view. `tsconfig.json` type-checks `tests/` too.
- Updated dependencies [[`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2), [`3b7597b`](https://github.com/IFLoom/ifloom/commit/3b7597b339010e4b01d27c0ab5449936355b1233), [`4f0e168`](https://github.com/IFLoom/ifloom/commit/4f0e168c68a4e79f3928a999589e2fa575ef353f), [`3246d17`](https://github.com/IFLoom/ifloom/commit/3246d17a2846f0c16c93bdcddec297e702986ecb), [`688efe8`](https://github.com/IFLoom/ifloom/commit/688efe8a6769ab1e311415825bc188c38601369a), [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2), [`2a34094`](https://github.com/IFLoom/ifloom/commit/2a34094e8edb8216e908b7a92e74113b1b93f987), [`c7a7416`](https://github.com/IFLoom/ifloom/commit/c7a74168de0249d31cba30de0de6493af9323bfe)]:
  - @ifloom/engine@0.2.1

## 0.2.0

### Minor Changes

- Changed: `@ifloom/cli` needs `@ifloom/engine` 0.2.0.

### Patch Changes

- [#18](https://github.com/IFLoom/ifloom/pull/18) [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: `PartnerQueries` from `@ifloom/engine/plugin`, so the engine no longer names any plugin. A plugin of your own that asks a first-party plugin's query without importing it gives the answer's type, as in `query<{ day: number }>('calendar/now')`. A game that imports the calendar, places or the cast still reads their queries typed.

- [#21](https://github.com/IFLoom/ifloom/pull/21) [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: the core `Inventory` component, its panel, its `inventory` and `thing*` parts, its `inventory` and `heldCount` words and its `DefaultLayout` section. The inventory plugin's React UI draws what the player carries. The templates no longer draw the core list.

- [#15](https://github.com/IFLoom/ifloom/pull/15) [`2bf9e78`](https://github.com/IFLoom/ifloom/commit/2bf9e7801ab43a3d072be092aa46f855bd78cde0) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: splash cards, shown one after another as the game opens, before the gate and the title screen. With `pages` on, a game shows an animated "Powered by IFLoom" card, with a link to ifloom.dev, unless it sets `pages.splash`. List your own cards (`art`, `title`, `text` or a `component`, each with its `ms` and `transition`) in `splash.cards`, with `poweredByIFLoom()` among them where it should go, or set `splash: false` to show none. A click, Enter or Space skips a card, and Escape skips them all unless `skippable` is `false`.
- Updated dependencies [[`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67), [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`7d00d9f`](https://github.com/IFLoom/ifloom/commit/7d00d9f0a8a4c4931aa40fbde0bd2d1b5ade0a13), [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429)]:
  - @ifloom/engine@0.2.0
