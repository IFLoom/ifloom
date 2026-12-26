/**
 * The Corner Café: a management game, a week at a time.
 *
 * The shape this shows is the one a management game needs: things the game
 * keeps several of (staff, dishes), each with numbers of its own; people
 * hired and leaving in play; upkeep that runs over all of them each week; and
 * triggers that watch counts. A turn is a week, ended by a button. No places,
 * no characters, no clock: the café is the whole world.
 *
 * A game like this is mostly data, so most of it is in `world/`, a file per
 * kind (stats, staff, the menu, the streets, actions, triggers, the news, projects, the rival), with its two scenes in
 * `story/` and its sums in `rules.ts`. This file only puts it together.
 */
import { loadGame, type Content, type Loaded } from '@ifloom/engine'
import { defineGame, probe } from '@ifloom/cli/game'
import { journal } from '@ifloom/plugin-journal'
import { projects } from '@ifloom/plugin-projects'
import { rivals } from '@ifloom/plugin-rivals'
import { rules } from './rules.ts'
import { stats } from './world/stats.ts'
import { staff } from './world/staff.ts'
import { menu } from './world/menu.ts'
import { streets } from './world/streets.ts'
import { actions } from './world/actions.ts'
import { news } from './world/news.ts'
import { projects as work } from './world/projects.ts'
import { rivals as others } from './world/rivals.ts'
import { triggers } from './world/triggers.ts'
import { opening } from './story/opening.ts'
import { hiring } from './story/hiring.ts'

/** The game's content: the world, by kind, then the story. */
export const content: Content[] = [stats, staff, menu, streets, actions, triggers, news, work, others, opening, hiring]

/** The game: its content, with a base that has its own sums. */
export function cornerCafe(): Loaded {
  return loadGame(content, {
    id: 'corner-cafe',
    title: 'The Corner Café',
    // The book, where the week's news is written down, the café across the road, and the work the staff are sent out on.
    // The rival goes first as a week ends, so what a stall brings in is safe until the week after.
    plugins: [journal(), rivals(), projects()],
    rules,
  })
}

/** What the command line reads: the game, and where `ifloom playtest` and `ifloom snapshot` start, the opening scene closed and the doors open. */
export default defineGame({
  build: cornerCafe,
  start: (game) => probe('open', game, [{ scene: null }]).state,
  // What `ifloom playtest --runs 50 --turns 26` compares: the money, the name it has in town and the size of the team.
  metrics: { till: 'coins', reputation: 'reputation', staff: { count: 'staff' } },
})
