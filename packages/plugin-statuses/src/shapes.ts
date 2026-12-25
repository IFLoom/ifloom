// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"StatusesState"},
  types: {
    "ActiveRecord": {"has":{"id":"string","ends":{"list":"number"}}},
    "StatusesState": {"has":{"active":{"list":{"type":"ActiveRecord"}}}},
  },
}
