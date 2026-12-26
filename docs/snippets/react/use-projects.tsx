import { useProjects } from '@ifloom/plugin-projects/react'

/** A line for the side column: who is out, and for how long. */
export function OutToday() {
  const running = useProjects()?.running ?? []
  return (
    <ul>
      {running.map((project) => (
        <li key={project.key}>
          {project.who.map((one) => one.name).join(', ')}: {project.name}, {project.left} to go
        </li>
      ))}
    </ul>
  )
}
