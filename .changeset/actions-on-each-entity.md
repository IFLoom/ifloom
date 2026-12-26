---
"@ifloom/engine": minor
---

Added: an action can be on each entity, with a button on every one it covers: `each: { of: 'staff', as: 'one' }` makes "Give a raise" a button in each of the staff's rows. Everything in the action reads `'$'` as that entity, and `once` counts each one apart. The buttons are in `view.entities`, as each entry's `actions`.

Added: `actionsOn` in `@ifloom/engine/plugin` gives a plugin the actions on an entity its view shows.
