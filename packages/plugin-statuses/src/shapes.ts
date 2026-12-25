// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"StatusesState"},
  data: {
    "statuses": {"type":"StatusDef"},
  },
  types: {
    "ActiveRecord": {"has":{"id":"string","ends":{"list":"number"}}},
    "Reapply": {"oneOf":[{"is":"refresh"},{"is":"stack"}]},
    "StatModifier": {"has":{"stat":"string"},"may":{"add":"number","multiply":"number"}},
    "StatusDef": {"has":{"id":"string","name":"string","turns":"number"},"may":{"description":"string","until":{"type":"Condition"},"modifiers":{"list":{"type":"StatModifier"}},"effects":{"may":{"start":{"list":{"type":"Effect"}},"turn":{"list":{"type":"Effect"}},"end":{"list":{"type":"Effect"}}}},"reapply":{"type":"Reapply"},"max":"number"}},
    "StatusesState": {"has":{"active":{"list":{"type":"ActiveRecord"}}}},
  },
}
