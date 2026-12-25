// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"MessagesState"},
  data: {
    "channels": {"type":"Channel"},
    "messages": {"type":"MessageDef"},
  },
  types: {
    "Arrival": {"has":{"key":"string","message":"string","turn":"number","day":"number"}},
    "Channel": {"has":{"id":"string","name":"string"}},
    "MessageDef": {"has":{"id":"string","channel":"string","from":"string","body":{"list":{"type":"Block"}}},"may":{"thread":"string","when":{"type":"Condition"},"drawnFrom":{"list":"string"},"weight":"number","replies":{"list":{"type":"ReplyDef"}},"effects":{"list":{"type":"Effect"}},"after":{"has":{"ms":"number"}},"typing":"boolean"}},
    "MessagesState": {"has":{"arrived":{"list":{"type":"Arrival"}},"replied":{"each":"string"},"repliedOn":{"each":"number"},"read":{"each":{"is":true}},"due":{"oneOf":["null",{"has":{"key":"string","thread":"string","typing":"boolean"}}]}}},
    "ReplyDef": {"has":{"id":"string"},"may":{"label":"string","when":{"type":"Condition"},"effects":{"list":{"type":"Effect"}}}},
  },
}
