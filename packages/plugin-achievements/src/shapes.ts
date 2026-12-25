// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"AchievementsState"},
  data: {
    "achievements": {"type":"AchievementDef"},
  },
  types: {
    "AchievementDef": {"has":{"id":"string","name":"string"},"may":{"description":"string","image":"string","secret":"boolean","when":{"type":"Condition"},"progress":{"type":"ProgressDef"}}},
    "AchievementsState": {"has":{"earned":{"each":"number"}},"may":{"carried":{"list":"string"}}},
    "ProgressDef": {"has":{"value":{"type":"Amount"},"target":"number"}},
  },
}
