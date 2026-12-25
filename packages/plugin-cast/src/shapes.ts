// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  traits: {
    "cast/person": {"type":"Person"},
  },
  types: {
    "Person": {"may":{"fullName":"string","pronouns":{"each":"string"},"home":"string","schedule":{"list":{"has":{"location":"string"},"may":{"when":{"type":"Condition"}}}},"talk":{"oneOf":["string",{"list":{"type":"TalkOption"}}]},"call":{"may":{"scene":"string","when":{"type":"Condition"},"busy":"string"}},"storyline":"string","met":{"type":"Condition"},"portrait":"string"}},
    "TalkDraw": {"has":{"from":"string"},"may":{"order":{"type":"StoryletOrder"},"otherwise":"string"}},
    "TalkOption": {"has":{"scene":{"oneOf":["string",{"type":"TalkDraw"}]}},"may":{"when":{"type":"Condition"},"label":"string","once":"boolean","blocked":{"list":{"type":"Blocked"}}}},
  },
}
