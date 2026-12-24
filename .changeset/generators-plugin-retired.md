---
"@ifloom/engine": minor
---

Removed: the generators plugin, `@ifloom/plugin-generators`, whose last version is for the engine's 0.3. `create` does its work now. Take `generators()` out of your plugins, move `data.generators.pools` to `pools`, keyed by id, and write each template as the `create` it stood for, with `random` for `between`:

```ts
// Before: { id: 'visitor', of: 'visitor', name: { pool: 'first-names' }, kv: { laps: { between: [1, 3] } } }
// and generators.generate('visitor', 2)
const visitors = (by: number): EffectRef => ({
  create: 'visitor',
  by,
  with: { name: { pool: 'first-names' }, kv: { laps: { random: [1, 3] } } },
})
```

Entities already in a save keep their values. New ones draw different values from the same seed than the plugin did.
