// Made from the types by `npm run shapes`. Don't edit it.
import type { ShapeTable } from './fits.ts'

export const SHAPES: ShapeTable = {
  state: {"has":{"version":{"is":1},"seed":"number","plugins":{"each":{"type":"PluginSlice"}},"entities":{"each":{"each":{"type":"EntityState"}}},"created":{"each":"number"},"removed":{"list":"string"},"you":{"oneOf":["null","string"]},"turn":"number","kv":{"each":{"type":"KvValue"}},"storylines":{"each":{"type":"StorylineState"}},"notices":{"list":{"type":"Notice"}},"fired":{"each":"number"},"settings":{"each":{"type":"KvValue"}},"stats":{"type":"Stats"},"sceneId":{"oneOf":["null","string"]},"seen":{"each":{"type":"Times"}},"chosen":{"each":{"type":"Times"}},"dealt":{"each":{"list":"string"}},"minigame":{"oneOf":["null",{"type":"MinigameState"}]},"flow":{"oneOf":["null",{"type":"FlowState"}]},"timers":{"each":{"type":"RunningTimer"}},"audio":{"type":"AudioState"},"media":{"type":"MediaState"},"panel":{"oneOf":["null",{"type":"OpenPanel"}]},"rolls":{"type":"RollsState"},"changes":{"list":{"type":"Change"}}},"may":{"gameVersion":"number"}},
  types: {
    "AudioState": {"has":{"channels":{"each":{"oneOf":["null","string"]}},"cues":{"list":{"has":{"seq":"number","track":"string"}}},"seq":"number","shown":"number","started":{"each":{"has":{"track":"string","turn":"number"}}}}},
    "Change": {"has":{"stat":"string","from":"number","to":"number","by":"number","label":"string","text":"string"},"may":{"of":"string"}},
    "EntityState": {"may":{"name":"string","description":"string","image":"string","like":"string","tags":{"list":"string"},"traitData":{"each":"any"},"stats":{"type":"Stats"},"kv":{"each":{"type":"KvValue"}},"traits":{"each":"any"}}},
    "FlowState": {"has":{"scene":"string","path":{"list":{"type":"FlowStep"}},"waiting":{"oneOf":["null",{"has":{"minigame":"string"}},{"has":{"panel":"string"}}]}}},
    "FlowStep": {"oneOf":[{"has":{"chose":"string"}},{"has":{"minigame":"string"}},{"has":{"panel":"string"}},{"has":{"point":"string"}}]},
    "KvValue": {"oneOf":["boolean","number","string"]},
    "MediaState": {"has":{"picks":{"each":"string"}}},
    "MinigameState": {"has":{"id":"string","state":"string","elapsed":"number","kv":{"each":"number"},"steps":"number"}},
    "Notice": {"has":{"id":"string","title":"string","turn":"number","seen":"boolean"},"may":{"text":"string","image":"string","tag":"string"}},
    "OpenPanel": {"has":{"panel":"string","with":{"type":"PluginArgs"}},"may":{"scene":"string"}},
    "PluginArgs": {"each":"any"},
    "PluginSlice": {"has":{"version":"number","state":"any"}},
    "Roll": {"has":{"key":"string","dice":"string","faces":{"list":"number"},"plus":"number","total":"number"},"may":{"against":"number","passed":"boolean","critical":{"oneOf":[{"is":"max"},{"is":"min"}]}}},
    "RollsState": {"has":{"made":"number","last":{"list":{"type":"Roll"}},"latest":{"each":{"type":"Roll"}}}},
    "RunningTimer": {"has":{"left":"number","total":"number"}},
    "SaveMeta": {"has":{"game":"string","slot":"string","name":"string","savedAt":"number","played":"number","turn":"number","when":{"oneOf":["null","string"]},"playerName":{"oneOf":["null","string"]},"packs":{"list":"string"},"plugins":{"each":"number"},"gameVersion":"number"}},
    "Stats": {"each":"number"},
    "StorylineState": {"has":{"closedUntil":{"oneOf":["null","number"]},"kv":{"each":{"type":"KvValue"}}}},
    "Times": {"has":{"n":"number","first":"number","last":"number"}},
  },
}
