# @ifloom/react

## 0.4.0

### Minor Changes

- Changed: `@ifloom/react` needs `@ifloom/engine` 0.4.0.

### Patch Changes

- Updated dependencies [[`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6), [`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6)]:
  - @ifloom/engine@0.4.0
  - @ifloom/audio@0.4.0
  - @ifloom/browser@0.4.0

## 0.3.0

### Minor Changes

- Changed: `@ifloom/react` needs `@ifloom/engine` 0.3.0.

### Patch Changes

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`5cf1a77`](https://github.com/IFLoom/ifloom/commit/5cf1a77cec65ede5970ae8b9527ac9d5b15497eb) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: the `group` hint on an action, `ui: { group: 'food' }`, lists the room's actions under a heading for each group. The string `ui.group.food` gives the heading its words.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: three things a minigame's states can say. A state in a transition's `to` takes a `when`, so a draw leaves out the ones that don't hold, and `otherwise` names where it goes when none does. An `on` entry takes `blocked`, as a choice does, so an input shows greyed out with its reason (`disabled` on the input in `view.minigame.inputs`). A state takes `ui` hints, in `view.minigame.ui`, typed by `MinigameUi`; the React UI reads `tone` there.

- [#74](https://github.com/IFLoom/ifloom/pull/74) [`5cf1a77`](https://github.com/IFLoom/ifloom/commit/5cf1a77cec65ede5970ae8b9527ac9d5b15497eb) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a `timeout` on `Notices` takes each notice off the page once the player has had time to read it. It's off unless you set it, waits while the notices are pointed at or focused, and leaves the notice unseen in the game.
- Updated dependencies [[`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`2bd02e2`](https://github.com/IFLoom/ifloom/commit/2bd02e2ba337c4433286214d87e136200d1c779c), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc)]:
  - @ifloom/engine@0.3.0
  - @ifloom/audio@0.3.0
  - @ifloom/browser@0.3.0

## 0.2.1

### Patch Changes

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`116900d`](https://github.com/IFLoom/ifloom/commit/116900d98119ed3a70547a301432ac04f317159e) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: the React UI's default layout, and the `react` and `next` templates' `src/layout.tsx`, place `<Changes />` after the scene, so a game that names stats in `changes.stats` shows what each choice moved without a layout of its own. `Changes` is now a polite live region that a screen reader reads out, visually hidden while it's empty.

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`116900d`](https://github.com/IFLoom/ifloom/commit/116900d98119ed3a70547a301432ac04f317159e) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `startClock(runner, { pace })` runs the game's timers and minigames at a share of real time, `0.5` for half speed and `0` to stop them, read at each tick when it's a function. The React UI's `ui.settings.pace` names a ui choice setting of numbers it reads it from, so a game can offer a timer-speed setting for players who need longer. The showcase has one.

- [#35](https://github.com/IFLoom/ifloom/pull/35) [`e31c85d`](https://github.com/IFLoom/ifloom/commit/e31c85dc231e9aead29092e0c10f57f2fab6383c) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: newer dependencies. `@ifloom/react` needs the current Radix UI primitives, lucide-react 1.88 and tailwind-merge 3.7.3, and `@ifloom/cli` needs Vite 8.4.1 and vite-plugin-singlefile 2.3.4; a game that installs them gets these with no change to its code.

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: a scene's choice in the view names the decision it's offered at, `choice.decision`, and the React UI's choice buttons carry it as `data-decision`, so the moves partway through a scene can look different from the choices that end it. The React UI also reads a `ui.tone` hint on a scene, a choice or a block, a word of the game's own rendered as `data-tone` for its CSS.
- Updated dependencies [[`116900d`](https://github.com/IFLoom/ifloom/commit/116900d98119ed3a70547a301432ac04f317159e), [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2), [`3b7597b`](https://github.com/IFLoom/ifloom/commit/3b7597b339010e4b01d27c0ab5449936355b1233), [`4f0e168`](https://github.com/IFLoom/ifloom/commit/4f0e168c68a4e79f3928a999589e2fa575ef353f), [`3246d17`](https://github.com/IFLoom/ifloom/commit/3246d17a2846f0c16c93bdcddec297e702986ecb), [`688efe8`](https://github.com/IFLoom/ifloom/commit/688efe8a6769ab1e311415825bc188c38601369a), [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2), [`2a34094`](https://github.com/IFLoom/ifloom/commit/2a34094e8edb8216e908b7a92e74113b1b93f987), [`c7a7416`](https://github.com/IFLoom/ifloom/commit/c7a74168de0249d31cba30de0de6493af9323bfe)]:
  - @ifloom/browser@0.2.1
  - @ifloom/engine@0.2.1

## 0.2.0

### Minor Changes

- [#14](https://github.com/IFLoom/ifloom/pull/14) [`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67) Thanks [@ianleckey](https://github.com/ianleckey)! - Changed: the credits page renders the game's `credits` content in groups, with roles, descriptions, licences and pictures. `PagesOptions.credits` and the `Credit` type are removed: move each line into a group in your content's `credits`, such as `{ id: 'team', title: 'Team', credits: [{ name: 'Written by you' }] }`.

- [#21](https://github.com/IFLoom/ifloom/pull/21) [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308) Thanks [@ianleckey](https://github.com/ianleckey)! - Removed: the core `Inventory` component, its panel, its `inventory` and `thing*` parts, its `inventory` and `heldCount` words and its `DefaultLayout` section. The inventory plugin's React UI draws what the player carries. The templates no longer draw the core list.

### Patch Changes

- [#17](https://github.com/IFLoom/ifloom/pull/17) [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: every library package declares `sideEffects` (`false`, and only its CSS for `@ifloom/react`), so a bundler drops the modules a game never uses. Importing `@ifloom/react/styles.css` and the themes is kept.

- [#15](https://github.com/IFLoom/ifloom/pull/15) [`2bf9e78`](https://github.com/IFLoom/ifloom/commit/2bf9e7801ab43a3d072be092aa46f855bd78cde0) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: splash cards, shown one after another as the game opens, before the gate and the title screen. With `pages` on, a game shows an animated "Powered by IFLoom" card, with a link to ifloom.dev, unless it sets `pages.splash`. List your own cards (`art`, `title`, `text` or a `component`, each with its `ms` and `transition`) in `splash.cards`, with `poweredByIFLoom()` among them where it should go, or set `splash: false` to show none. A click, Enter or Space skips a card, and Escape skips them all unless `skippable` is `false`.
- Updated dependencies [[`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67), [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`7d00d9f`](https://github.com/IFLoom/ifloom/commit/7d00d9f0a8a4c4931aa40fbde0bd2d1b5ade0a13), [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429)]:
  - @ifloom/engine@0.2.0
  - @ifloom/audio@0.2.0
  - @ifloom/browser@0.2.0
