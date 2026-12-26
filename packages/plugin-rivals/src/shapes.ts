// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"RivalsState"},
  data: {
    "moves": {"type":"RivalMoveDef"},
  },
  traits: {
    "rivals/rival": {"type":"Rival"},
  },
  types: {
    "MadeMove": {"has":{"rival":"string","move":"string","seen":"boolean"},"may":{"on":"string","names":{"may":{"rival":"string","on":"string"}}}},
    "Rival": {"has":{"moves":{"list":"string"}},"may":{"acts":{"type":"Amount"},"choose":{"oneOf":[{"is":"best"},{"is":"weighted"}]},"when":{"type":"Condition"}}},
    "RivalMoveDef": {"has":{"id":"string","score":{"type":"Amount"}},"may":{"each":{"oneOf":["string",{"type":"Select"}]},"when":{"type":"Condition"},"effects":{"list":{"type":"Effect"}},"text":"string","visible":{"type":"Condition"}}},
    "RivalsState": {"has":{"last":{"list":{"type":"MadeMove"}}}},
  },
}
