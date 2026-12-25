import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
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

  it('are in the plugin of every one that keeps state', async () => {
    for (const { path } of shapeFiles().slice(1)) {
      expect(readFileSync(root + path.replace('shapes.ts', 'index.ts'), 'utf8'), path).toContain('shapes: SHAPES,')
    }
  })
})
