/**
 * Whether data from outside has the shape its TypeScript type says, checked once as it comes in so that everything
 * after can trust it.
 *
 * The shapes are made from the types by `npm run shapes`, into each package's `shapes.ts`, so nobody writes or keeps
 * one by hand.
 */

/** The shape of a value, as data. A named shape is `{ type }`, found in its table's `types`. */
export type Shape =
  | 'any'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | { /** The one value it can be. */ is: string | number | boolean }
  | { /** The name of a shape in the table. */ type: string }
  | { /** The shapes it can have, any one of them. */ oneOf: Shape[] }
  | { /** The shape of every item of the list. */ list: Shape }
  | { /** The shape of each item of a list of this length. */ tuple: Shape[] }
  | {
      /** The fields the object must have. */
      has?: Record<string, Shape>
      /** The fields the object may leave out. */
      may?: Record<string, Shape>
      /** The shape of every other field, for a record by key. */
      each?: Shape
    }

/** A package's shapes, made from its types by `npm run shapes`. */
export type ShapeTable = {
  /** The shape of the state the package keeps in a save. */
  state: Shape
  /** The named shapes, which refer to each other by name. */
  types: Record<string, Shape>
}

/** Where a value doesn't fit a shape, as its path and what should be there. */
type Misfit = { at: string; depth: number; needs: string }

function find(shape: Shape, types: ShapeTable['types'], value: unknown, at: string, depth: number): Misfit | undefined {
  const needs = (what: string): Misfit => ({ at, depth, needs: what })
  if (typeof shape === 'string') {
    if (shape === 'any' || (shape === 'null' ? value === null : typeof value === shape)) {
      // JSON has no NaN or Infinity: written to a save, either comes back as null.
      if (shape !== 'number' || Number.isFinite(value)) return undefined
    }
    return needs(shape === 'null' ? 'null' : `a ${shape}`)
  }
  if ('type' in shape) return find(types[shape.type], types, value, at, depth)
  if ('is' in shape) return value === shape.is ? undefined : needs(JSON.stringify(shape.is))
  if ('oneOf' in shape) {
    // The form it came closest to says the most about what's wrong.
    let closest: Misfit | undefined
    for (const one of shape.oneOf) {
      const misfit = find(one, types, value, at, depth)
      if (!misfit) return undefined
      if (!closest || misfit.depth > closest.depth) closest = misfit
    }
    return closest?.depth === depth ? needs('another kind of value') : closest
  }
  if ('list' in shape || 'tuple' in shape) {
    if (!Array.isArray(value)) return needs('a list')
    if ('tuple' in shape && value.length !== shape.tuple.length) return needs(`a list of ${shape.tuple.length}`)
    return first(value.keys(), (index) => find('list' in shape ? shape.list : shape.tuple[index], types, value[index], `${at}[${index}]`, depth + 1))
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return needs('an object')
  const { has = {}, may = {}, each } = shape
  const held = value as Record<string, unknown>
  const inside = (key: string, one: Shape) => find(one, types, held[key], `${at}.${key}`, depth + 1)
  return (
    first(Object.keys(has), (key) => inside(key, has[key])) ??
    first(Object.keys(may), (key) => (held[key] === undefined ? undefined : inside(key, may[key]))) ??
    (each && first(Object.keys(held), (key) => (Object.hasOwn(has, key) || Object.hasOwn(may, key) || held[key] === undefined ? undefined : inside(key, each))))
  )
}

function first<T>(items: Iterable<T>, ask: (item: T) => Misfit | undefined): Misfit | undefined {
  for (const item of items) {
    const found = ask(item)
    if (found) return found
  }
  return undefined
}

/**
 * Returns the first place a value doesn't fit its table's state, or another `shape` of the table, for a developer to
 * read, such as `state.stats.coins needs a number`. Returns undefined when it fits. A field the shape doesn't name is
 * allowed. `at` is the value's own path.
 */
export function misfitOf(table: ShapeTable, value: unknown, at: string, shape: Shape = table.state): string | undefined {
  const found = find(shape, table.types, value, at, 0)
  return found && `${found.at} needs ${found.needs}`
}
