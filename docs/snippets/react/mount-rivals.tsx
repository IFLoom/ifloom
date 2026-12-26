import { mountGame } from '@ifloom/react'
import { rivalsUi } from '@ifloom/plugin-rivals/react'
import module from './game.ts'

// A section goes in the side column, with what the rivals did last turn.
mountGame(module.build(), { plugins: [rivalsUi] })
