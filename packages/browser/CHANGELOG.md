# @ifloom/browser

## 0.6.0

### Minor Changes

- Changed: `@ifloom/browser` needs `@ifloom/engine` 0.6.0.

### Patch Changes

- Updated dependencies [[`adbc33a`](https://github.com/IFLoom/ifloom/commit/adbc33a43987880738856939daaa6d1aaab2e825), [`296b913`](https://github.com/IFLoom/ifloom/commit/296b913aaadbad4ab60207882fab8ef56414ce1a), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`21825d5`](https://github.com/IFLoom/ifloom/commit/21825d5913ee66e9a5c51b1ac011b3583f798ff2), [`e1c9b0a`](https://github.com/IFLoom/ifloom/commit/e1c9b0ac3cb2b9a3ea925554a888cdfa7d628546), [`7747929`](https://github.com/IFLoom/ifloom/commit/77479296c642b529a0b2aba94a3355a6d14e855e), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`511382f`](https://github.com/IFLoom/ifloom/commit/511382fff426993baac8701404a02b3f40207c95), [`2151d04`](https://github.com/IFLoom/ifloom/commit/2151d0431b5bf21feee0b6e32c27ee74b2d8432d), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`dcac77e`](https://github.com/IFLoom/ifloom/commit/dcac77e886f1d45a14afb100e01d5e76ebe3c249), [`efe56a9`](https://github.com/IFLoom/ifloom/commit/efe56a98e0db3e22cb7fc70ad445fd597ac741c7), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`a98f31a`](https://github.com/IFLoom/ifloom/commit/a98f31a1d4c1b4a29b5c52c4f2482fe24a8a5b21), [`da983ea`](https://github.com/IFLoom/ifloom/commit/da983ea773c269429783f47304ecc682846e1338), [`d63f69e`](https://github.com/IFLoom/ifloom/commit/d63f69e441f289b18dd261f0be62283b39cab8fb), [`9a25562`](https://github.com/IFLoom/ifloom/commit/9a25562ccc0a6995948cdfb7b476da18b7f1ec89), [`c502d72`](https://github.com/IFLoom/ifloom/commit/c502d722de4d2805139661fac6bc38d863137307)]:
  - @ifloom/engine@0.6.0

## 0.5.0

### Minor Changes

- [#105](https://github.com/IFLoom/ifloom/pull/105) [`9f159c3`](https://github.com/IFLoom/ifloom/commit/9f159c3017cc7ffd2b096fa4a000dd58dd650c62) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: a new save never replaces another. `runner.saveNew(name)` picks the slot as it writes, so a save list that couldn't be read, or a second tab with the game open, no longer costs the player a save. The React UI's save menu uses it.

  Fixed: a save that one of your migrations, or a plugin's, throws on is listed as one that can't be read, beside the good ones. Before, it emptied the whole list. `onSaveError` hears the error, and so does `cause` on the save's entry. A mod whose upgrade throws is left out and reported, and the game starts without it.

  Changed: a save driver of your own needs `add(key, value)`, which writes only if the key is empty and answers whether it did. [Write a save driver](https://ifloom.dev/docs/how-to/write-a-save-driver) shows how.

  Removed: `nextSlot` from `@ifloom/browser`. Call `runner.saveNew()` in place of `runner.save(nextSlot(saves))`.

### Patch Changes

- Updated dependencies [[`9038b68`](https://github.com/IFLoom/ifloom/commit/9038b68ae612f1045cb5e2227d78b49f16ee7238), [`e62c8ec`](https://github.com/IFLoom/ifloom/commit/e62c8ece473824fec92fabda062e4435e491bbb2), [`d68ac12`](https://github.com/IFLoom/ifloom/commit/d68ac12854c205d639c66a4a0ecdcae5b571b142), [`b3742d0`](https://github.com/IFLoom/ifloom/commit/b3742d08801b3bf2941304f378b0228888f8d551), [`b553c11`](https://github.com/IFLoom/ifloom/commit/b553c114beced7e7c71f35e8523814075fcc621f), [`9d9f4af`](https://github.com/IFLoom/ifloom/commit/9d9f4af42592f14e4ce2b763332bc067d33e0429), [`9038b68`](https://github.com/IFLoom/ifloom/commit/9038b68ae612f1045cb5e2227d78b49f16ee7238), [`23841f9`](https://github.com/IFLoom/ifloom/commit/23841f94b8e0c19bff00788035a0f8f0c059e7ac), [`9f159c3`](https://github.com/IFLoom/ifloom/commit/9f159c3017cc7ffd2b096fa4a000dd58dd650c62), [`a592acb`](https://github.com/IFLoom/ifloom/commit/a592acb4d0a049c1aae95b0851abd0cc91abdebe), [`8c3cd39`](https://github.com/IFLoom/ifloom/commit/8c3cd39096fc00ee736831a2455666280130f3a4), [`adb06f0`](https://github.com/IFLoom/ifloom/commit/adb06f0d8421d4b1cbebacb4044be65998fbdd88)]:
  - @ifloom/engine@0.5.0

## 0.4.0

### Minor Changes

- Changed: `@ifloom/browser` needs `@ifloom/engine` 0.4.0.

### Patch Changes

- Updated dependencies [[`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6), [`36bfd21`](https://github.com/IFLoom/ifloom/commit/36bfd21556748ca7a91e04bd58be0afdb0ee52e6)]:
  - @ifloom/engine@0.4.0

## 0.3.0

### Minor Changes

- Changed: `@ifloom/browser` needs `@ifloom/engine` 0.3.0.

### Patch Changes

- Updated dependencies [[`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`fe26002`](https://github.com/IFLoom/ifloom/commit/fe2600282a8b0c331971f62120c69f498e84f1a6), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc), [`2bd02e2`](https://github.com/IFLoom/ifloom/commit/2bd02e2ba337c4433286214d87e136200d1c779c), [`ef6efb7`](https://github.com/IFLoom/ifloom/commit/ef6efb7333b66d35c383a2bbbb72ad5b30654afe), [`a6d395a`](https://github.com/IFLoom/ifloom/commit/a6d395ae8618d942212bc6aafab63109b9de0ecc)]:
  - @ifloom/engine@0.3.0

## 0.2.1

### Patch Changes

- [#46](https://github.com/IFLoom/ifloom/pull/46) [`116900d`](https://github.com/IFLoom/ifloom/commit/116900d98119ed3a70547a301432ac04f317159e) Thanks [@ianleckey](https://github.com/ianleckey)! - Added: `startClock(runner, { pace })` runs the game's timers and minigames at a share of real time, `0.5` for half speed and `0` to stop them, read at each tick when it's a function. The React UI's `ui.settings.pace` names a ui choice setting of numbers it reads it from, so a game can offer a timer-speed setting for players who need longer. The showcase has one.
- Updated dependencies [[`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2), [`3b7597b`](https://github.com/IFLoom/ifloom/commit/3b7597b339010e4b01d27c0ab5449936355b1233), [`4f0e168`](https://github.com/IFLoom/ifloom/commit/4f0e168c68a4e79f3928a999589e2fa575ef353f), [`3246d17`](https://github.com/IFLoom/ifloom/commit/3246d17a2846f0c16c93bdcddec297e702986ecb), [`688efe8`](https://github.com/IFLoom/ifloom/commit/688efe8a6769ab1e311415825bc188c38601369a), [`1dda511`](https://github.com/IFLoom/ifloom/commit/1dda51199313d766ade9e33672bf3442f35783f2), [`2a34094`](https://github.com/IFLoom/ifloom/commit/2a34094e8edb8216e908b7a92e74113b1b93f987), [`c7a7416`](https://github.com/IFLoom/ifloom/commit/c7a74168de0249d31cba30de0de6493af9323bfe)]:
  - @ifloom/engine@0.2.1

## 0.2.0

### Minor Changes

- Changed: `@ifloom/browser` needs `@ifloom/engine` 0.2.0.

### Patch Changes

- [#17](https://github.com/IFLoom/ifloom/pull/17) [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5) Thanks [@ianleckey](https://github.com/ianleckey)! - Fixed: every library package declares `sideEffects` (`false`, and only its CSS for `@ifloom/react`), so a bundler drops the modules a game never uses. Importing `@ifloom/react/styles.css` and the themes is kept.
- Updated dependencies [[`e54da5e`](https://github.com/IFLoom/ifloom/commit/e54da5ec92e8a25be26633eb7fb7e1a1b7f46c67), [`32e8cba`](https://github.com/IFLoom/ifloom/commit/32e8cba62ecf34b57a17198ae5c35a26604d7ec9), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429), [`826af8c`](https://github.com/IFLoom/ifloom/commit/826af8c012a8a27939b8ffd1bdf2f454494f5308), [`7d00d9f`](https://github.com/IFLoom/ifloom/commit/7d00d9f0a8a4c4931aa40fbde0bd2d1b5ade0a13), [`69f8b2d`](https://github.com/IFLoom/ifloom/commit/69f8b2d1b9b013df0d3363e78b2a3a8e04d78fb5), [`91fafc8`](https://github.com/IFLoom/ifloom/commit/91fafc8ec46e65c795bc90a449cd29cbd1e46429)]:
  - @ifloom/engine@0.2.0
