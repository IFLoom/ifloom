---
title: "@ifloom/plugin-projects"
description: "Every export of @ifloom/plugin-projects and its /react subpath: its signature and its fields."
---
Generated from the source of `@ifloom/plugin-projects` and `@ifloom/plugin-projects/react` and its TSDoc by `npm run api-docs`. Each export links to the page that explains it, where one does.

## @ifloom/plugin-projects

- Functions: [`projectOf`](#projectof), [`projects`](#projects), [`projectsOf`](#projectsof)
- Types: [`ProjectDef`](#projectdef), [`ProjectEntity`](#projectentity), [`ProjectOffer`](#projectoffer), [`ProjectPeople`](#projectpeople), [`ProjectPerson`](#projectperson), [`ProjectPlan`](#projectplan), [`ProjectsPanel`](#projectspanel), [`ProjectsState`](#projectsstate), [`ProjectsView`](#projectsview), [`ProjectUnderWay`](#projectunderway), [`RunningProject`](#runningproject)

### ProjectDef

Type. Explained in [Projects](/docs/reference/plugins/projects#projectdef).

A project the game declares in `data.projects.projects`. Every field but `name` and `description` can name its target,
as `'$'` or by the name `on` gives it.

```ts shape
import type { ProjectDef } from '@ifloom/plugin-projects'
type ProjectDef = {
  id: string
  name: string
  description?: string
  image?: string
  on?: string | Select
  who?: ProjectPeople
  when?: Condition
  blocked?: Blocked[]
  cost?: ActionCost
  turns: Amount
  chance?: Amount
  starts?: EffectRef[]
  done?: EffectRef[]
  failed?: EffectRef[]
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `id` | `string` |  |  | The project's id, unique among the game's projects. |
| `name` | `string` |  |  | The project's name, such as "Repaint the front". |
| `description` | `string` | yes |  | The project's description, a line on what it involves. |
| `image` | `string` | yes |  | The project's picture, a path in the game's `art/` folder. |
| `on` | `string \|` [`Select`](/docs/api/engine#select) | yes |  | The entities the project can be done on, a kind or a `Select`, one at a time. `{ of: 'street', as: 'street' }` makes `$street` the one chosen. Left out, the project has no target. |
| `who` | [`ProjectPeople`](#projectpeople) | yes |  | The people who can go on it. Those busy on another project can't. Left out, the player does it alone. |
| `when` | [`Condition`](/docs/api/engine#condition) | yes |  | The condition under which the project is offered. Always, if left out. |
| `blocked` | [`Blocked[]`](/docs/api/engine#blocked) | yes |  | The rules that refuse it for now, each with its reason. One with `hide` leaves the project off. |
| `cost` | [`ActionCost`](/docs/api/engine#actioncost) | yes |  | The stats it spends as it starts. |
| `turns` | [`Amount`](/docs/api/engine#amount) |  |  | The number of turns it takes, 1 or more, worked out as it starts. |
| `chance` | [`Amount`](/docs/api/engine#amount) | yes |  | The chance that it comes off, from 0 to 100, fixed as it starts. It always comes off if left out. |
| `starts` | [`EffectRef[]`](/docs/api/engine#effectref) | yes |  | The effects that run as it starts, after its cost. |
| `done` | [`EffectRef[]`](/docs/api/engine#effectref) | yes |  | The effects that run when it comes off. |
| `failed` | [`EffectRef[]`](/docs/api/engine#effectref) | yes |  | The effects that run when it doesn't, or when everyone on it has left the game. |

### ProjectEntity

Type. Explained in [Projects](/docs/reference/plugins/projects#projectentity).

An entity in the projects' view, a target or a person.

```ts shape
import type { ProjectEntity } from '@ifloom/plugin-projects'
type ProjectEntity = {
  ref: string
  name: string
  image?: string
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `ref` | `string` |  |  | The entity's reference. |
| `name` | `string` |  |  | The entity's name. |
| `image` | `string` | yes |  | The entity's picture's path, through `artSrc`. Left out when it has none. |

### projectOf

Function. Explained in [Projects](/docs/reference/plugins/projects#projectof).

Returns the project with this id, or undefined when the game has none.

```ts shape
import { projectOf } from '@ifloom/plugin-projects'
function projectOf(game: Game, id: string): ProjectDef | undefined
```

Uses: [`Game`](/docs/api/engine#game), [`ProjectDef`](#projectdef).

### ProjectOffer

Type. Explained in [Projects](/docs/reference/plugins/projects#projectoffer).

A project the player can plan, in `ProjectsView.offers`.

```ts shape
import type { ProjectOffer } from '@ifloom/plugin-projects'
type ProjectOffer = {
  id: string
  name: string
  description: string
  image: string | null
  price: Price | null
  plan: RenderedChoice | null
  targets: (ProjectEntity & { plan: RenderedChoice })[]
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `id` | `string` |  |  | The project's id. |
| `name` | `string` |  |  | The project's name. |
| `description` | `string` |  |  | The project's description, or an empty string. |
| `image` | `string \| null` |  |  | The project's picture's path, through `artSrc`. Null when it has none. |
| `price` | [`Price`](/docs/api/engine#price) `\| null` |  |  | The price of starting it, or null when it's free. |
| `plan` | [`RenderedChoice`](/docs/api/engine#renderedchoice) `\| null` |  |  | The choice that plans it. Null for a project with targets, which has one on each. |
| `targets` | `(`[`ProjectEntity`](#projectentity) `& { plan:` [`RenderedChoice`](/docs/api/engine#renderedchoice) `})[]` |  |  | The entities it can be done on, each with the choice that plans it there. Empty for a project with no target. |

### ProjectPeople

Type. Explained in [Projects](/docs/reference/plugins/projects#projectpeople).

The people a project takes, a selection of entities with how many. Its `where` can name the project's target by the
name `on` gives it.

```ts shape
import type { ProjectPeople } from '@ifloom/plugin-projects'
type ProjectPeople = {
  min?: Amount
  max?: Amount
  // …
}
```

Plugins add fields of their own to it, which their pages list.

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `min` | [`Amount`](/docs/api/engine#amount) | yes |  | The fewest people it takes. It's 1 if left out. |
| `max` | [`Amount`](/docs/api/engine#amount) | yes |  | The most people it takes. Any number if left out. |

### ProjectPerson

Type. Explained in [Projects](/docs/reference/plugins/projects#projectplan-and-projectperson).

A person who could go on the planned project, in `ProjectPlan.people`.

```ts shape
import type { ProjectPerson } from '@ifloom/plugin-projects'
type ProjectPerson = {
  ref: string
  name: string
  image?: string
  picked: boolean
  choice: RenderedChoice
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `ref` | `string` |  |  | The entity's reference. |
| `name` | `string` |  |  | The entity's name. |
| `image` | `string` | yes |  | The entity's picture's path, through `artSrc`. Left out when it has none. |
| `picked` | `boolean` |  |  | True when they're chosen. |
| `choice` | [`RenderedChoice`](/docs/api/engine#renderedchoice) |  |  | The choice that takes them on, or leaves them out when they're chosen. |

### ProjectPlan

Type. Explained in [Projects](/docs/reference/plugins/projects#projectplan-and-projectperson).

The project being planned, in `ProjectsView.plan`.

```ts shape
import type { ProjectPlan } from '@ifloom/plugin-projects'
type ProjectPlan = {
  id: string
  name: string
  description: string
  image: string | null
  on: ProjectEntity | null
  people: ProjectPerson[]
  min: number
  max: number | null
  turns: number
  chance: number | null
  start: RenderedChoice
  cancel: RenderedChoice
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `id` | `string` |  |  | The project's id. |
| `name` | `string` |  |  | The project's name. |
| `description` | `string` |  |  | The project's description, or an empty string. |
| `image` | `string \| null` |  |  | The project's picture's path, through `artSrc`. Null when it has none. |
| `on` | [`ProjectEntity`](#projectentity) `\| null` |  |  | The entity it's done on, or null when it has no target. |
| `people` | [`ProjectPerson[]`](#projectperson) |  |  | The people who could go, in order. Empty when the player goes alone. |
| `min` | `number` |  |  | The fewest people it takes, 0 when the player goes alone. |
| `max` | `number \| null` |  |  | The most people it takes, or null for any number. |
| `turns` | `number` |  |  | The number of turns it would take. |
| `chance` | `number \| null` |  |  | The chance with the people chosen so far, from 0 to 100. Null when it always comes off. |
| `start` | [`RenderedChoice`](/docs/api/engine#renderedchoice) |  |  | The choice that starts it, with its price. |
| `cancel` | [`RenderedChoice`](/docs/api/engine#renderedchoice) |  |  | The choice that drops the plan. |

### projects

Function. Explained in [Projects](/docs/reference/plugins/projects#projects).

Returns the projects plugin, for the game's `plugins`. Its helpers write its calls, such as
`projects.busy('staff:ana')` and `projects.plan('repaint')`.

Content declares the projects in `data.projects.projects`.

```ts shape
import { projects } from '@ifloom/plugin-projects'
function projects(): DefinedPlugin<ProjectsState, ProjectsView>
```

Uses: [`DefinedPlugin`](/docs/api/engine-plugin#definedplugin), [`ProjectsState`](#projectsstate), [`ProjectsView`](#projectsview).

| Helper | Signature | Description |
|---|---|---|
| `projects.open` | `():` [`Effect`](/docs/api/engine#effect) | Returns the effect that opens the `projects` panel. |
| `projects.plan` | `(id: string, on?: string):` [`CommandRef`](/docs/api/engine#commandref) | Returns the `projects/plan` command, which plans a project, on an entity if it has a target. |
| `projects.pick` | `(who: string):` [`CommandRef`](/docs/api/engine#commandref) | Returns the `projects/pick` command, which chooses someone for the plan. |
| `projects.drop` | `(who: string):` [`CommandRef`](/docs/api/engine#commandref) | Returns the `projects/drop` command, which leaves someone out of the plan. |
| `projects.start` | `():` [`CommandRef`](/docs/api/engine#commandref) | Returns the `projects/start` command, which pays for the plan and begins it. |
| `projects.cancel` | `(key?: string):` [`CommandRef`](/docs/api/engine#commandref) | Returns the `projects/cancel` command, which drops the plan, or calls off the project under way with this key. |
| `projects.onThis` | `(entity: string):` [`Condition`](/docs/api/engine#condition) | Returns the `projects/onThis` condition, which holds for the people on the project whose own fields ask it. |
| `projects.busy` | `(entity: string):` [`Condition`](/docs/api/engine#condition) | Returns the `projects/busy` condition, which holds for anyone on a project under way. |
| `projects.running` | `(asks?: Which \| undefined):` [`Condition`](/docs/api/engine#condition) | Returns the `projects/running` condition, which holds while a project is under way, or so many are. |
| `projects.done` | `(asks?: Which \| undefined):` [`Condition`](/docs/api/engine#condition) | Returns the `projects/done` condition, which holds once a project has come off, or has so many times. |
| `projects.failed` | `(asks?: Which \| undefined):` [`Condition`](/docs/api/engine#condition) | Returns the `projects/failed` condition, which holds once a project has failed, or has so many times. |

### projectsOf

Function. Explained in [Projects](/docs/reference/plugins/projects#projectsof).

Returns the game's projects, `data.projects.projects` from its content and packs, in declared order.

```ts shape
import { projectsOf } from '@ifloom/plugin-projects'
function projectsOf(game: Game): ProjectDef[]
```

Uses: [`Game`](/docs/api/engine#game), [`ProjectDef`](#projectdef).

### ProjectsPanel

Type.

The projects to show, all of them in `ProjectsView` and those on the open panel in its `panel`.

```ts shape
import type { ProjectsPanel } from '@ifloom/plugin-projects'
type ProjectsPanel = {
  offers: ProjectOffer[]
  plan: ProjectPlan | null
  running: ProjectUnderWay[]
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `offers` | [`ProjectOffer[]`](#projectoffer) |  |  | The projects on offer, in the order declared. |
| `plan` | [`ProjectPlan`](#projectplan) `\| null` |  |  | The project being planned, or null. |
| `running` | [`ProjectUnderWay[]`](#projectunderway) |  |  | The projects under way, in the order started. |

### ProjectsState

Type. Explained in [Projects](/docs/reference/plugins/projects#projectsstate).

The projects a save keeps for the player.

```ts shape
import type { ProjectsState } from '@ifloom/plugin-projects'
type ProjectsState = {
  plan: { project: string; on?: string; who: string[] } | null
  running: RunningProject[]
  started: number
  ended: { project: string; on?: string; done: number; failed: number }[]
  asked?: string[]
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `plan` | `{ project: string; on?: string; who: string[] } \| null` |  |  | The project being planned, with the people chosen so far, or null. |
| `running` | [`RunningProject[]`](#runningproject) |  |  | The projects under way, in the order started. |
| `started` | `number` |  |  | The number of projects ever started. |
| `ended` | `{ project: string; on?: string; done: number; failed: number }[]` |  |  | The number of times each project, on each target, has come off and failed. |
| `asked` | `string[]` | yes |  | The people on the project whose fields are being read. It's set only for as long as they are, never in a save. |

### ProjectsView

Type. Explained in [Projects](/docs/reference/plugins/projects#projectsview).

The projects as the player sees them, in `view.plugins.projects`.

```ts shape
import type { ProjectsView } from '@ifloom/plugin-projects'
type ProjectsView = {
  offers: ProjectOffer[]
  plan: ProjectPlan | null
  running: ProjectUnderWay[]
  panel: ProjectsPanel | null
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `offers` | [`ProjectOffer[]`](#projectoffer) |  |  | The projects on offer, in the order declared. |
| `plan` | [`ProjectPlan`](#projectplan) `\| null` |  |  | The project being planned, or null. |
| `running` | [`ProjectUnderWay[]`](#projectunderway) |  |  | The projects under way, in the order started. |
| `panel` | [`ProjectsPanel`](#projectspanel) `\| null` |  |  | The projects on the open `projects` panel, or null while it's closed. What's on offer is left out while one is being planned. |

### ProjectUnderWay

Type. Explained in [Projects](/docs/reference/plugins/projects#projectunderway).

A project under way, in `ProjectsView.running`.

```ts shape
import type { ProjectUnderWay } from '@ifloom/plugin-projects'
type ProjectUnderWay = {
  key: string
  id: string
  name: string
  on: ProjectEntity | null
  who: ProjectEntity[]
  turns: number
  left: number
  chance: number | null
  cancel: RenderedChoice
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `key` | `string` |  |  | The key that tells it apart from the others under way, for the `projects/cancel` command. |
| `id` | `string` |  |  | The project's id. |
| `name` | `string` |  |  | The project's name. |
| `on` | [`ProjectEntity`](#projectentity) `\| null` |  |  | The entity it's done on, or null when it has no target. |
| `who` | [`ProjectEntity[]`](#projectentity) |  |  | The people on it who are still in the game. |
| `turns` | `number` |  |  | The number of turns it takes. |
| `left` | `number` |  |  | The number of turns still to go. |
| `chance` | `number \| null` |  |  | The chance it was started with, from 0 to 100. Null when it always comes off. |
| `cancel` | [`RenderedChoice`](/docs/api/engine#renderedchoice) |  |  | The choice that calls it off. |

### RunningProject

Type. Explained in [Projects](/docs/reference/plugins/projects#runningproject).

A project under way, as a save keeps it.

```ts shape
import type { RunningProject } from '@ifloom/plugin-projects'
type RunningProject = {
  n: number
  project: string
  on?: string
  who: string[]
  turns: number
  left: number
  chance: number | null
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `n` | `number` |  |  | The project's number, counted from 1 in the order started, which also seeds its draw. |
| `project` | `string` |  |  | The project's id in `data.projects.projects`. |
| `on` | `string` | yes |  | The entity it's done on, for a project with a target. |
| `who` | `string[]` |  |  | The people on it, as references. |
| `turns` | `number` |  |  | The number of turns it takes. |
| `left` | `number` |  |  | The number of turns still to go. |
| `chance` | `number \| null` |  |  | The chance it was started with, from 0 to 100, or null when it always comes off. |

## @ifloom/plugin-projects/react

- Components: [`ProjectsSection`](#projectssection)
- Functions: [`useProjects`](#useprojects)
- Constants: [`ProjectBoard`](#projectboard), [`PROJECTS_WORDS`](#projects_words), [`projectsUi`](#projectsui)

### ProjectBoard

Const. Explained in [Projects](/docs/reference/plugins/projects#projectboard).

Renders the projects under way, then the one being planned, or the ones on offer while nothing is.

`title={false}` leaves the heading off, and `offers={false}` the list of what's on offer, for a game that starts each
from somewhere else, such as a button on each street.

A plan shows who could go, each a button to press, and the chance as people are chosen. A refused button shows the
engine's reason. It renders nothing in a game without the plugin.

```ts shape
import { ProjectBoard } from '@ifloom/plugin-projects/react'
const ProjectBoard: ComponentType<{ className?: string; title?: string | false; offers?: boolean; }>
```

### PROJECTS_WORDS

Const. Explained in [Projects](/docs/reference/plugins/projects#projects_words).

The projects plugin's words in English, keyed by name. A game rewords any of them with `ui.<key>` in its strings.

```ts shape
import { PROJECTS_WORDS } from '@ifloom/plugin-projects/react'
const PROJECTS_WORDS: {
  projects: 'Projects'
  projectsEmpty: 'Nothing to take on just now.'
  projectChance: '{n}% chance'
  projectTurn: 'Takes 1 turn'
  projectTurns: 'Takes {n} turns'
  projectLastTurn: 'Done this turn'
  projectLeft: '{n} turns to go'
  projectWho: 'Who’s going?'
  projectNobody: 'There’s nobody to send.'
}
```

| Field | Type | Optional | Default | Description |
|---|---|---|---|---|
| `projects` | `'Projects'` |  |  | The title of the projects' section and their panel. |
| `projectsEmpty` | `'Nothing to take on just now.'` |  |  | The line the board shows with nothing on offer and nothing under way. |
| `projectChance` | `'{n}% chance'` |  |  | The chance that a project comes off, `{n}` from 0 to 100. |
| `projectTurn` | `'Takes 1 turn'` |  |  | The time a project takes when it's one turn. |
| `projectTurns` | `'Takes {n} turns'` |  |  | The time a project takes, `{n}` turns. |
| `projectLastTurn` | `'Done this turn'` |  |  | The time a project has to go when this turn is its last. |
| `projectLeft` | `'{n} turns to go'` |  |  | The time a project has to go, `{n}` turns. |
| `projectWho` | `'Who’s going?'` |  |  | The question over the people who could go. |
| `projectNobody` | `'There’s nobody to send.'` |  |  | The line in place of the people when nobody in the game can go. |

### ProjectsSection

Component. Explained in [Projects](/docs/reference/plugins/projects#projectssection).

Renders the default layout's Projects section, a button that opens the `ProjectBoard` in a dialog. It's hidden in a game without the plugin.

```ts shape
import { ProjectsSection } from '@ifloom/plugin-projects/react'
function ProjectsSection(): JSX.Element | null
```

### projectsUi

Const. Explained in [Projects](/docs/reference/plugins/projects#projectsui).

The projects plugin's React UI, for `plugins` on `mountGame` or `GameProvider`. It adds the `ProjectsSection` to the
sidebar, renders the `projects` panel as a `ProjectBoard`, and adds the plugin's words.

```ts shape
import { projectsUi } from '@ifloom/plugin-projects/react'
const projectsUi: PluginUi
```

Uses: [`PluginUi`](/docs/api/react-kit#pluginui).

### useProjects

Function. Explained in [Projects](/docs/reference/plugins/projects#useprojects).

Returns the projects plugin's view from the running game, or null in a game without the plugin. It re-renders when
the view changes.

```ts shape
import { useProjects } from '@ifloom/plugin-projects/react'
function useProjects(): ProjectsView | null
```

Uses: [`ProjectsView`](#projectsview).
