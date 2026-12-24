# {{title}}

An interactive fiction game built on IFLoom, a TypeScript engine. This file is
for coding agents working on the game.

## Learn the engine

- Start with the list of every docs page, each with a line on what it covers: https://ifloom.dev/llms.txt.
  Then fetch only the pages the task needs. Each is plain Markdown at
  `https://ifloom.dev/llms.mdx/docs/<page>/content.md`.
- Good first pages:
  - a first story, step by step: https://ifloom.dev/llms.mdx/docs/tutorial/story/start-a-story/content.md
  - scenes and choices: https://ifloom.dev/llms.mdx/docs/reference/scenes/content.md
  - testing the game: https://ifloom.dev/llms.mdx/docs/how-to/test-a-route/content.md
- The docs' MCP server, to search them and fetch single pages: https://ifloom.dev/api/mcp
- All the docs in one file, about 3 MB, so too big for most agents to read whole: https://ifloom.dev/llms-full.txt
- Working games to copy patterns from: `examples/novel`, `examples/cafe` and
  `examples/showcase` in the IFLoom repository, https://github.com/IFLoom/ifloom.

## Where things go

- `src/game.ts` only assembles the game: its default export is `defineGame({ build })`, where
  `build` returns `loadGame([...content], { id, title, plugins, rules })`.
  Content doesn't go here, and neither does anything a mod could change: the
  actions, locks, where the game starts (`introScene`) and its starting kv are
  content too.
- `src/world/` holds what the whole game shares, one file per kind:
  `stats.ts`, `things.ts`, `cast.ts` for the people, `settings.ts` for what the
  player can change. Each file exports a `Content` object.
- `src/story/` holds the story, one file per area: a place, a chapter or a
  character's arc. Each exports a `Content` object with that area's scenes,
  choices and its slice of plugin content (that place, its vendor, its jobs).
- The words a player reads are written in place: a choice's `label`, an
  entity's `name`, a block of words in a scene, `text('…')` or
  `{ text: '…' }`. Only lines read by key, `{ prose: 'key' }` blocks,
  `variants` and pools, go in the `prose` table. A translation is one pack
  with a `words` table: https://ifloom.dev/docs/how-to/translate-your-game
- `src/rules.ts` holds the game's own code once it has any: `rules`, with its
  hooks (`onTurn`, `onStat`, ...) and the conditions, effects and values content
  calls as `{ 'game/name': args }`.
- A new file's content goes in the list in `src/game.ts`. Files can be renamed
  and split freely, but each scene, stat, prose key or other key is declared
  once: `npm run check` reports one declared twice.
- A pack is different: content from outside the code, with an `id` and a
  `schema`, such as a mod. Packs go in `loadGame`'s third argument and replace
  what the content declares.
- Content is plain data: scenes, choices, conditions, effects, stats and words.
  Prefer data over code. Each piece has a type to write it with, named
  `<thing>Def`: `SceneDef`, `StatDef` and `ActionDef` from `@ifloom/engine`,
  and a plugin's own, such as `PlaceDef`, so a list kept in a variable is
  `const scenes: SceneDef[] = [...]`.
- How to organise a game: https://ifloom.dev/docs/how-to/organise-your-files

## How the game is put together

- The engine is deterministic and has no DOM. Randomness is seeded from the save.
- Plugins (a calendar, places, a cast of characters…) are added to `plugins: [...]`
  when the game is loaded, and their content goes under `data.<plugin>`.
- `src/main.ts` draws the game in the browser. The page's layout, the side
  column, the story and its sections, is `src/layout.tsx` with React,
  `src/Layout.vue` with Vue, `src/Layout.svelte` with Svelte and `src/layout.ts`
  in plain JS.

## After every change

- `npm run check` lists anything the game names that doesn't exist. It should print "No problems."
- `npm run playtest` plays the game with no one at the keyboard and writes what it saw.
- `npm test` runs the game's tests in `tests/`, which play commands and check the state and the view:
  https://ifloom.dev/docs/how-to/test-a-route
- `npm run dev` serves the game in a browser; `npm run build` makes one HTML file.
