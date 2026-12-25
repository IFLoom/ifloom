// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"WardrobeState"},
  data: {
    "slots": {"type":"WardrobeSlot"},
  },
  traits: {
    "wardrobe/closet": {"type":"Closet"},
    "wardrobe/owned": {"type":"Owners"},
    "wardrobe/wearable": {"type":"Wearable"},
  },
  types: {
    "Closet": {"may":{"label":"string"}},
    "Owners": {"oneOf":["string",{"is":"player"},{"may":{"player":"number"},"each":"number"}]},
    "StatModifier": {"has":{"stat":"string"},"may":{"add":"number","multiply":"number"}},
    "WardrobeSlot": {"has":{"id":"string","label":"string"},"may":{"start":"string"}},
    "WardrobeState": {"has":{"worn":{"each":{"each":{"oneOf":["null","string"]}}},"owned":{"each":{"each":"number"}}}},
    "Wearable": {"has":{"slot":"string"},"may":{"onWear":{"list":{"type":"Effect"}},"onTakeOff":{"list":{"type":"Effect"}},"modifiers":{"list":{"type":"StatModifier"}}}},
  },
}
