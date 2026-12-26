/**
 * Links: what joins one entity to another, such as the streets next to a street or the dishes someone can cook. Content
 * declares each sort in `links` and gives entities theirs, and play makes and parts them. A stat whose `of` names a
 * link is kept on each one, and is read and written by the stats feature. Reading and writing them is in `links.ts`.
 */
import { anyOf } from '../entities.ts'
import { givenProblems } from '../givenLinks.ts'
import { bindLink, endProblems, endsOf, givenEnds, isLinked, linkOf, setLinked, type LinkDef, type LinkState } from '../links.ts'
import { holdShares } from '../shares.ts'
import { dropLinkHistory } from './stats.ts'
import { byId, defineFeature, listWords, mergedById } from './feature.ts'

/** The links feature's state, condition, effect, content key and reference, as types. */
export type LinksShape = {
  state: {
    /**
     * The links play made, changed or parted, by the link's id, then the entity it's from, then the one it's to. Null is
     * a link of content's that play parted.
     *
     * A two-way link is kept once, under whichever reference sorts first. The rest are read from content.
     */
    links: Record<string, Record<string, Record<string, LinkState | null>>>
  }
  conditions: {
    /** A condition that holds while one entity is linked to another, such as `{ link: 'cooks', of: 'staff:ana', toward: 'dish:soup' }`. */
    link: { link: string; of: string; toward: string }
  }
  effects: {
    /**
     * An effect that links one entity to another, or parts them with `to: false`, such as
     * `{ link: 'cooks', of: 'staff:ana', toward: 'dish:soup', to: true }`. A new link's stats read their `start`.
     */
    link: { link: string; of: string; toward: string; to: boolean }
  }
  game: {
    /** The game's sorts of link between entities. */
    links?: LinkDef[]
  }
  pack: {
    /** The pack's sorts of link. A later pack's link replaces an earlier one with the same id. */
    links?: LinkDef[]
  }
  lists: 'link'
  references: {
    /** A reference to a sort of link by id, with the entities it's between. `'$'`, `'staff:*'` and an end left out pass. */
    link: { link: string; of?: string; toward?: string }
  }
}

/** The links feature, which joins entities to each other. */
export const links = defineFeature<LinksShape>({
  name: 'links',
  requires: ['entities'],
  state: { links: { start: () => ({}), load: () => ({}) } },
  conditions: {
    link: {
      holds: (state, condition, game) => {
        const link = linkOf(game, condition.link)
        const ends = endsOf(state, condition.of, condition.toward)
        return link !== undefined && ends !== undefined && isLinked(state, game, link, ...ends)
      },
      explain: (state, condition, game) => {
        const link = linkOf(game, condition.link)
        const ends = endsOf(state, condition.of, condition.toward)
        const joined = link !== undefined && ends !== undefined && isLinked(state, game, link, ...ends)
        return `${condition.of} is ${joined ? '' : 'not '}linked to ${condition.toward} by ${condition.link}`
      },
      references: (condition) => [{ link: condition.link, of: condition.of, toward: condition.toward }],
    },
  },
  effects: {
    link: {
      apply: (state, effect, game) => {
        const link = linkOf(game, effect.link)
        const ends = endsOf(state, effect.of, effect.toward)
        if (!link || !ends) return state
        const made = setLinked(state, game, link, ...ends, effect.to)
        if (made === state) return state
        // Parted, its past goes with it. Made, the shares beside it are held as they were.
        return !effect.to ? dropLinkHistory(made, game, link, ...ends) : setLinked(holdShares(state, game, link, ends[0]), game, link, ...ends, true)
      },
      references: (effect) => [
        { link: effect.link, of: effect.of, toward: effect.toward },
        ...(typeof effect.to === 'boolean' ? [] : [{ problem: 'a link effect says whether they are linked with to, true or false' }]),
      ],
    },
  },
  pack: mergedById<LinksShape['game'], LinksShape['pack'], LinkDef>({ pack: (pack) => pack.links }, (game, list) => {
    if (list.length) game.links = list
  }),
  content: { links: { declares: byId('link'), words: listWords('links', 'link', { label: true }) } },
  lists: ['link'],
  check: (game, tools) => {
    const all = game.links ?? []
    tools.twice(
      'link',
      'links',
      all.map((link) => link.id),
    )
    const kinds = new Map([...(game.plugins ?? []).flatMap((plugin) => plugin.content?.kinds ?? []), ...(game.kinds ?? [])].map((kind) => [kind.id, kind]))
    for (const link of all) {
      const source = { list: 'link', id: link.id }
      const where = `link ${link.id}`
      if (kinds.has(link.id)) tools.problem(source, where, "shares its id with a kind: a stat's of could mean either")
      if (link.both && link.from !== link.to)
        tools.problem(source, where, `is one link from both ends, so from and to are one kind, not ${link.from} and ${link.to}`)
      // An end the view doesn't list is left out, so the heading would always be over nothing.
      if (link.label !== undefined && link.listed !== false && kinds.get(link.to)?.listed === false)
        tools.problem(source, where, `has a label, but ${link.to} has listed: false, so nothing at its far end is shown`)
      tools.check(source, where, [
        { kind: link.from },
        ...(link.to === link.from ? [] : [{ kind: link.to }]),
        ...(typeof link.listed === 'object' ? [{ when: bindLink(link.listed, anyOf(link.from), anyOf(link.to)) }] : []),
      ])
    }
    for (const entity of game.entities ?? []) {
      const ref = `${entity.of}:${entity.id}`
      for (const what of givenProblems(game, entity.of, ref, entity.links)) tools.problem({ list: 'entity', id: ref }, `entity ${ref}`, what)
    }
    // One link has one set of stats: written from both ends, the two have to say the same.
    for (const link of all.filter((one) => one.both)) {
      const seen = new Map<string, Readonly<Record<string, number>>>()
      for (const entity of (game.entities ?? []).filter((one) => one.of === link.from && one.links?.[link.id])) {
        const ref = `${entity.of}:${entity.id}`
        for (const [far, stats] of givenEnds(link, entity.links![link.id]!)) {
          for (const [stat, value] of Object.entries(seen.get(`${far} ${ref}`) ?? {})) {
            if (stats[stat] !== undefined && stats[stat] !== value)
              tools.problem(
                { list: 'entity', id: ref },
                `entity ${ref}`,
                `link "${link.id}" with ${far} starts "${stat}" at ${stats[stat]}, and ${value} from the other end`,
              )
          }
          seen.set(`${ref} ${far}`, stats)
        }
      }
    }
  },
  resolve: (game) => ({
    link: (ref) => {
      const link = linkOf(game, ref.link)
      return link ? endProblems(link, ref.of, ref.toward) : [`unknown link "${ref.link}"`]
    },
  }),
})
