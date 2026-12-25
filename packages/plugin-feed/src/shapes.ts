// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from '@ifloom/engine/plugin'

export const SHAPES: ShapeTable = {
  state: {"type":"FeedState"},
  data: {
    "feeds": {"type":"FeedDef"},
    "posts": {"type":"PostDef"},
  },
  types: {
    "Comment": {"has":{"from":"string","text":"string"}},
    "FeedDef": {"has":{"id":"string","name":"string"}},
    "FeedState": {"has":{"appeared":{"each":"number"},"own":{"list":{"type":"OwnPost"}},"reactions":{"each":{"has":{"likes":"number","comments":{"list":{"type":"Comment"}}}}},"seen":{"each":"number"}}},
    "OwnPost": {"has":{"id":"string","feed":"string","turn":"number","likes":"number","comments":{"list":{"type":"Comment"}}},"may":{"text":"string","image":"string","video":"string"}},
    "PostDef": {"has":{"id":"string","feed":"string","from":"string","when":{"type":"Condition"},"body":{"list":{"type":"Block"}}},"may":{"image":"string","video":"string","likes":"number"}},
  },
}
