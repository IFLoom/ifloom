// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"QuestsState"},
  data: {
    "quests": {"type":"QuestDef"},
  },
  types: {
    "QuestDef": {"has":{"id":"string","name":"string","stages":{"list":{"type":"QuestStage"}}},"may":{"description":"string","storyline":"string","starts":{"type":"Condition"},"secret":"boolean"}},
    "QuestStage": {"has":{"id":"string","hint":"string","done":{"type":"Condition"}}},
    "QuestsState": {"has":{"started":{"each":"number"},"reached":{"each":"number"},"done":{"each":"number"},"tracked":{"oneOf":["null","string"]},"seen":{"each":"number"}}},
  },
}
