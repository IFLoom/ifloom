---
title: "Projects"
description: "The projects plugin adds work that takes people and time and may not come off, with odds the player sees as they choose who goes."
---
`@ifloom/plugin-projects` adds work that takes people and time and may not come off, such as refitting a café, an expedition or a job on the side. The player plans a project, chooses who goes while the chance changes, and starts it. Everyone sent is busy until it ends, and then one of two outcomes runs. The game declares its projects in `data.projects.projects`, so a mod adds or changes one. The plugin needs no other plugin. [Add a plugin](/docs/how-to/add-a-plugin) installs it.

In the café: `examples/cafe/src/world/projects.ts`, which sends staff out on a market stall and has them repaint the front.

```ts
import {
  projects,
  projectOf,
  projectsOf,
  type ProjectDef,
  type ProjectEntity,
  type ProjectOffer,
  type ProjectPeople,
  type ProjectPerson,
  type ProjectPlan,
  type ProjectsState,
  type ProjectsView,
  type ProjectUnderWay,
  type RunningProject,
} from '@ifloom/plugin-projects'
```

A project isn't a job. [Jobs](/docs/reference/plugins/jobs) are the player's own work, by shift and for a wage. A project with no `who` is one the player does alone, which suits a one-off gig.

## projects

The plugin's factory, which returns the plugin with the id `projects`. It takes no options. Every field of its result is in [`projects`](/docs/api/plugin-projects#projects), and its helpers are listed under [Functions](#functions).

A new game starts with nothing planned and nothing under way, and so does a [New Game+](/docs/how-to/offer-new-game-plus).

```ts
import { loadGame, type Content } from '@ifloom/engine'
import { projects } from '@ifloom/plugin-projects'

declare const town: Content

export const { game } = loadGame([town], { id: 'small-town', title: 'Small Town', plugins: [projects()] })
```

## Content

### ProjectDef

A project the game declares in `data.projects.projects`. Every field is in [`ProjectDef`](/docs/api/plugin-projects#projectdef).

```ts
import type { Content } from '@ifloom/engine'
import { projects } from '@ifloom/plugin-projects'

export const work: Content = {
  data: {
    projects: {
      projects: [
        {
          id: 'stall',
          name: 'A market stall',
          on: { of: 'street', as: 'street' },
          who: { of: 'staff', where: { stat: 'morale', of: '$', gte: 30 }, max: 2 },
          cost: { stats: { coins: 20 } },
          turns: 2,
          chance: { sum: [35, { total: { stat: 'skill', of: '$' }, over: { of: 'staff', where: projects.onThis('$') } }] },
          done: [
            { stat: 'regulars', of: '$street', by: 25 },
            { each: { of: 'staff', where: projects.onThis('$') }, effects: [{ stat: 'morale', of: '$', by: 10 }] },
          ],
          failed: [{ notify: 'A wet morning on $street.' }],
        },
      ],
    },
  },
}
```

- **`on`** is a [selection](/docs/reference/entities#select) of the entities the project can be done on, and the player chooses one. Its `as` names that one, so `$street` stands for it in the project's other fields and is its name in words the player reads. `name` and `description` are shown before the player has chosen, so they can't use it. Only one of a project can be under way on each target.
- **`who`** is who can go, [`ProjectPeople`](#projectpeople). Left out, the player does it alone.
- **`turns`** is how many turns it takes. A project of one turn ends as the turn it was started in does.
- **`chance`** goes from 0 to 100, and is held inside that. Left out, the project always comes off.
- **`starts`** runs as it begins, and `done` or `failed` as it ends, while its people are still on it.

A project ends as its last turn does. The save's seed and the project's own number decide whether it comes off, so waiting or starting something else first doesn't change the result. When everyone on it has left the game, it fails at the end of that turn. When its target has left, it ends with neither outcome.

Each ending raises a notice, tagged `project-done`, `project-failed` or `project-gone`. A game rewords one in its [strings](/docs/reference/strings) as `projects/done`, `projects/failed` or `projects/gone`, or sets it to `''` for none.

To write an outcome down, put a [`journal.write`](/docs/reference/plugins/journal#journalwrite) in `done` and `failed`, as the café does.

### ProjectPeople

Who a project can take, a [selection](/docs/reference/entities#select) with a `min` and a `max`. Every field is in [`ProjectPeople`](/docs/api/plugin-projects#projectpeople).

`min` is 1 and `max` is any number unless you set them, and both can be [amounts](/docs/reference/amounts#amount). People on another project are listed as busy and can't be chosen.

## Conditions

| Key | Meaning |
|---|---|
| `projects/onThis` | The `entity` is one of the people on the project whose own fields ask. |
| `projects/busy` | The `entity` is on any project under way. |
| `projects/running` | A project is under way. |
| `projects/done` | A project has come off. |
| `projects/failed` | A project has failed. |

`projects/onThis` means something only inside a project's own `turns`, `chance`, `starts`, `done` and `failed`, and holds for no one anywhere else. The checker reports it in `when`, `blocked`, `on` and `who`, which are asked before anyone is chosen. While the player plans, it holds for those chosen so far. Use it for the odds, since `projects/busy` would count people who are out on something else.

The last three take a `project`, an `on` for one target, and a range for how many times, and each is optional. With no range, once is enough.

```ts fragment
{ 'projects/busy': { entity: 'staff:ana' } } // projects.busy('staff:ana')
{ 'projects/done': { project: 'stall', on: 'street:mill', gte: 2 } } // projects.done({ project: 'stall', on: 'street:mill', gte: 2 })
```

A project that can be done once has `when: { not: projects.done({ project: 'repaint' }) }`.

## Commands

| Key | Meaning |
|---|---|
| `projects/plan` | Plans the project `id`, on the entity `on` when it has targets. Any plan already open is dropped. |
| `projects/pick` | Chooses the person `id`. |
| `projects/drop` | Leaves the person `id` out. |
| `projects/start` | Pays the cost and begins. The chance and the number of turns are fixed as they were shown. |
| `projects/cancel` | Drops the plan, or with an `id` calls off the project under way with that `key`. Its people are free, and nothing is paid back. |

Planning and choosing are free and end no turn. The view has a ready choice for each command. An action can send one too, such as a button on each street that plans a stall there:

```ts
import type { ActionDef } from '@ifloom/engine'
import { projects } from '@ifloom/plugin-projects'

export const plan: ActionDef = { id: 'plan-stall', each: 'street', label: 'Plan a stall', command: projects.plan('stall', '$') }
```

With many targets, a button on each reads better than a list of them all. The [`ProjectBoard`](#projectboard) then takes `offers={false}`.

## State

### ProjectsState

The projects a save keeps at `state.plugins.projects`: the `plan`, those under way in `running`, and how often each has come off and failed in `ended`. Every field is in [`ProjectsState`](/docs/api/plugin-projects#projectsstate).

### RunningProject

One project in `running`, with its people, its turns to go and the chance it was started with. Every field is in [`RunningProject`](/docs/api/plugin-projects#runningproject).

## View

### ProjectsView

The projects as the player sees them, in `view.plugins.projects`. Every field is in [`ProjectsView`](/docs/api/plugin-projects#projectsview). [Render projects](/docs/how-to/render/things-plugins#render-projects) renders this view in Plain JS, React and Vue.

`panel` holds what the open `projects` [panel](/docs/reference/panels) shows, a [`ProjectsPanel`](/docs/api/plugin-projects#projectspanel), and it's `null` while the panel is closed. It leaves out what's on offer while one is being planned.

### ProjectOffer

One project on offer, in `offers`. Every field is in [`ProjectOffer`](/docs/api/plugin-projects#projectoffer). `plan` is the choice that plans it, or null when it has `targets`, which have a choice each.

### ProjectPlan and ProjectPerson

`ProjectPlan` is the project being planned, in `plan`, and `ProjectPerson` one of its `people`. Every field is in [`ProjectPlan`](/docs/api/plugin-projects#projectplan) and [`ProjectPerson`](/docs/api/plugin-projects#projectperson). `chance` is worked out with the people chosen so far. Each person's `choice` takes them on, or leaves them out when `picked` is true.

### ProjectUnderWay

One project under way, in `running`. Every field is in [`ProjectUnderWay`](/docs/api/plugin-projects#projectunderway).

### ProjectEntity

A target or a person in the view, with its reference, name and picture. Every field is in [`ProjectEntity`](/docs/api/plugin-projects#projectentity).

## React UI

The React UI is optional: the `@ifloom/plugin-projects/react` subpath renders the projects for a game that uses [`@ifloom/react`](/docs/reference/react), and a game rendered another way never loads it. [Show plugins in the React UI](/docs/how-to/react/show-plugin-uis) adds it to a game.

### projectsUi

The plugin's [`PluginUi`](/docs/reference/react/kit#pluginui), listed in `mountGame`'s `plugins`. It puts the [`ProjectsSection`](#projectssection) in the side column and renders [`ProjectBoard`](#projectboard) as the `projects` panel, which `projects.open()` opens. Its type is in [`projectsUi`](/docs/api/plugin-projects#projectsui).

### PROJECTS_WORDS

The words the projects UI uses, by key, which a game rewords as `ui.<key>` in its strings. Its value is in [`PROJECTS_WORDS`](/docs/api/plugin-projects#projects_words).

| Key | Meaning |
|---|---|
| `ui.projects` | `Projects`, the title of the section and the panel. |
| `ui.projectsEmpty` | `Nothing to take on just now.`, with nothing on offer or under way. |
| `ui.projectChance` | `{n}% chance`. |
| `ui.projectTurn`, `ui.projectTurns` | `Takes 1 turn` and `Takes {n} turns`. |
| `ui.projectLastTurn`, `ui.projectLeft` | `Done this turn` and `{n} turns to go`. |
| `ui.projectWho` | `Who’s going?`, over the people who could go. |
| `ui.projectNobody` | `There’s nobody to send.` |

The buttons and the refusals are the plugin's own [strings](/docs/reference/strings), such as `projects/start`.

### ProjectBoard

Renders the projects under way, then the one being planned, or the ones on offer while nothing is planned. Its signature is in [`ProjectBoard`](/docs/api/plugin-projects#projectboard).

`title={false}` leaves its heading off. `offers={false}` leaves out what's on offer, for a game that plans each project from a button elsewhere, and the board then shows only while something is planned or under way. It renders nothing in a game without the plugin. A game replaces it as `ProjectBoard` in [`components`](/docs/reference/react/components#components). Its parts are under [Projects](/docs/reference/react/parts#projects).

### ProjectsSection

Renders the side column's Projects section, a button that opens the `ProjectBoard` in a dialog. Its signature is in [`ProjectsSection`](/docs/api/plugin-projects#projectssection).

### useProjects

Returns the [`ProjectsView`](#projectsview) from the running game, or `null` in a game without the plugin. It re-renders when the view changes. Its signature is in [`useProjects`](/docs/api/plugin-projects#useprojects).

::include[../../../../../snippets/react/use-projects.tsx]

## Functions

The helpers are properties of `projects` and write its calls, typed:

- **`projects.onThis(entity)`** and **`projects.busy(entity)`** return the [conditions](#conditions) on a person.
- **`projects.running(...)`**, **`projects.done(...)`** and **`projects.failed(...)`** return the conditions on projects, from `{ project, on }` and a range.
- **`projects.plan(id, on)`**, **`projects.pick(who)`**, **`projects.drop(who)`**, **`projects.start()`** and **`projects.cancel(key)`** return the [commands](#commands).
- **`projects.open()`** returns the effect that opens the `projects` [panel](/docs/reference/panels).

### projectsOf

Returns the game's projects from `data.projects.projects`, merged from its content and packs, in order. Its signature is in [`projectsOf`](/docs/api/plugin-projects#projectsof).

### projectOf

Returns the project with an id, or `undefined` when the game has none. Its signature is in [`projectOf`](/docs/api/plugin-projects#projectof).

## Checks

When the game loads, the plugin reports problems with its content and its calls:

| Problem | Cause |
|---|---|
| `turns must be a whole number, 1 or more` | A project's `turns` is a number below 1, or not whole. |
| `chance must be from 0 to 100` | A project's `chance` is a number outside that. |
| `who takes at most 2 and at least 3` | `max` is less than `min`. |
| `its name can't use $street: it's shown before a target is chosen` | A `name` or `description` uses the target's name. |
| `unknown project "stal"` | A call names a project the game doesn't have. |

The [content checker](/docs/reference/checks) also looks inside each project's selections, conditions, amounts and effects, with any entity of the target's kind as the target.
