import { mountGame } from '@ifloom/react'
import { projectsUi } from '@ifloom/plugin-projects/react'
import module from './game.ts'

// A Projects section goes in the side column, and opens the board in a dialog. projects.open() opens the same board.
mountGame(module.build(), { plugins: [projectsUi] })
