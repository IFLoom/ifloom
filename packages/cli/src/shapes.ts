/**
 * A package's shape table, `src/shapes.ts`, made from its TypeScript types: `ifloom shapes` writes a plugin's, and the
 * checkout's own `npm run shapes` the engine's and every first-party plugin's. The engine checks saves and mods against
 * them as they come in.
 *
 * TypeScript is the plugin's own, handed in, so the CLI needs none for a game.
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import type ts from 'typescript'
import { ENGINE_SHAPES, type Shape, type ShapeTable } from '@ifloom/engine/plugin'

/** The compiler, as a value: `ts` itself is only imported for its types. */
export type TypeScript = typeof ts

/** A table as it's written: the file, from the root, and its text. */
export type ShapeFile = { path: string; text: string }

/**
 * Reads types as shapes. A named type is written once, by its name, and the rest where they're used. `shared` says
 * whether a name is another table's already, so it's only named here.
 */
export function reader(ts: TypeScript, checker: ts.TypeChecker, shared: (name: string, symbol: ts.Symbol) => boolean = () => false) {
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

/** What a plugin's source declares: the type of its state, of an entry of each data list, and of each trait. */
function declaredIn(ts: TypeScript, sources: readonly ts.SourceFile[], checker: ts.TypeChecker) {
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
  for (const source of sources) visit(source)
  return { state, data, traits }
}

/** A table as a module, one named shape to a line so a change reads well in a diff. */
export function written(table: ShapeTable, from: string, about?: string): string {
  const lines = (shapes: Record<string, Shape>) =>
    Object.entries(shapes)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, shape]) => `    ${JSON.stringify(name)}: ${JSON.stringify(shape)},\n`)
      .join('')
  const group = (name: string, shapes: Record<string, Shape> | undefined) =>
    shapes && Object.keys(shapes).length ? `  ${name}: {\n${lines(shapes)}  },\n` : ''
  const state = table.state === undefined ? '' : `  state: ${JSON.stringify(table.state)},\n`
  const types = group('types', table.types) || '  types: {},\n'
  return `// Made from the types by \`npm run shapes\`. Don't edit it.\nimport type { ShapeTable } from '${from}'\n\n${about ? `/** ${about} */\n` : ''}export const SHAPES: ShapeTable = {\n${state}${group('data', table.data)}${group('traits', table.traits)}${types}}\n`
}

/**
 * A plugin's table, from the source files that are its own, or undefined when it declares nothing to check. A type of
 * the engine's that `shared` holds, such as `Condition`, is only named, since the engine brings it.
 */
export function pluginTable(ts: TypeScript, checker: ts.TypeChecker, sources: readonly ts.SourceFile[], shared: ShapeTable['types']): ShapeTable | undefined {
  const declared = declaredIn(ts, sources, checker)
  if (!declared.state && !Object.keys(declared.data).length && !Object.keys(declared.traits).length) return undefined
  const { shapeOf, named } = reader(
    ts,
    checker,
    (name, symbol) => Object.hasOwn(shared, name) && symbol.declarations?.some((node) => isEngine(node.getSourceFile())) === true,
  )
  const shapesOf = (types: Record<string, ts.Type>) => Object.fromEntries(Object.entries(types).map(([name, type]) => [name, shapeOf(type, name)]))
  return {
    ...(declared.state ? { state: shapeOf(declared.state, 'state') } : {}),
    data: shapesOf(declared.data),
    traits: shapesOf(declared.traits),
    types: named,
  }
}

/** Whether a source file is the engine's: installed, or in IFLoom's own checkout. */
const isEngine = (source: ts.SourceFile) => /\/(@ifloom|packages)\/engine\/(src|dist)\//.test(source.fileName)

/** Something the author can put right, said without a stack trace. */
export class ShapesError extends Error {}

/** The table of the plugin whose entry is `entry`, as the text of its `shapes.ts` beside it, and what it covers. */
export function pluginShapes(entry: string, cwd = process.cwd()): { path: string; text: string; covers: string[]; wired: boolean } {
  const file = resolve(cwd, entry)
  if (!existsSync(file))
    throw new ShapesError(`There is no ${entry} here. Run ifloom shapes in a plugin's folder, or name its entry: ifloom shapes src/index.ts`)
  const ts = compiler(cwd)
  const config = ts.findConfigFile(cwd, (path) => ts.sys.fileExists(path))
  const given = config ? ts.parseJsonConfigFileContent(ts.readConfigFile(config, (path) => ts.sys.readFile(path)).config, ts.sys, dirname(config)).options : {}
  const program = ts.createProgram([file], {
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    ...given,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
  })
  const own = program.getSourceFiles().filter((source) => resolve(source.fileName).startsWith(dirname(file) + sep) && !source.isDeclarationFile)
  let table: ShapeTable | undefined
  try {
    table = pluginTable(ts, program.getTypeChecker(), own, ENGINE_SHAPES.types)
  } catch (error) {
    throw new ShapesError(`The plugin's types can't be written as shapes: ${(error as Error).message}.`)
  }
  if (!table)
    throw new ShapesError(
      `${entry} names no state in definePlugin<State, View>, no list<Entry>() in defineData and no trait in TraitRegistry, so there is nothing to write.`,
    )
  const covers = [
    ...(table.state === undefined ? [] : ['its state']),
    ...Object.keys(table.data ?? {}).map((list) => `the data list ${list}`),
    ...Object.keys(table.traits ?? {}).map((id) => `the trait ${id}`),
  ]
  return {
    path: relative(cwd, join(dirname(file), 'shapes.ts')),
    text: written(table, '@ifloom/engine/plugin'),
    covers,
    wired: own.some((source) => /\bshapes\s*[:,]/.test(source.text) && !source.fileName.endsWith('/shapes.ts')),
  }
}

/** The plugin's own TypeScript. */
function compiler(cwd: string): TypeScript {
  try {
    const found = createRequire(join(cwd, 'package.json'))('typescript') as TypeScript
    if (typeof found.createProgram === 'function') return found
  } catch {
    // Said below.
  }
  throw new ShapesError('ifloom shapes reads the types with TypeScript, and the plugin has none it can use: npm install --save-dev typescript@6')
}

/** Whether a table's file holds this text already. */
export const isWritten = (path: string, text: string): boolean => existsSync(path) && readFileSync(path, 'utf8') === text
