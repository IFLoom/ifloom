// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"UnlocksState"},
  data: {
    "cheats": {"type":"CheatDef"},
    "unlocks": {"type":"UnlockDef"},
  },
  types: {
    "CheatDef": {"has":{"id":"string","name":"string","effects":{"list":{"type":"Effect"}}},"may":{"description":"string","blocked":{"list":{"type":"Blocked"}},"group":"string","once":{"type":"Once"}}},
    "CheatUse": {"has":{"cheat":"string","turn":"number"}},
    "UnlockDef": {"has":{"id":"string","name":"string","hash":"string"},"may":{"description":"string","salt":"string","iterations":"number"}},
    "UnlocksState": {"has":{"unlocked":{"list":"string"},"cheated":{"list":{"type":"CheatUse"}}}},
  },
}
