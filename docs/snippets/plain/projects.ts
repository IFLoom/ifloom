import type { RunnerSnapshot } from '@ifloom/engine'
// add and drawChoices, as in the vanilla template's src/main.ts.
import { add, drawChoices } from './runner.ts'

/** What's under way, then the project being planned, or the ones on offer while nothing is. */
export function drawProjects(parent: HTMLElement, { view }: RunnerSnapshot): void {
  const projects = view.plugins.projects
  if (!projects) return
  for (const project of projects.running) {
    add(parent, 'h3', project.on ? `${project.name}: ${project.on.name}` : project.name)
    add(parent, 'p', `${project.who.map((one) => one.name).join(', ')}, ${project.left} of ${project.turns} turns to go`)
    drawChoices(parent, [project.cancel])
  }
  const { plan } = projects
  if (plan) {
    add(parent, 'h3', plan.on ? `${plan.name}: ${plan.on.name}` : plan.name)
    for (const person of plan.people) add(parent, 'p', person.picked ? `${person.name} is going` : person.name)
    // Each person's button takes them on, or leaves them out once they're chosen.
    drawChoices(
      parent,
      plan.people.map((person) => person.choice),
    )
    if (plan.chance !== null) add(parent, 'p', `${plan.chance}% chance`)
    drawChoices(parent, [plan.start, plan.cancel])
    return
  }
  for (const offer of projects.offers) {
    add(parent, 'h3', offer.name)
    add(parent, 'p', offer.description)
    // One button, or one for each entity it can be done on.
    drawChoices(parent, offer.plan ? [offer.plan] : offer.targets.map((target) => target.plan))
  }
}
