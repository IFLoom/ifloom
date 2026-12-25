// Writes each package's shape table, `src/shapes.ts`, from its TypeScript types: the engine's saved state and packs, and
// each plugin's state, data lists and traits. A save and a pack are checked against them as they come in
// (packages/engine/src/damage.ts), so the types stay the one description.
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

/**
 * Reads types as shapes. A named type is written once, by its name, and the rest where they're used. `shared` says
 * whether a name is another table's already, so it's only named here.
 */
function reader(checker: ts.TypeChecker, shared: (name: string, symbol: ts.Symbol) => boolean = () => false) {
  const named: Record<string, Shape> = {}
  const names = new Map<ts.Type, string>()
  const open = new Set<ts.Type>()

  /** A type's own name, when it's one a person gave it. */
  function nameOf(type: ts.Type): string | undefined {
    const symbol = symbolOf(type)
    // A generic type (`Flat<…>`, `Record<…>`) is a different shape each time.
    if (!symbol || type.aliasTypeArguments?.length || (type as ts.TypeReference).typeArguments?.length) return undefined
    return symbol.name
  }

  function symbolOf(type: ts.Type): ts.Symbol | undefined {
    return type.aliasSymbol ?? (type.symbol?.flags & ts.SymbolFlags.Interface ? type.symbol : undefined)
  }

  function shapeOf(type: ts.Type, at: string): Shape {
    const flags = type.flags
    if (flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return 'any'
    if (type.isStringLiteral() || type.isNumberLiteral()) return { is: type.value }
    if (flags & ts.TypeFlags.BooleanLiteral) return { is: checker.typeToString(type) === 'true' }
    if (flags & ts.TypeFlags.StringLike) return 'string'
    if (flags & ts.TypeFlags.NumberLike) return 'number'
    if (flags & ts.TypeFlags.Null) return 'null'
    if (flags & (ts.TypeFlags.Never | ts.TypeFlags.Undefined)) return { oneOf: [] }
    const known = names.get(type)
    if (known) return { type: known }
    const name = nameOf(type)
    if (name && shared(name, symbolOf(type)!)) return { type: name }
    if (name) {
      if (name in named) throw new Error(`${at}: two types are called ${name}`)
      names.set(type, name)
      named[name] = 'any'
      named[name] = structure(type, name)
      return { type: name }
    }
    // A list of a type holds that type, not itself: `Effect[]` is met again inside `Effect`.
    if (checker.isArrayType(type)) return structure(type, at)
    if (open.has(type)) throw new Error(`${at}: a type that holds itself needs a name`)
    open.add(type)
    const shape = structure(type, at)
    open.delete(type)
    return shape
  }

  /** A union's members, but undefined, which a field says by being optional. */
  function oneOf(union: ts.UnionType, at: string): Shape {
    // The compiler flattens `Condition | undefined`, and keeps what was written in `origin`, where a member has its name.
    const { origin } = union as ts.UnionType & { origin?: ts.Type }
    const members = (origin?.isUnion() ? origin : union).types.filter((type) => !(type.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Void)))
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
    if (type.isUnion()) return oneOf(type, at)
    if (type.getCallSignatures().length) throw new Error(`${at}: neither a save nor a pack can hold a function`)
    if (checker.isTupleType(type)) return { tuple: checker.getTypeArguments(type as ts.TypeReference).map((item, index) => shapeOf(item, `${at}[${index}]`)) }
    if (checker.isArrayType(type)) return { list: shapeOf(checker.getTypeArguments(type as ts.TypeReference)[0], `${at}[]`) }
    if (!(type.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection))) throw new Error(`${at}: no shape for ${checker.typeToString(type)}`)
    const has: Record<string, Shape> = {}
    const may: Record<string, Shape> = {}
    for (const property of checker.getPropertiesOfType(type)) {
      const held = checker.getTypeOfSymbol(property)
      const parts = held.isUnion() ? held.types : [held]
      const optional = property.flags & ts.SymbolFlags.Optional || parts.some((part) => part.flags & ts.TypeFlags.Undefined)
      ;(optional ? may : has)[property.name] = held.isUnion() && !nameOf(held) ? oneOf(held, `${at}.${property.name}`) : shapeOf(held, `${at}.${property.name}`)
    }
    const [index] = checker.getIndexInfosOfType(type)
    // `{ [name: \`${string}/${string}\`]: … }`, a call by its full name.
    if (index && checker.typeToString(index.keyType).includes('}/${')) return { call: shapeOf(index.type, `${at}[call]`) }
    return {
      ...(Object.keys(has).length ? { has } : {}),
      ...(Object.keys(may).length ? { may } : {}),
      ...(index ? { each: shapeOf(index.type, `${at}[key]`) } : {}),
    }
  }

  return { shapeOf, named }
}

/** What a plugin's index declares: the type of its state, of an entry of each data list, and of each trait. */
function declaredIn(source: ts.SourceFile, checker: ts.TypeChecker) {
  let state: ts.Type | undefined
  const data: Record<string, ts.Type> = {}
  const traits: Record<string, ts.Type> = {}
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText() === 'definePlugin' && node.typeArguments?.[0]) {
      const kept = checker.getTypeFromTypeNode(node.typeArguments[0])
      if (!(kept.flags & ts.TypeFlags.Null)) state = kept
    }
    if (ts.isCallExpression(node) && node.expression.getText() === 'list' && node.typeArguments?.[0] && ts.isPropertyAssignment(node.parent))
      data[node.parent.name.getText()] = checker.getTypeFromTypeNode(node.typeArguments[0])
    if (ts.isInterfaceDeclaration(node) && node.name.text === 'TraitRegistry')
      for (const member of node.members)
        if (ts.isPropertySignature(member) && member.type && ts.isStringLiteral(member.name))
          traits[member.name.text] = checker.getTypeFromTypeNode(member.type)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return { state, data, traits }
}

/** A table as a module, one named shape to a line so a change reads well in a diff. */
function written(table: ShapeTable, from: string): string {
  const lines = (shapes: Record<string, Shape>) =>
    Object.entries(shapes)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, shape]) => `    ${JSON.stringify(name)}: ${JSON.stringify(shape)},\n`)
      .join('')
  const group = (name: string, shapes: Record<string, Shape> | undefined) =>
    shapes && Object.keys(shapes).length ? `  ${name}: {\n${lines(shapes)}  },\n` : ''
  const state = table.state === undefined ? '' : `  state: ${JSON.stringify(table.state)},\n`
  const types = group('types', table.types) || '  types: {},\n'
  return `// Made from the types by \`npm run shapes\`. Don't edit it.\nimport type { ShapeTable } from '${from}'\n\nexport const SHAPES: ShapeTable = {\n${state}${group('data', table.data)}${group('traits', table.traits)}${types}}\n`
}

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
  const own = reader(alone.getTypeChecker())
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
  const out: ShapeFile[] = [{ path: 'packages/engine/src/shapes.ts', text: written({ state, types: own.named }, './fits.ts') }]

  const program = programOf(plugins)
  const checker = program.getTypeChecker()
  // A type of the engine's that its table holds, such as `Condition`, is only named in a plugin's.
  const shared = (name: string, symbol: ts.Symbol) =>
    name in own.named && symbol.declarations?.some((node) => node.getSourceFile().fileName.startsWith(engine)) === true
  for (const path of plugins) {
    const declared = declaredIn(program.getSourceFile(path)!, checker)
    if (!declared.state && !Object.keys(declared.data).length && !Object.keys(declared.traits).length) continue
    const { shapeOf, named } = reader(checker, shared)
    const shapesOf = (types: Record<string, ts.Type>) => Object.fromEntries(Object.entries(types).map(([name, type]) => [name, shapeOf(type, name)]))
    const table: ShapeTable = {
      ...(declared.state ? { state: shapeOf(declared.state, basename(dirname(dirname(path)))) } : {}),
      data: shapesOf(declared.data),
      traits: shapesOf(declared.traits),
      types: named,
    }
    out.push({ path: relative(root, join(dirname(path), 'shapes.ts')), text: written(table, '@ifloom/engine/plugin') })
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
