/** The checks on the links an entity starts with, in its definition or a `create`. */
import { entityDef, parseRef } from './entities.ts'
import type { Game } from './game.ts'
import { endProblems, givenEnds, linkOf, type EntityLinks } from './links.ts'
import { shareProblems } from './shares.ts'

/** Returns what's wrong with the links an entity of a kind is given, in its definition or a `create`. */
export function givenProblems(game: Game, kind: string | undefined, ref: string | undefined, given: EntityLinks | undefined): string[] {
  return Object.entries(given ?? {}).flatMap(([id, ends]) => {
    const link = linkOf(game, id)
    if (!link) return [`unknown link "${id}"`]
    if (kind !== undefined && link.from !== kind) return [`link "${id}" goes from ${link.from}, not ${kind}`]
    const all = givenEnds(link, ends)
    const fields = all.flatMap(([far, stats]) => {
      const stray = far.endsWith(':$') || far.includes('$')
      const known = stray || far.endsWith(':*') || entityDef(game, far) !== undefined
      return [
        ...endProblems(link, ref, far),
        ...(known || parseRef(far)?.kind !== link.to ? [] : [`link "${id}" names unknown entity "${far}"`]),
        ...Object.keys(stats).flatMap((stat) => {
          const def = game.stats?.find((entry) => entry.id === stat)
          if (def?.of !== id) return [`no ${id} stat named "${stat}"`]
          return def.derive !== undefined ? [`stat "${stat}" is derived: it is worked out, never written`] : []
        }),
      ]
    })
    return [
      ...fields,
      ...shareProblems(
        game,
        link,
        all.map(([, stats]) => stats),
      ),
    ]
  })
}
