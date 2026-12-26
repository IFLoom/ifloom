---
title: "Playtest and snapshot from the command line"
description: "Check a whole game from the command line, play a week of it with nobody at the keyboard, and snapshot how every scene reads."
---
Use this to check a whole game without playing it yourself: that its content holds together, that a week of play offers nothing it then refuses, and that no scene reads differently from last time without you meaning it. The three commands run from the game's folder, whatever builds it, and read the [game module](/docs/reference/glossary#game-module) in `src/game.ts`.

## Check the content

Run [`ifloom check`](/docs/reference/cli#ifloom-check):

```sh
npx ifloom check
```

It builds the game and prints every problem the [content checker](/docs/reference/checks) found, such as a misspelt scene id or a stat nobody declares, one per line with where it is. It also lists each picture and sound file the game names that isn't in `public/`. It exits with `1` on any problem, so CI fails on a broken id before anybody plays. Warnings, such as a token that may print nothing, follow the problems and don't change the exit code.

## Play a week with playtest

Run [`ifloom playtest`](/docs/reference/cli#ifloom-playtest). It plays the game for `--turns` turns, seven by default, with a policy choosing each command:

```sh
npx ifloom playtest
npx ifloom playtest --turns 30 --out playtest/month.txt
```

It writes every screen with the command taken on it to `playtest.txt`, and one row of numbers per turn to `playtest.txt.metrics`: each stat once the turn had ended, with everything its end did, a count of each listed kind of entity, the scenes entered and the commands refused. Then it prints the numbers and each refusal with its turn and reason. It exits with `1` if any command was refused, since that's a button the game offered and then wouldn't do.

## Read the transcript

Each screen in the transcript is the player's, with the command under it:

```text
== Turn 2 · Day 2 · Tuesday morning · High Street
# High Street
A bakery, a launderette, a bus stop with a bench nobody sits on.
  [>] Buy a scarf at the market (8 coins)
  [ ] Go to bed — Too early.
  [>] Sam: Talk
  -> The Corner Café

> {"type":"custom","name":"cast/talk","with":{"who":"sam"}}
```

The words are as the player reads them, one paragraph a beat: a spoken line under who says it, as `Ava: "Morning."`, and a picture or a video as a `[picture: …]` note. `[>]` is a button the player can press, `[ ]` one that's greyed out with its reason after the dash, and `->` a way out. Run a playtest before and after a change to pacing, such as a price, a reward or a door's hours, and read both. The numbers say when things happened, such as the turn the coins stopped climbing. Only the transcript shows a line that prints on every screen, a variant dealt five days running, or a gate meant for week two that's open on day two.

## Set where it starts and what it chooses

Give the game module a `start` and a `policy`. Without them, it starts from `startingState(game)` with the [explorer](/docs/reference/cli#explorer), which presses a button it hasn't tried yet each time:

```ts
// src/game.ts
import { loadGame, startingState } from '@ifloom/engine'
import { defineGame, type Policy } from '@ifloom/cli/game'
import { stats } from './world/stats.ts'
import { opening } from './story/opening.ts'

/** Always knock, then the first button that can be pressed. */
const brave: Policy = (screen) => {
  const buttons = [...screen.scene.choices, ...screen.actions].filter((button) => !button.disabled)
  return (buttons.find((button) => button.id === 'knock') ?? buttons[0])?.command ?? null
}

export default defineGame({
  build: () => loadGame([stats, opening], { id: 'my-story', title: 'My Story' }),
  start: (game) => startingState(game, { kv: { playerName: 'Robin' } }),
  policy: () => brave,
})
```

The explorer won't find a route through a story, because it doesn't know your game. Write a [`Policy`](/docs/reference/cli#policy) of your own to reach a scene that needs good choices. A run stops early when the policy returns `null`, goes round in circles, or sends the same refused command twice in a row. The explorer plays a minigame by pressing its inputs in turn, so it gets through one without playing it well; a policy of your own can play one properly by returning its inputs' commands from `view.minigame.inputs`.

## Compare many runs

A single run says little about balance. Name the numbers you care about in the game module's `metrics`, each an [amount](/docs/reference/amounts), and play it many times:

```ts
// src/game.ts
import { loadGame } from '@ifloom/engine'
import { defineGame } from '@ifloom/cli/game'
import { stats } from './world/stats.ts'
import { staff } from './world/staff.ts'

export default defineGame({
  build: () => loadGame([stats, staff], { id: 'my-cafe', title: 'My Café' }),
  metrics: {
    till: 'coins',
    team: { count: 'staff' },
    wages: { total: { stat: 'wage', of: '$' }, over: 'staff' },
  },
})
```

```sh
npx ifloom playtest --runs 100 --turns 26
```

It prints the lowest, middle and highest of each number at a few turns, then writes the transcripts of the runs that ended lowest and highest on the first one. Read those two to see why. Add `--from all` to play from each of your probes, such as one for each side the player can choose, and `--json numbers.json` to put every number in a spreadsheet. See [Many runs](/docs/reference/cli#many-runs).

The explorer presses buttons without knowing what they're for, so its runs show what's possible, not what's fair. To ask whether the game can be won, write a policy that tries to win it.

## Snapshot every scene

Run [`ifloom snapshot`](/docs/reference/cli#ifloom-snapshot). It renders every scene and every location's body in each probe state, as the player would read it:

```sh
npx ifloom snapshot           # write snapshots/scenes.txt, or compare with it
npx ifloom snapshot --update  # write it again, after a change you meant
```

The first run writes the file, so commit it. After that, each run compares and prints `changed: <scene> @ <probe>` for each render that reads differently, then exits with `1`. A difference is a bug or a change you meant, so read the diff, then run `--update`. A change to a condition or a line can make a scene read differently without anyone noticing, and the snapshot shows which scene and in which state.

## Choose the probes

Give the game module `probes`, a function that returns the states `ifloom snapshot` reads every scene in. Make each with [`probe`](/docs/reference/cli#probe), by playing commands and effects from the start, so each is a state a player could be in:

```ts
// src/game.ts
import { loadGame } from '@ifloom/engine'
import { defineGame, probe } from '@ifloom/cli/game'
import { stats } from './world/stats.ts'
import { opening } from './story/opening.ts'

export default defineGame({
  build: () => loadGame([stats, opening], { id: 'my-story', title: 'My Story' }),
  probes: (game) => {
    const knocked = probe('knocked', game, [{ play: { type: 'choose', id: 'knock' } }])
    const brave = probe('brave', game, [{ stat: 'courage', to: 5 }], knocked)
    return [probe('start', game, []), knocked, brave]
  },
})
```

A `{ play }` step sends a command as the player would, and `probe` throws if the game refuses it. Any other step is an effect, a plugin's included, such as `{ turn: true }` to end a turn. Pick probes that differ in what the content asks about: the first screen, an ordinary day, and a state well along with keys set and scenes seen. The showcase's three, `moving-day`, `first-morning` and `a-week-in`, are in [`examples/showcase/src/game.ts`](https://github.com/IFLoom/ifloom/blob/main/examples/showcase/src/game.ts).

Each scene is rendered as if it were open in each probe, wherever the probe's player stands. Effect steps skip the locks a command would meet, so play commands where you can.

## Run them in tests and CI

The same work is in functions from `@ifloom/cli`, so a test can run it:

```ts
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { explorer, playtest, snapshot } from '@ifloom/cli'
import { startingState } from '@ifloom/engine'
import module from '../src/game.ts'

const { game } = module.build()

it('plays five turns with nothing refused', () => {
  expect(playtest(game, startingState(game), explorer(), { turns: 5 }).refusals).toEqual([])
})

it('reads every scene as it did', () => {
  expect(snapshot(game, module.probes?.(game) ?? [])).toBe(readFileSync(new URL('../snapshots/scenes.txt', import.meta.url), 'utf8'))
})
```

In CI, run your tests, then `ifloom check`, `ifloom playtest` and `ifloom snapshot`. Each exits with `1` on what it finds.

For more, see:

- [The CLI](/docs/reference/cli), with [`defineGame`](/docs/reference/cli#definegame), [`probe`](/docs/reference/cli#probe), [`Policy`](/docs/reference/cli#policy) and [`explorer`](/docs/reference/cli#explorer).
- [Checks](/docs/reference/checks), with every problem the content checker reports.
- [Test a route through your game](/docs/how-to/test-a-route).
