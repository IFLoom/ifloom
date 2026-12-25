// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"AchievementsState"},
  types: {
    "AchievementsState": {"has":{"earned":{"each":"number"}},"may":{"carried":{"list":"string"}}},
  },
}
