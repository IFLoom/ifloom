// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"MessagesState"},
  types: {
    "Arrival": {"has":{"key":"string","message":"string","turn":"number","day":"number"}},
    "MessagesState": {"has":{"arrived":{"list":{"type":"Arrival"}},"replied":{"each":"string"},"repliedOn":{"each":"number"},"read":{"each":{"is":true}},"due":{"oneOf":["null",{"has":{"key":"string","thread":"string","typing":"boolean"}}]}}},
  },
}
