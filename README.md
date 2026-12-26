<p align="center">
  <a href="https://ifloom.dev"><img src="https://ifloom.dev/readme/banner.png" alt="IFLoom: interactive fiction for any shape of game. A few lines of TypeScript, and the café scene they make." width="100%"></a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@ifloom/engine"><img src="https://img.shields.io/npm/v/@ifloom/engine?label=%40ifloom%2Fengine&color=f0642a" alt="The engine's version on npm"></a>
  <a href="https://github.com/IFLoom/ifloom/actions/workflows/ci.yml"><img src="https://github.com/IFLoom/ifloom/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI on main"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-f0642a" alt="MIT licence"></a>
</p>

<p align="center">
  <a href="https://ifloom.dev/docs/tutorial"><b>Tutorial</b></a> ·
  <a href="https://ifloom.dev/docs/reference"><b>Reference</b></a> ·
  <a href="https://ifloom.dev/twine"><b>Coming from Twine</b></a> ·
  <a href="https://github.com/IFLoom/ifloom/discussions"><b>Discussions</b></a>
</p>

IFLoom is an interactive fiction engine. You write the game in TypeScript, as plain data, and the engine runs it. A
finished game builds to a single `index.html` that opens straight from disk, or uploads to itch.io as it is.

## Start a game

```bash
npm create ifloom@latest my-game
cd my-game
npm install
npm run dev
```

That's a small two-scene game, ready to change. You'll need Node 20.19 or later, or 22.12 or later (24 is recommended).
[Your first story](https://ifloom.dev/docs/tutorial/story/start-a-story) takes it from there.

> [!NOTE]
> IFLoom hasn't reached 1.0, so its API can still change. See
> [Stability before 1.0](https://ifloom.dev/docs/upgrading/status).

## What you can make

<p align="center">
  <img src="https://ifloom.dev/readme/going-all-the-way.webp" alt="Going All the Way on a desktop: a rooftop over Istanbul at sunset, two travellers and the host's welcome, with the budget, the route from London to Samarkand and the race's standings down the side." width="100%">
</p>

*Going All the Way*, a race overland from London to Samarkand, is a game for adults being made with IFLoom.

Three smaller games come with the engine, to play and to copy from:

<p align="center">
  <a href="examples"><img src="https://ifloom.dev/readme/examples.webp" alt="The three example games in overlapping windows: The Letter, set like a printed book; The Corner Café, with its staff and money; and Small Town, on its High Street." width="100%"></a>
</p>

- [**The Letter**](examples/novel): a linear novel in three chapters that remembers your choices, with no plugins.
- [**The Corner Café**](examples/cafe): a management game played a week at a time.
- [**Small Town**](examples/showcase): a life sim where characters keep their own schedules. It uses every feature.

## What the code looks like

A scene, two choices and some money to spend:

```ts
import type { Content } from '@ifloom/engine'

export const cafe: Content = {
  stats: [{ id: 'coins', label: 'Coins', start: 3, format: '£{n}', spendable: true }],
  introScene: 'counter',
  scenes: [
    {
      id: 'counter',
      title: 'The Corner Café',
      body: [{ text: 'A lemon cake sits under a glass dome.' }],
      choices: [
        { id: 'tea', label: 'A pot of tea', effects: [{ stat: 'coins', by: -2 }] },
        {
          id: 'cake',
          label: 'A slice of lemon cake',
          effects: [{ stat: 'coins', by: -5 }],
          blocked: [{ when: { stat: 'coins', lt: 5 }, reason: 'You only have £3 on you.' }],
        },
      ],
    },
  ],
}
```

The engine works out what's on screen: each choice with its price, and the cake greyed out with the reason why. Let
`@ifloom/react` draw that for you, or draw it yourself.

## Why IFLoom

- **Saves replay exactly.** Randomness is seeded from the save, so the same choices always give the same results. Undo,
  snapshot tests and automated playtests all [depend on it](https://ifloom.dev/docs/reference/saves).
- **One file to ship.** A game loads nothing over the network, so it
  [works anywhere a browser does](https://ifloom.dev/docs/how-to/ship-your-game), offline included.
- **Mistakes found before players find them.** `ifloom check` lists broken links and misspelt ids, `ifloom playtest` plays
  the game on its own, and `ifloom snapshot` shows [every scene that changed](https://ifloom.dev/docs/how-to/playtest-and-snapshot).
- **Your game's look, not the engine's.** The core has no UI. Use the React one with its four themes, or
  [draw the game](https://ifloom.dev/docs/explanation/choosing-a-ui) with Vue, Svelte or plain DOM.
- **Only what you need.** The core has no idea of time, places or characters. [Plugins](#plugins) add them.
- **Ready for coding agents.** The docs come as [llms.txt](https://ifloom.dev/llms.txt),
  [llms-full.txt](https://ifloom.dev/llms-full.txt) and an MCP server at `https://ifloom.dev/api/mcp`.
  [Use a coding agent](https://ifloom.dev/docs/how-to/use-a-coding-agent) shows how.

## Plugins

Each is its own package, and a game includes only the ones it uses.

| For | Plugins |
|---|---|
| Time and place | [calendar](https://ifloom.dev/docs/reference/plugins/calendar), [places](https://ifloom.dev/docs/reference/plugins/places) |
| People | [cast](https://ifloom.dev/docs/reference/plugins/cast), [messages](https://ifloom.dev/docs/reference/plugins/messages), [feed](https://ifloom.dev/docs/reference/plugins/feed), [devices](https://ifloom.dev/docs/reference/plugins/devices), [rivals](https://ifloom.dev/docs/reference/plugins/rivals) |
| Things and money | [inventory](https://ifloom.dev/docs/reference/plugins/inventory), [shop](https://ifloom.dev/docs/reference/plugins/shop), [jobs](https://ifloom.dev/docs/reference/plugins/jobs), [projects](https://ifloom.dev/docs/reference/plugins/projects), [wardrobe](https://ifloom.dev/docs/reference/plugins/wardrobe) |
| Goals and progress | [quests](https://ifloom.dev/docs/reference/plugins/quests), [achievements](https://ifloom.dev/docs/reference/plugins/achievements), [statuses](https://ifloom.dev/docs/reference/plugins/statuses), [journal](https://ifloom.dev/docs/reference/plugins/journal), [unlocks](https://ifloom.dev/docs/reference/plugins/unlocks) |
| Testing | [debug](https://ifloom.dev/docs/reference/plugins/debug) |

You can also [write your own](https://ifloom.dev/docs/how-to/write-a-plugin).

<details>
<summary><b>Every package, and what it does</b></summary>

<br>

| Package | What it is |
|---|---|
| `@ifloom/engine` | The core: state, commands, scenes, conditions, effects and saves. |
| `@ifloom/react` | The React UI: components that draw a game's screen, and `mountGame` to start one in a line. It comes with four theme presets, and every part of it can be restyled or replaced. |
| `@ifloom/cli` | `ifloom new`, `dev`, `build`, `check`, `playtest` and `snapshot`, and the Vite preset. |
| `create-ifloom` | `npm create ifloom`: a new game from a template, in a folder of its own. |
| `@ifloom/plugin-calendar` | Days, times of day, weeks, sleep and a curfew. |
| `@ifloom/plugin-places` | Locations with exits, and travel between them. |
| `@ifloom/plugin-cast` | Characters with schedules, conversations, calls and relationship stats. |
| `@ifloom/plugin-quests` | A quest log with progress and hints. |
| `@ifloom/plugin-statuses` | Timed statuses that change stats for a few turns. |
| `@ifloom/plugin-achievements` | Achievements, secret ones and progress counts, kept in the player's profile. |
| `@ifloom/plugin-journal` | What happened and when: a diary, the news or a history. |
| `@ifloom/plugin-inventory` | Using, dropping and giving away the things the player holds. |
| `@ifloom/plugin-shop` | Vendors, stock they hold, selling back and daily discounts. |
| `@ifloom/plugin-jobs` | Jobs, shifts and wages, promotions and getting fired. |
| `@ifloom/plugin-projects` | Work that takes people and time and may not come off. |
| `@ifloom/plugin-wardrobe` | Clothing slots, wearable things and what the player is wearing. |
| `@ifloom/plugin-rivals` | Entities that take a turn of their own, by scored moves. |
| `@ifloom/plugin-devices` | Phones, laptops and other in-game devices with their own apps. |
| `@ifloom/plugin-messages` | Message threads whose replies are choices. |
| `@ifloom/plugin-feed` | Social feeds, the player's posts and the reactions to them. |
| `@ifloom/plugin-unlocks` | Codes the player enters to unlock encrypted content, and cheats, free or kept for supporters, with a log of each use. |
| `@ifloom/plugin-debug` | Commands for testing: set stats, jump to scenes, move time. |
| `@ifloom/browser` | Browser helpers for any UI: the minigame clock, keyboard shortcuts and save slots. |
| `@ifloom/audio` | The audio player: plays a game's music and sounds in the browser. |

</details>

## Other ways to start

With pnpm, yarn or bun, it's `pnpm create ifloom my-game`, `yarn create ifloom my-game` or `bun create ifloom my-game`.

<details>
<summary><b>Every template and theme</b></summary>

<br>

Add `--template` to start from something else (after `--` with npm, as in
`npm create ifloom@latest my-game -- --template vue`):

| Template | What you get |
|---|---|
| `react` | The default: two scenes, drawn with the React UI. |
| `vanilla` | The same game drawn with plain DOM and no framework. |
| `vue`, `svelte` | The same game drawn with Vue or Svelte. |
| `next` | The same game drawn with the React UI, in a Next.js app. |
| `novel`, `cafe`, `town` | A copy of one of the examples. |
| `plugin` | A plugin package of your own, with a test. |

A React game also gets a theme preset (`paper`, `terminal`, `studio` or
`storybook`), `paper` unless you choose one with `--theme`.

</details>

To put IFLoom in a project you already have, install the engine and its command line:

```bash
npm install @ifloom/engine
npm install --save-dev @ifloom/cli
```

[Add IFLoom to an existing project](https://ifloom.dev/docs/how-to/add-to-a-project) shows the rest, in plain JS, React
and Vue.

## Community and contributing

Ask a question, share a game or a plugin, or talk through an idea in
[Discussions](https://github.com/IFLoom/ifloom/discussions). Report a bug or ask for a feature in an
[issue](https://github.com/IFLoom/ifloom/issues/new/choose), and a security problem privately, as
[SECURITY.md](.github/SECURITY.md) says.

To work on the engine or its docs, or try unreleased code, start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

MIT. See [LICENSE](LICENSE).
