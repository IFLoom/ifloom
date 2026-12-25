// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"FeedState"},
  types: {
    "Comment": {"has":{"from":"string","text":"string"}},
    "FeedState": {"has":{"appeared":{"each":"number"},"own":{"list":{"type":"OwnPost"}},"reactions":{"each":{"has":{"likes":"number","comments":{"list":{"type":"Comment"}}}}},"seen":{"each":"number"}}},
    "OwnPost": {"has":{"id":"string","feed":"string","turn":"number","likes":"number","comments":{"list":{"type":"Comment"}}},"may":{"text":"string","image":"string","video":"string"}},
  },
}
