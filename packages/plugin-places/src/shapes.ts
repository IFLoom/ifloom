// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"PlacesState"},
  types: {
    "PlacesState": {"has":{"at":{"oneOf":["null","string"]},"floor":{"each":{"each":"number"}},"found":{"list":"string"}}},
  },
}
