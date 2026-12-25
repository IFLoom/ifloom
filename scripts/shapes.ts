// Writes each package's shape table, `src/shapes.ts`, from its TypeScript types: the engine's saved state and packs, and
// each plugin's state, data lists and traits. A save and a pack are checked against them as they come in
// (packages/engine/src/damage.ts), so the types stay the one description.
//
//   npm run shapes      writes the tables (node scripts/shapes.ts)
//
// The output depends only on the types, in a fixed order, so `packages/cli/tests/contracts/shapes.test.ts` makes it
// again in memory and fails when a committed table differs. How a type is read is the CLI's (packages/cli/src/shapes.ts),
// whose `ifloom shapes` writes the table of a plugin outside the checkout.
import { existsSync, globSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { pluginTable, reader, written, type ShapeFile } from '../packages/cli/src/shapes.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Every package's shape table, made from the types as they are now. */
export function shapeFiles(root = ROOT): ShapeFile[] {
  const engine = join(root, 'packages/engine/src')
  const plugins = globSync(join(root, 'packages/plugin-*/src/index.ts')).sort()
  const programOf = (files: string[]) =>
    ts.createProgram(files, {
      target: ts.ScriptTarget.ES2023,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      allowImportingTsExtensions: true,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      types: [],
      paths: { '@ifloom/engine': [join(engine, 'index.ts')], '@ifloom/engine/plugin': [join(engine, 'plugin-api.ts')] },
    })

  // The engine on its own: with a plugin beside it, the plugin's calls and traits would be in the engine's types.
  const alone = programOf([join(engine, 'index.ts')])
  const own = reader(ts, alone.getTypeChecker())
  const exported = (file: string, name: string): ts.Type => {
    const checker = alone.getTypeChecker()
    const module = checker.getSymbolAtLocation(alone.getSourceFile(join(engine, file))!)!
    return checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find((symbol) => symbol.name === name)!)
  }
  const state = own.shapeOf(exported('types.ts', 'GameState'), 'GameState')
  // The types checked by name. One made by another (`Flat<…>`) comes back as its shape, so it's named here.
  for (const [file, name] of [
    ['save.ts', 'SaveMeta'],
    ['loader.ts', 'Pack'],
  ]) {
    const shape = own.shapeOf(exported(file, name), name)
    own.named[name] ??= shape
  }
  const out: ShapeFile[] = [
    {
      path: 'packages/engine/src/shapes.ts',
      text: written(
        { state, types: own.named },
        './fits.ts',
        "The engine's shapes, of a save, a pack and each type a plugin's shapes can name, such as `Condition`.",
      ),
    },
  ]

  const program = programOf(plugins)
  const checker = program.getTypeChecker()
  for (const path of plugins) {
    const table = pluginTable(ts, checker, [program.getSourceFile(path)!], own.named)
    if (table) out.push({ path: relative(root, join(dirname(path), 'shapes.ts')), text: written(table, '@ifloom/engine/plugin') })
  }
  return out
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] ? resolve(process.argv[2]) : ROOT
  const into = process.argv[3] ? resolve(process.argv[3]) : root
  const files = shapeFiles(root)
  for (const { path, text } of files) if (existsSync(dirname(join(into, path)))) writeFileSync(join(into, path), text)
  console.log(`${files.length} shape tables, ${files.reduce((sum, { text }) => sum + text.length, 0)} characters`)
}
