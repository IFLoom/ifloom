// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"QuestsState"},
  types: {
    "QuestsState": {"has":{"started":{"each":"number"},"reached":{"each":"number"},"done":{"each":"number"},"tracked":{"oneOf":["null","string"]},"seen":{"each":"number"}}},
  },
}
