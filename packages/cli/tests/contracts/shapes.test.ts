import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { ShapeTable } from '@ifloom/engine/plugin'
import { shapeFiles } from '../../../../scripts/shapes.ts'

const root = fileURLToPath(new URL('../../../../', import.meta.url))

describe('the shape tables', () => {
  it('are what `npm run shapes` makes from the types now', () => {
    const stale = shapeFiles().filter(({ path, text }) => readFileSync(root + path, 'utf8') !== text)
    // A save is checked against them, so before running it: does a save made with the old shape still load? A changed
    // field needs a migration and the plugin's `version` up, or a step in `STEPS`; an added one a default.
    expect(
      stale.map(({ path }) => path),
      'run `npm run shapes`',
    ).toEqual([])
  })

  it('name only shapes they or the engine have, since one that is missing would let anything through', async () => {
    const tables = await Promise.all(shapeFiles().map(async ({ path }) => ((await import(root + path)) as { SHAPES: ShapeTable }).SHAPES))
    const named = (value: unknown): string[] =>
      typeof value !== 'object' || value === null
        ? []
        : Object.entries(value).flatMap(([key, inner]) => (key === 'type' && typeof inner === 'string' ? [inner] : named(inner)))
    // What the engine asks for by name (`damage.ts`, `save.ts`).
    expect(Object.keys(tables[0].types)).toEqual(expect.arrayContaining(['Pack', 'SaveMeta', 'Traits', 'PluginContent']))
    for (const table of tables) {
      const known = new Set([...Object.keys(table.types), ...Object.keys(tables[0].types)])
      expect(named(table).filter((name) => !known.has(name))).toEqual([])
    }
  })

  it('are in the plugin of every one that has any', async () => {
    for (const { path } of shapeFiles().slice(1)) {
      expect(readFileSync(root + path.replace('shapes.ts', 'index.ts'), 'utf8'), path).toContain('shapes: SHAPES,')
    }
  })
})
