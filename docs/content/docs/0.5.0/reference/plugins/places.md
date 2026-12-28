---
title: "Places"
description: "The places plugin gives a game a map of locations with exits between them, and keeps track of where the player is."
---
`@ifloom/plugin-places` gives a game a map of [locations](/docs/0.5.0/reference/glossary#location) with exits between them, and keeps track of where the player is. A location is an [entity](/docs/0.5.0/reference/glossary#entity) carrying the `places/location` trait, so a mod adds or changes one as it would any entity. While no scene is open, the plugin fills the [room](/docs/0.5.0/reference/glossary#room) with the location the player is at, its actions, its exits and the things lying there.

Places is an optional shortcut. A game in the Twine style moves the player by opening a scene per room and keeps where things lie in [kv keys](/docs/0.5.0/reference/state#kv); places saves writing that for every room. Things lie in locations by the `places/lies` trait, can stay hidden until a condition holds, and picking one up hands it over with [`receive`](/docs/0.5.0/reference/effects#receive), so whichever [receiver](/docs/0.5.0/reference/glossary#receiver) the game has keeps it. Without a receiver, picking up just takes the thing off the floor, and its `onPickUp` can set a kv key. Places needs no other plugin, and its conditions read the [calendar](/docs/0.5.0/reference/plugins/calendar)'s for opening hours. The [cast](/docs/0.5.0/reference/plugins/cast), the [inventory](/docs/0.5.0/reference/plugins/inventory), the [shop](/docs/0.5.0/reference/plugins/shop), [jobs](/docs/0.5.0/reference/plugins/jobs) and [debug](/docs/0.5.0/reference/plugins/debug) ask it where the player is. [Entities, things and traits](/docs/0.5.0/explanation/entities-and-traits#locations-characters-and-vendors-are-entities) explains why a location is an entity, [Add a plugin](/docs/0.5.0/how-to/add-a-plugin) installs it, and [Add a location](/docs/0.5.0/how-to/add-a-location) builds one.

In the showcase: `examples/showcase/src/story/`, where each area's file declares its location, with opening hours on the café and the office and a layered picture in the café.

```ts
import {
  places,
  locationsOf,
  locationOf,
  lyingCount,
  LOCATION,
  type Arrival,
  type ExitView,
  type Lies,
  type LyingView,
  type Place,
  type PlaceDef,
  type PlacesOptions,
  type PlacesState,
  type PlacesView,
  type PlaceView,
} from '@ifloom/plugin-places'
```

## places

The plugin's factory, which returns the plugin with the id `places`. Every field of its result is in [`places`](/docs/0.5.0/api/plugin-places#places), and its helpers are listed under [Functions](#functions).

List places after the calendar. The view joins plugins' [labels](/docs/0.5.0/reference/plugin-api#label) in the order `plugins` lists them, so the header then reads `Day 1 · Monday morning · High Street`. `read` and `write` on the plugin come from [`DefinedPlugin`](/docs/0.5.0/reference/plugin-api#definedplugin), and `write` puts the player somewhere without a command.

```ts
import { loadGame, startingState, type Content } from '@ifloom/engine'
import { calendar } from '@ifloom/plugin-calendar'
import { places } from '@ifloom/plugin-places'

declare const town: Content

const map = places({ start: 'flat' })
const { game } = loadGame([town], { id: 'small-town', title: 'Small Town', plugins: [calendar(), map] })

map.read(startingState(game), game) // { at: 'flat', floor: {}, found: [] }
```

### PlacesOptions

The plugin's settings. Every field is in [`PlacesOptions`](/docs/0.5.0/api/plugin-places#placesoptions).

`start` is the id of the location a new game starts at. With none, the player starts nowhere, the room shows only the game's title and its actions, and [`places/go`](#placesgo) is refused until a [`places/move`](#placesmove) puts the player on the map. `onPickUp` runs each time the player picks anything up, after the thing's own, with `'$'` as the thing. The options are code, so a mod can't change them, and everything a mod could change is in each location's trait and each thing's.

## Content

### PlaceDef

A location the game declares in `entities`, written with `places.location()`: the entity's fields and the [`Place`](#place) trait's fields side by side. Every field is in [`PlaceDef`](/docs/0.5.0/api/plugin-places#placedef).

`places.location()` returns an [`EntityDef`](/docs/0.5.0/reference/entities#entitydef) of the kind `location` with the trait's fields in `traits['places/location']`. `of` makes the location an entity of another kind, such as a boat the player can step aboard. The entity's `name` is shown on the exit, as the room's title and in the label, and its `description`, `image` and `tags` reach the view as written. `ui` is left out, because a location's `ui` is the room's, in the trait.

```ts
import { places } from '@ifloom/plugin-places'

export const cafe = places.location({ id: 'cafe', name: 'The Corner Café', description: 'Café', exits: ['high-street'], body: [{ prose: 'place.cafe' }] })
// { id: 'cafe', of: 'location', name: 'The Corner Café', description: 'Café',
//   traits: { 'places/location': { exits: ['high-street'], body: [{ prose: 'place.cafe' }] } } }
```

The loader merges entities by reference, so a pack's `location:cafe` replaces the game's café whole. A pack that changes only the exits or the body gives a [`traits`](/docs/0.5.0/reference/content#traits) row instead, which replaces the whole trait and keeps the entity's name and picture.

### LOCATION

The kind `places.location()` gives each location, `'location'`. Its value is in [`LOCATION`](/docs/0.5.0/api/plugin-places#location).

The plugin declares the kind in its own content. It is [`unique`](/docs/0.5.0/reference/entities#unique), so each location is one particular place. It isn't [`listed`](/docs/0.5.0/reference/entities#listed), so locations stay out of `view.entities` and reach the view through the plugin's own. A game can redeclare the kind, to list the locations say, and keeps what it leaves out.

A location of this kind is named by its bare id in the plugin's calls, `places.go('hall')`, and its entity is `location:hall`, which `places.locationRef('hall')` writes. A location of another kind is named by its whole reference everywhere, as in `places.go('vessel:ferry')`.

## Traits

### Place

The `places/location` trait, which makes any entity carrying it a location the player can be at. Every field is in [`Place`](/docs/0.5.0/api/plugin-places#place). The plugin types it in `TraitRegistry`, so [`traitOf`](/docs/0.5.0/reference/entities#traitof) reads a `Place`.

| Field | Meaning |
|---|---|
| `exits` | The locations one step away, by id. Exits are one-way, so the location at the other end lists the way back. |
| `blocked` | Entries that refuse walking in while their `when` holds. The first that holds gives the [reason](/docs/0.5.0/reference/actions#reason), which is both the refusal and the exit's `disabled` line, so put the most particular entry first. With `hide: true` the exit is left off the screen while the entry holds. |
| `body` | The [blocks](/docs/0.5.0/reference/scenes#block) the room shows while no scene is open. The plugin renders them under the location's own id, so a `variants` block keeps a rotation for each location. The location entity's `image` is the room's picture, `view.scene.image`, which the React UI shows above the words as a banner. |
| `actions` | The location's [actions](/docs/0.5.0/reference/actions#actiondef), offered before the game's own while no scene is open, priced and refused like them. A room's action is sent as `{ type: 'action', id: 'places/<id>' }`. |
| `parent` | The location it is inside, such as a back room's café, which [`places/within`](#placeswithin) follows. |
| `picture` | A [layered picture](/docs/0.5.0/reference/media#picturedef) with hotspots. A hotspot sends a `command`, because a room has no choices. |
| `audio` | The tracks that play on background [channels](/docs/0.5.0/reference/audio#channeldef) while the player is here, by channel, with `null` to silence one. |
| `ui` | [UI hints](/docs/0.5.0/reference/ui-hints) for the room, carried to `view.scene.ui`. The room's `view.scene.key` is `room:<id>`, so walking to another location counts as a new screen. |

`blocked` only stops the player walking in. A player already inside when an entry starts to hold stays there, so a [trigger](/docs/0.5.0/reference/triggers) with a `places.move` effect sends them out. A location's opening hours are `blocked` entries written with the calendar's conditions, as on the showcase's office:

```ts
import { calendar } from '@ifloom/plugin-calendar'
import { places } from '@ifloom/plugin-places'

export const office = places.location({
  id: 'office',
  name: 'The Office',
  description: 'Work',
  exits: ['high-street'],
  blocked: [
    { when: calendar.weekday(5, 6), reason: 'Shut at weekends.' },
    { when: { not: calendar.period('morning', 'afternoon') }, reason: 'Closed. Opens tomorrow morning.' },
  ],
  body: [{ prose: 'place.office' }],
})
```

A location's picture renders into its view as `location.picture`, through the engine's [`pictureView`](/docs/0.5.0/reference/view#pictureview). The plugin keeps a pool's pick under the location's id, so the picture looks the same each visit. A hotspot is refused with the same reason as a button for its command, and the hotspots are left out while a scene is open or a lock stops everything. `view.scene.picture` stays `null` in the room, because a location's picture is only in `view.plugins.places`.

A location's `audio` is the third of four levels, after an [`audio`](/docs/0.5.0/reference/effects#audio) effect and an open scene's `audio`, and before the game's default. A location inside another doesn't take its parent's audio, and nothing plays from places while the player is nowhere.

### Arrival

The effects that run as the player walks into a location by an exit, in the trait's `arrive`. Every field is in [`Arrival`](/docs/0.5.0/api/plugin-places#arrival).

After [`places/go`](#placesgo) puts the player there, the effects apply in order while `when` holds, or always with no `when`. They run on `places/go` only, never after a `places/move`. The content checker checks them as `trait places/location on location:park · arrive: …`.

```ts
import { places } from '@ifloom/plugin-places'

export const park = places.location({
  id: 'park',
  name: 'Riverside Park',
  exits: ['high-street'],
  body: [{ prose: 'place.park' }],
  arrive: { when: { not: { kv: 'sawPark' } }, effects: [{ kv: 'sawPark', to: true }, { scene: 'park.ducks' }] },
})
```

### Lies

The data of the `places/lies` trait, where a thing starts lying. Its type is in [`Lies`](/docs/0.5.0/api/plugin-places#lies).

The short form is the location's id, `'kitchen'`. The full form is `{ at, count?, when?, onFind?, onPickUp? }`:

- `count` is how many lie there, 1 if left out.
- `when` is a condition, with `'$'` as the thing, that must hold before the player can see it or pick it up, such as `{ stat: 'perception', gte: 5 }`. Any condition works, so a game without stats gates it on a kv key, the time or a quest. Once found, it stays found.
- `onFind` runs once, the first time the player is there while `when` holds. It needs a `when`.
- `onPickUp` runs each time the player picks one up, after it's received, before the game-wide `onPickUp`.

`places.lies(at, { count, when, onFind, onPickUp }?)` writes the trait. Places checks after every command, so a thing hidden at the start of the game doesn't show until the first command. A game that wants a "search the room" button writes a choice that sets the kv key the `when` reads.

```ts
import type { Content } from '@ifloom/engine'
import { places } from '@ifloom/plugin-places'

export const hall: Content = {
  kinds: [{ id: 'item', label: 'Thing' }],
  entities: [
    { id: 'parcel', of: 'item', name: 'parcel', traits: { ...places.lies('hall') } },
    { id: 'key', of: 'item', name: 'key', traits: { ...places.lies('hall', { when: { kv: 'searchedHall' }, onFind: [{ kv: 'foundKey', to: true }] }) } },
  ],
}
```

## Effects

### places/move

Puts the player at a location at once and closes any open scene. No exit is needed and nothing refuses it, so it moves the player from nowhere or into a `blocked` location. The location's `arrive` doesn't run. A location the game doesn't have does nothing, and the scene stays open.

```ts fragment
{ 'places/move': { location: 'cafe' } } // places.move('cafe')
```

### places/put

Puts `by` of a thing (1 if left out) down where the player is, or `at` a location. A negative `by` takes some away. It does nothing while the player is nowhere. The inventory's [`drop`](/docs/0.5.0/reference/plugins/inventory#inventorydrop) runs it, so a dropped thing lies where the player is.

```ts fragment
{ 'places/put': { entity: 'item:paper' } } // places.put('item:paper')
```

## Conditions

Each condition is a [plugin call](/docs/0.5.0/reference/custom#plugincall), written by the helper beside it. A single location works in place of the list. None holds while the player is nowhere, and in a game without places every one is false.

### places/at

Holds while the player is at one of the named locations.

```ts fragment
{ 'places/at': { location: ['cafe', 'park'] } } // places.at('cafe', 'park')
```

### places/within

Holds while the player is at one of the named locations or anywhere inside one, following each location's `parent`. In a back room whose parent is the café, `places.within('cafe')` holds and `places.at('cafe')` doesn't.

```ts fragment
{ 'places/within': { location: ['cafe'] } } // places.within('cafe')
```

### places/away

Holds while the player is at none of the named locations, or nowhere. It differs from `{ not: places.at(...) }` in a game without places, where it never holds. So a `blocked` entry written with it, as `places.onlyAt()` writes, refuses nothing in a game without places, which is what a plugin that cooperates with places wants.

```ts fragment
{ 'places/away': { location: ['cafe'] } } // places.away('cafe')
```

## Commands

### places/go

Walks through an exit to the named location, closes an open [panel](/docs/0.5.0/reference/panels), such as a vendor's counter, and then applies its [`arrive`](#arrival). It lists no effects, so a lock with `effect` doesn't see it and no plugin prices it. A lock names it `places/go`, or `places/*`.

```ts fragment
{ 'places/go': { id: 'cafe' } } // places.go('cafe')
```

The plugin refuses it, in this order:

1. With `Finish this first.` ([`finishFirst`](/docs/0.5.0/reference/strings#refusals)) while a scene is open.
2. With `There is no such place.` (`places/noSuchPlace`) when the game has no location with that id.
3. With `You are already here.` (`places/alreadyHere`) when the player is there.
4. With the reason of the destination's first `blocked` entry that holds.
5. With `You cannot get there from here.` (`places/cannotGetThere`) when the destination isn't one of the current location's `exits`, or the player is nowhere.

Since `blocked` comes before the exits, a closed café says it's closed even from across town.

### places/pickUp

Takes one of a thing off the floor where the player is, gives it to whoever the player is playing with [`receive`](/docs/0.5.0/reference/effects#receive), then runs the thing's `onPickUp` and the game-wide `onPickUp`. It lists those effects, so a lock with `effect` sees them. In a game with no receiver, the thing just leaves the floor.

```ts fragment
{ 'places/pickUp': { id: 'item:paper' } } // places.pickUp('item:paper')
```

The plugin refuses it with `Finish this first.` while a scene is open, `There is no such thing.` (the engine's `noSuchThing`) for a thing the game doesn't have, and `There is no paper here.` (`places/notLyingHere`) when none lies here, or it's hidden and not yet found.

## Queries

Other plugins ask these through their context's [`query`](/docs/0.5.0/reference/plugin-queries#query), and content can't. Places declares them all in its `QueryRegistry`, so they're typed in a game that imports it. A plugin that doesn't import it gives the answer's type, as in [Queries and partners](/docs/0.5.0/reference/plugin-queries#queries).

| Key | Meaning |
|---|---|
| `places/here` | The id of the location the player is at, or `null`. The cast asks it to find who is in the room. |
| `places/known` | Whether the game has a location with the id or reference given as `{ location }`. The cast asks it to check its characters' locations. |
| `places/all` | Every location the game has now, each its [`Place`](#place) trait with its `id` and `ref`. |
| `places/exits` | The current location's `exits` as listed, leaving out any the game doesn't have, and empty when nowhere. |

A delivery plugin hands over parcels only at the flat when the game has places:

```ts
import { definePlugin } from '@ifloom/engine/plugin'

export const parcels = definePlugin<{ waiting: number }>({
  id: 'parcels',
  version: 1,
  start: () => ({ waiting: 0 }),
  conditions: {
    canCollect: (_state, _args, { slice, query }) => {
      const here = query<string | null>('places/here')
      return slice.waiting > 0 && (here === undefined || here === 'flat')
    },
  },
})
```

## Values

Prose prints these as tokens. Each is empty while the player is nowhere.

| Key | Meaning |
|---|---|
| `{{places/name}}` | The current location's `name`, such as `High Street`. |
| `{{places/description}}` | The current location's `description`, such as `Small Town`, and empty with none. |

## State

### PlacesState

What a save keeps at `state.plugins.places`. `at` is the location's id, or `null` while the player is nowhere. `floor` holds the counts of things lying in each location that play changed, 0 included, and the plugin reads the rest from each thing's `places/lies`. `found` lists the hidden things the player has found. Every field is in [`PlacesState`](/docs/0.5.0/api/plugin-places#placesstate).

Code reads it with `places.where(state, game)`, which reads a save with no places state yet as the plugin's `start`. A UI reads [`PlacesView`](#placesview) instead.

## View

While no scene is open, the plugin's room [`scene`](/docs/0.5.0/reference/plugin-views#scene) fills `view.scene` with the location's `name` as the title and its `body` as the words, keyed `room:<id>`. Its [`actions`](/docs/0.5.0/reference/plugin-views#actions) put the location's actions in `view.actions` ahead of the game's, and its [`label`](/docs/0.5.0/reference/plugin-api#label) adds the location's `name` to `view.when`. While the player is nowhere the plugin has no room scene, no actions and no label.

### PlacesView

The location, its exits and the things lying there as the player sees them, in `view.plugins.places`. Every field is in [`PlacesView`](/docs/0.5.0/api/plugin-places#placesview).

`location` is `null` while the player is nowhere. `exits` and `things` are empty while a scene is open or a lock stops everything ([`lockedOut`](/docs/0.5.0/reference/locks#lockedout)). An exit is left out when its location doesn't exist, when the first lock that stops `places/go` to it has `hide`, or when one of its location's `blocked` entries with `hide: true` holds. Any other exit is shown, refused with its reason if the player can't take it.

```ts fragment
{
  location: { id: 'flat', ref: 'location:flat', name: 'Your flat', description: 'Home', tags: [], image: null, picture: null },
  exits: [{ id: 'high-street', label: 'High Street', ref: 'location:high-street', description: 'Small Town', tags: ['outdoors'], image: null, command: places.go('high-street') }],
  things: [],
}
```

### PlaceView

The location the player is at, in `view.plugins.places.location`. Every field is in [`PlaceView`](/docs/0.5.0/api/plugin-places#placeview).

`id` is the bare id for a location of the `location` kind and the whole reference for any other. `name` and `description` have their tokens filled, `image` goes through [`artSrc`](/docs/0.5.0/reference/prose#artsrc), and `picture` is the location's [`PictureView`](/docs/0.5.0/reference/media#pictureview), or `null`.

### ExitView

One exit as a [`RenderedChoice`](/docs/0.5.0/reference/view#renderedchoice) that sends `places.go(id)`, so a UI renders it as any other button. Every field is in [`ExitView`](/docs/0.5.0/api/plugin-places#exitview).

The exit's `id` and `label` are the destination's id and `name`, and `ref`, `description`, `tags` and `image` are the destination's. `disabled` is the refusal the command would get now, such as `Closed. Opens tomorrow morning.`, and `warning` is a plugin guard's soft refusal.

### LyingView

One thing lying where the player is, in `view.plugins.places.things`. Every field is in [`LyingView`](/docs/0.5.0/api/plugin-places#lyingview).

The things are what lies at the location, in the game's order of its entities, with `count` for how many. A hidden thing not yet found isn't listed, and nor is one whose [`visible`](/docs/0.5.0/reference/entities#entitydef) condition doesn't hold. `pickUp` is a button labelled with the `places/pickUp` string that sends `places.pickUp(ref)`. A thing gets into a room from its [`places/lies`](#lies) trait, from a [`places/put`](#placesput), or from the inventory's `drop`.

[Render the location and its exits](/docs/0.5.0/how-to/render/world-plugins#render-the-location-and-its-exits) renders this view in Plain JS, React and Vue.

## React UI

The React UI is optional: the `@ifloom/plugin-places/react` subpath renders places for a game that uses [`@ifloom/react`](/docs/0.5.0/reference/react), and a game rendered another way never loads it. [Show plugins in the React UI](/docs/0.5.0/how-to/react/show-plugin-uis) adds it to a game.

### placesUi

The plugin's [`PluginUi`](/docs/0.5.0/reference/react/kit#pluginui), listed in `mountGame`'s `plugins`. It puts [`LocationCard`](#locationcard) and [`Exits`](#exits) in the story, before the room's actions. Its type is in [`placesUi`](/docs/0.5.0/api/plugin-places#placesui).

### LocationCard

Renders the location from `view.plugins.places`: its picture as a [`LayeredPicture`](/docs/0.5.0/reference/react/components#layeredpicture), its name and description, and the things lying there with a **Pick up** button each. Its props are in [`LocationCard`](/docs/0.5.0/api/plugin-places#locationcard).

It renders nothing in a game without places or while the player is nowhere. A game replaces it as `LocationCard` in [`components`](/docs/0.5.0/reference/react/components#components). Its parts are `location`, `location-name`, `location-text`, `location-things`, `location-thing` (with `data-thing`), `location-thing-name` and `location-thing-pick`.

### Exits

Renders an outline button for each exit in `view.plugins.places.exits`, each sending its own command and carrying `data-exit`. Its props are in [`Exits`](/docs/0.5.0/api/plugin-places#exits).

An exit's refusal or warning is in the button's `title`, shown on hover, rather than printed under it as a choice's is. It renders nothing without places or with no exits. A game replaces it as `Exits` in `components`, and its parts are `exits` and `exit`.

### usePlaces

Returns the places view from the running game with a `go` and a `pickUp` that send the exit's and the thing's own commands, or `null` in a game without the plugin. It re-renders when the view changes. Its signature is in [`usePlaces`](/docs/0.5.0/api/plugin-places#useplaces).

### PlacesControls

The value `usePlaces` returns, a [`PlacesView`](#placesview) with `go(id)` and `pickUp(ref)`. Every field is in [`PlacesControls`](/docs/0.5.0/api/plugin-places#placescontrols). Each returns the runner's [`Result`](/docs/0.5.0/reference/common#result), so a refusal comes back with its reason.

```tsx
import { usePlaces } from '@ifloom/plugin-places/react'

export function ExitList() {
  const places = usePlaces()
  if (!places) return null
  return (
    <ul>
      {places.exits.map((exit) => (
        <li key={exit.id}>
          <button disabled={Boolean(exit.disabled)} onClick={() => places.go(exit.id)}>
            {exit.label}
          </button>
        </li>
      ))}
    </ul>
  )
}
```

## Functions

The helpers are properties of `places` and write its calls, typed:

- **`places.location(def)`** returns a location's [`EntityDef`](#placedef).
- **`places.locationRef(id)`** returns a location's entity reference, `'location:park'` for `'park'`, and a reference as written.
- **`places.lies(at, { count, when, onFind, onPickUp }?)`** returns the [`places/lies`](#lies) trait, to spread into a thing's `traits`.
- **`places.go(id)`** and **`places.pickUp(ref)`** return the [commands](#commands).
- **`places.move(location)`** returns the [`places/move`](#placesmove) effect, and **`places.put(entity, { at, by }?)`** the [`places/put`](#placesput) effect.
- **`places.at(...ids)`**, **`places.within(...ids)`** and **`places.away(...ids)`** return the [conditions](#conditions).
- **`places.onlyAt(ids, reason?, { hide? })`** returns a [`blocked`](/docs/0.5.0/reference/actions#blocked) entry, `{ when: places.away(...ids), reason }`, that refuses an action, a vendor or a shift anywhere else. Its reason is the `places/notHere` string if left out.
- **`places.where(state, game)`** returns the id of the location the player is at, or `null`.

A game action belongs at home with `onlyAt`:

```ts
import type { ActionDef } from '@ifloom/engine'
import { places } from '@ifloom/plugin-places'

export const phoneHome: ActionDef = {
  id: 'phoneHome',
  label: 'Phone home',
  blocked: [places.onlyAt(['flat'], 'The phone is at home.')],
  effects: [{ kv: 'calledHome', to: true }],
}
```

### lyingCount

Returns how many of a thing lie at a location, by id or reference, read from the save and then from the thing's `places/lies`, whether or not it's been found. Its signature is in [`lyingCount`](/docs/0.5.0/api/plugin-places#lyingcount).

```ts given
import { lyingCount } from '@ifloom/plugin-places'

lyingCount(state, game, 'item:parcel', 'hall') // 1
```

### locationsOf

Returns every entity in the game now that carries the `places/location` trait, as references, those content declares in its order and then those made in play. Its signature is in [`locationsOf`](/docs/0.5.0/api/plugin-places#locationsof).

### locationOf

Returns the [`Place`](#place) trait of the location with this id or reference, one content declares or one made in play, or `undefined` for none and for `null`. Its signature is in [`locationOf`](/docs/0.5.0/api/plugin-places#locationof).

```ts given
import { locationOf, locationsOf } from '@ifloom/plugin-places'

locationsOf(state, game) // ['location:flat', 'location:high-street', 'location:cafe', …]
locationOf(state, game, 'cafe')?.exits // ['high-street']
```

## Checks

When the game loads, places checks every location named by its calls wherever content writes them, and the trait on each location. A location's problems are pinned on the content or pack it came from, with `where` as `trait places/location on <ref>`.

| Problem | Cause |
|---|---|
| `action swim · unknown entity "location:lido"` | A `places/at`, `places/within`, `places/away`, `places/move` or `places/go` names a location the game doesn't have. |
| `"item:paper" has no places/location trait` | A call names an entity that isn't a location. |
| `options start · unknown entity "location:nowhere"` | The `start` option names a location the game doesn't have, reported on `base`. |
| `a place needs its exits: exits: [] for none` | The trait has no `exits` or no `body` list. |
| `exit to unknown location "lane"` | An exit names a location the game doesn't have. |
| `inside unknown location "yard"`, `is inside itself` | A `parent` names a location the game doesn't have, or leads back round to the location. |
| `no prose for "place.yard"` | The body, a `blocked` entry or an action names something the game doesn't have. An action's problem starts with the action, as `action dig: …`. |
| `audio: unknown track "rain"` | The `audio` names a track or channel the game doesn't have, or a cue channel. |
| `hotspot menu: names choice "order", but only a scene has choices` | The picture has a hotspot with a `choice`, or another problem a [picture check](/docs/0.5.0/reference/media#checks) finds. |
| `ui must be an object of hints` | The `ui` isn't data. |
| `lies in unknown location "attic"` | A `places/lies` names a location the game doesn't have, pinned as `trait places/lies on <ref>`. |
| `lies 0 of it: a count is a whole number above 0` | A `places/lies` count isn't a whole number above 0. |
| `onFind runs when a hidden thing is found: give it a when` | A `places/lies` has `onFind` and no `when`. |

A location's `image` and its picture's files are listed in the checker's [`files`](/docs/0.5.0/reference/checks#fileref).

## Strings

A game, a pack or a translation rewords these by their full key in its [strings](/docs/0.5.0/reference/strings#stringkey-and-strings). `places/go` and `places/pickUp` also use the engine's `finishFirst`.

| Key | Meaning |
|---|---|
| `places/noSuchPlace` | `There is no such place.`, the refusal of a location the game doesn't have. |
| `places/alreadyHere` | `You are already here.` |
| `places/cannotGetThere` | `You cannot get there from here.`, the refusal of a location that isn't an exit. |
| `places/pickUp` | `Pick up`, the label of each thing's `pickUp` button. |
| `places/notLyingHere` | `There is no {thing} here.` |
| `places/notHere` | `Not here.`, the reason `places.onlyAt()` writes when given none, as `{ string: 'places/notHere' }`. |

## Caveats

- A game that starts nowhere refuses every `places/go` with `You cannot get there from here.`, so its first scene puts the player on the map with `places.move`.
- A location's `arrive` runs on `places/go` only. A [trigger](/docs/0.5.0/reference/triggers) on `places.at(...)` runs however the player got there.
- A pack's `traits` row replaces the whole `places/location` trait, so it gives every field the location needs.
- A thing lying in a room isn't [`owned`](/docs/0.5.0/reference/conditions#owned) by anyone until it's picked up.
