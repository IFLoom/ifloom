// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"__Pascal__State"},
  data: {
    "entries": {"type":"__Pascal__Entry"},
  },
  types: {
    "__Pascal__Entry": {"has":{"id":"string","label":"string"}},
    "__Pascal__State": {"has":{"marked":{"each":"number"}}},
  },
}
