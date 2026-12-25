import { readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { newGame } from '../src/new.ts'
import { ShapesError, isWritten, pluginShapes } from '../src/shapes.ts'

const made: string[] = []
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** A plugin made from the template, with the checkout's packages installed in it. */
function plugin(): string {
  const into = mkdtempSync(join(tmpdir(), 'ifloom-shapes-'))
  made.push(into)
  const { dir } = newGame({ name: 'ifloom-plugin-rainy-day', template: 'plugin', into })
  symlinkSync(fileURLToPath(new URL('../../../node_modules', import.meta.url)), join(dir, 'node_modules'), 'dir')
  const config = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')) as { compilerOptions: object }
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ ...config, compilerOptions: { ...config.compilerOptions, customConditions: ['ifloom-source'] } }))
  return dir
}

const edit = (dir: string, change: (text: string) => string) =>
  writeFileSync(join(dir, 'src/index.ts'), change(readFileSync(join(dir, 'src/index.ts'), 'utf8')))

describe('ifloom shapes', () => {
  it('writes what the plugin template ships, and gives it to the plugin', () => {
    const dir = plugin()
    const { path, text, covers, wired } = pluginShapes('src/index.ts', dir)
    expect(path).toBe('src/shapes.ts')
    expect(isWritten(join(dir, path), text), text).toBe(true)
    expect(covers).toEqual(['its state', 'the data list entries'])
    expect(wired).toBe(true)
  })

  it('follows the types, a trait and one of the engine’s included, which it only names', () => {
    const dir = plugin()
    edit(
      dir,
      (text) =>
        text.replace('  label: string\n}', "  label: string\n  when?: import('@ifloom/engine').Condition\n}") +
        "\ndeclare module '@ifloom/engine' {\n  interface TraitRegistry {\n    'rainy-day/dry': { by: number }\n  }\n}\n",
    )
    const { path, text, covers } = pluginShapes('src/index.ts', dir)
    expect(isWritten(join(dir, path), text)).toBe(false)
    expect(text).toContain('"RainyDayEntry": {"has":{"id":"string","label":"string"},"may":{"when":{"type":"Condition"}}}')
    expect(text).not.toContain('"Condition":')
    expect(text).toContain('"rainy-day/dry": {"has":{"by":"number"}}')
    expect(covers).toContain('the trait rainy-day/dry')
  })

  it('says what is wrong, with no stack trace, when it can’t', () => {
    const dir = plugin()
    expect(() => pluginShapes('src/main.ts', dir)).toThrow(
      new ShapesError("There is no src/main.ts here. Run ifloom shapes in a plugin's folder, or name its entry: ifloom shapes src/index.ts"),
    )
    edit(dir, (text) => text.replace('marked: Record<string, number>', 'marked: () => void'))
    expect(() => pluginShapes('src/index.ts', dir)).toThrow(
      /^The plugin's types can't be written as shapes: .*marked: neither a save nor a pack can hold a function\.$/,
    )
    writeFileSync(join(dir, 'src/bare.ts'), 'export {}\n')
  })
})
