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
  | { /** A call by its full name, one field with a `/` in its name, and the shape of what it holds. */ call: Shape }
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
  state?: Shape
  /** The shape of an entry of each of a plugin's data lists, by list name. */
  data?: Record<string, Shape>
  /** The shape of each trait a plugin gives meaning, by trait id. */
  traits?: Record<string, Shape>
  /** The named shapes, which refer to each other by name. A plugin's can name one of the engine's too. */
  types: Record<string, Shape>
}

/** The named shapes a value is checked with. `shared` holds the engine's, for a name the table lacks. */
export type Named = { types: ShapeTable['types']; shared?: ShapeTable['types'] }

/** What the check asks besides the shapes, for the parts of a pack that belong to plugins. */
export type Inside = (type: string, value: unknown, at: string, depth: number) => Misfit | undefined

/** Where a value doesn't fit a shape, as its path and what should be there. */
export type Misfit = { at: string; depth: number; needs: string }

/** Said of a value that's none of the forms it could have, until a name says what it should be. */
const OTHER = 'another kind of value'

/** The first place a value doesn't fit, or undefined. `partial` lets the value's own required fields be left out. */
export function find(shape: Shape, named: Named, value: unknown, at: string, depth: number, inside?: Inside, partial = false): Misfit | undefined {
  const needs = (what: string): Misfit => ({ at, depth, needs: what })
  if (typeof shape === 'string') {
    if (shape === 'any' || (shape === 'null' ? value === null : typeof value === shape)) {
      // JSON has no NaN or Infinity: written to a save, either comes back as null.
      if (shape !== 'number' || Number.isFinite(value)) return undefined
    }
    return needs(shape === 'null' ? 'null' : `a ${shape}`)
  }
  if ('type' in shape) {
    const own = named.types[shape.type] ?? named.shared?.[shape.type] ?? 'any'
    const misfit = find(own, named, value, at, depth, inside, partial) ?? inside?.(shape.type, value, at, depth)
    return misfit?.needs === OTHER ? { ...misfit, needs: `a valid ${shape.type}` } : misfit
  }
  if ('is' in shape) return value === shape.is ? undefined : needs(JSON.stringify(shape.is))
  if ('oneOf' in shape) {
    if (!shape.oneOf.length) return needs('to be left out')
    // The form it came closest to says the most about what's wrong.
    let closest: Misfit | undefined
    for (const one of shape.oneOf) {
      const misfit = find(one, named, value, at, depth, inside, partial)
      if (!misfit) return undefined
      if (!closest || misfit.depth > closest.depth) closest = misfit
    }
    return closest?.depth === depth ? needs(OTHER) : closest
  }
  if ('list' in shape || 'tuple' in shape) {
    if (!Array.isArray(value)) return needs('a list')
    if ('tuple' in shape && value.length !== shape.tuple.length) return needs(`a list of ${shape.tuple.length}`)
    return first(value.keys(), (index) =>
      find('list' in shape ? shape.list : shape.tuple[index], named, value[index], `${at}[${labelOf(value[index]) ?? index}]`, depth + 1, inside),
    )
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return needs('an object')
  const held = value as Record<string, unknown>
  const field = (key: string, one: Shape) => find(one, named, held[key], `${at}.${key}`, depth + 1, inside)
  if ('call' in shape) {
    const keys = Object.keys(held)
    return keys.length === 1 && keys[0].includes('/') ? field(keys[0], shape.call) : needs('one call by name')
  }
  const { has = {}, may = {}, each } = shape
  const required = Object.keys(has)
  // A field that's missing says less than one that's wrong, and least when nothing the object must have is there.
  const missing = (key: string): Misfit | undefined => {
    const misfit = field(key, has[key])
    return misfit && { ...misfit, depth: required.some((other) => held[other] !== undefined) ? depth + 0.5 : depth }
  }
  return (
    first(required, (key) => (held[key] === undefined ? (partial ? undefined : missing(key)) : field(key, has[key]))) ??
    first(Object.keys(may), (key) => (held[key] === undefined ? undefined : field(key, may[key]))) ??
    (each && first(Object.keys(held), (key) => (Object.hasOwn(has, key) || Object.hasOwn(may, key) || held[key] === undefined ? undefined : field(key, each))))
  )
}

/** The id of an item of a list, which finds it in a file sooner than its number does. */
function labelOf(item: unknown): string | undefined {
  const id = typeof item === 'object' && item !== null ? (item as { id?: unknown }).id : undefined
  return typeof id === 'string' ? id : undefined
}

function first<T>(items: Iterable<T>, ask: (item: T) => Misfit | undefined): Misfit | undefined {
  for (const item of items) {
    const found = ask(item)
    if (found) return found
  }
  return undefined
}

/** A misfit in words for a developer, such as `state.stats.coins needs a number`. */
export const wordsOf = (misfit: Misfit | undefined): string | undefined => misfit && `${misfit.at.replace(/^\./, '')} needs ${misfit.needs}`

/**
 * Returns the first place a value doesn't fit a shape of a table, for a developer to read, such as `state.stats.coins
 * needs a number`. Returns undefined when it fits. A field the shape doesn't name is allowed. `at` is the value's own
 * path.
 */
export function misfitOf(named: Named, value: unknown, at: string, shape: Shape): string | undefined {
  return wordsOf(find(shape, named, value, at, 0))
}
