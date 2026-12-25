// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"WardrobeState"},
  types: {
    "WardrobeState": {"has":{"worn":{"each":{"each":{"oneOf":["null","string"]}}},"owned":{"each":{"each":"number"}}}},
  },
}
