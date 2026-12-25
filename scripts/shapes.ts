// Writes each package's shape table, `src/shapes.ts`, from its TypeScript types: the engine's saved state and each
// plugin's. `loadState` checks a save against them (packages/engine/src/fits.ts), so the types stay the one description.
//
//   npm run shapes      writes the tables (node scripts/shapes.ts)
//
// The output depends only on the types, in a fixed order, so `packages/cli/tests/contracts/shapes.test.ts` makes it
// again in memory and fails when a committed table differs.
import { existsSync, globSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import type { Shape, ShapeTable } from '../packages/engine/src/fits.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** A table as it's written: the file, from the root, and its text. */
export type ShapeFile = { path: string; text: string }

/** Reads types as shapes. A named type is written once, by its name, and the rest where they're used. */
function reader(checker: ts.TypeChecker) {
  const named: Record<string, Shape> = {}
  const names = new Map<ts.Type, string>()
  const open = new Set<ts.Type>()

  /** A type's own name, when it's one a person gave it. */
  function nameOf(type: ts.Type): string | undefined {
    const symbol = type.aliasSymbol ?? (type.symbol?.flags & ts.SymbolFlags.Interface ? type.symbol : undefined)
    // A generic type (`Flat<…>`, `Record<…>`) is a different shape each time.
    if (!symbol || type.aliasTypeArguments?.length || (type as ts.TypeReference).typeArguments?.length) return undefined
    return symbol.name
  }

  function shapeOf(type: ts.Type, at: string): Shape {
    const flags = type.flags
    if (flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return 'any'
    if (type.isStringLiteral() || type.isNumberLiteral()) return { is: type.value }
    if (flags & ts.TypeFlags.BooleanLiteral) return { is: checker.typeToString(type) === 'true' }
    if (flags & ts.TypeFlags.StringLike) return 'string'
    if (flags & ts.TypeFlags.NumberLike) return 'number'
    if (flags & ts.TypeFlags.Null) return 'null'
    const known = names.get(type)
    if (known) return { type: known }
    const name = nameOf(type)
    if (name) {
      if (name in named) throw new Error(`${at}: two types are called ${name}`)
      names.set(type, name)
      named[name] = 'any'
      named[name] = structure(type, name)
      return { type: name }
    }
    if (open.has(type)) throw new Error(`${at}: a type that holds itself needs a name`)
    open.add(type)
    const shape = structure(type, at)
    open.delete(type)
    return shape
  }

  /** A union's members, but undefined, which a field says by being optional. */
  function oneOf(types: readonly ts.Type[], at: string): Shape {
    const members = types.filter((type) => !(type.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Void)))
    const shapes = new Map(members.map((type) => shapeOf(type, at)).map((shape) => [JSON.stringify(shape), shape]))
    if (shapes.has('{"is":true}') && shapes.has('{"is":false}')) {
      shapes.delete('{"is":true}')
      shapes.delete('{"is":false}')
      shapes.set('"boolean"', 'boolean')
    }
    if (shapes.has('"any"')) return 'any'
    // The compiler's order can change with the files around it.
    const sorted = [...shapes].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, shape]) => shape)
    return sorted.length === 1 ? sorted[0] : { oneOf: sorted }
  }

  function structure(type: ts.Type, at: string): Shape {
    if (type.isUnion()) return oneOf(type.types, at)
    if (type.getCallSignatures().length) throw new Error(`${at}: a save can't hold a function`)
    if (checker.isTupleType(type)) return { tuple: checker.getTypeArguments(type as ts.TypeReference).map((item, index) => shapeOf(item, `${at}[${index}]`)) }
    if (checker.isArrayType(type)) return { list: shapeOf(checker.getTypeArguments(type as ts.TypeReference)[0], `${at}[]`) }
    if (!(type.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection))) throw new Error(`${at}: no shape for ${checker.typeToString(type)}`)
    const has: Record<string, Shape> = {}
    const may: Record<string, Shape> = {}
    for (const property of checker.getPropertiesOfType(type)) {
      const held = checker.getTypeOfSymbol(property)
      const parts = held.isUnion() ? held.types : [held]
      const optional = property.flags & ts.SymbolFlags.Optional || parts.some((part) => part.flags & ts.TypeFlags.Undefined)
      ;(optional ? may : has)[property.name] =
        held.isUnion() && !nameOf(held) ? oneOf(held.types, `${at}.${property.name}`) : shapeOf(held, `${at}.${property.name}`)
    }
    const [index] = checker.getIndexInfosOfType(type)
    return {
      ...(Object.keys(has).length ? { has } : {}),
      ...(Object.keys(may).length ? { may } : {}),
      ...(index ? { each: shapeOf(index.type, `${at}[key]`) } : {}),
    }
  }

  return { shapeOf, named }
}

/** The type a plugin's index names as its state, `definePlugin<State, …>`, or undefined for one that keeps none. */
function stateOf(source: ts.SourceFile, checker: ts.TypeChecker): ts.Type | undefined {
  let found: ts.Type | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText() === 'definePlugin' && node.typeArguments?.[0])
      found = checker.getTypeFromTypeNode(node.typeArguments[0])
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found && !(found.flags & ts.TypeFlags.Null) ? found : undefined
}

/** A table as a module, one named shape to a line so a change reads well in a diff. */
function written(table: ShapeTable, from: string): string {
  const types = Object.entries(table.types)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, shape]) => `    ${JSON.stringify(name)}: ${JSON.stringify(shape)},\n`)
  return `// Made from the types by \`npm run shapes\`. Don't edit it.\nimport type { ShapeTable } from '${from}'\n\nexport const SHAPES: ShapeTable = {\n  state: ${JSON.stringify(table.state)},\n  types: {\n${types.join('')}  },\n}\n`
}

/** Every package's shape table, made from the types as they are now. */
export function shapeFiles(root = ROOT): ShapeFile[] {
  const engine = join(root, 'packages/engine/src')
  const plugins = globSync(join(root, 'packages/plugin-*/src/index.ts')).sort()
  const program = ts.createProgram([join(engine, 'index.ts'), ...plugins], {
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
  const checker = program.getTypeChecker()
  /** A state's table, with the named types beside it that are checked too. */
  const table = (type: ts.Type, name: string, beside: Record<string, ts.Type> = {}): ShapeTable => {
    const { shapeOf, named } = reader(checker)
    const state = shapeOf(type, name)
    for (const [also, other] of Object.entries(beside)) shapeOf(other, also)
    return { state, types: named }
  }
  const exported = (file: string, name: string): ts.Type => {
    const module = checker.getSymbolAtLocation(program.getSourceFile(join(engine, file))!)!
    return checker.getDeclaredTypeOfSymbol(checker.getExportsOfModule(module).find((symbol) => symbol.name === name)!)
  }
  const own = table(exported('types.ts', 'GameState'), 'GameState', { SaveMeta: exported('save.ts', 'SaveMeta') })
  const out: ShapeFile[] = [{ path: 'packages/engine/src/shapes.ts', text: written(own, './fits.ts') }]
  for (const path of plugins) {
    const kept = stateOf(program.getSourceFile(path)!, checker)
    if (!kept) continue
    const file = join(dirname(path), 'shapes.ts')
    out.push({ path: relative(root, file), text: written(table(kept, basename(dirname(dirname(path)))), '@ifloom/engine/plugin') })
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
