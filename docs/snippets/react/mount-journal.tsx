import { mountGame } from '@ifloom/react'
import { journalUi } from '@ifloom/plugin-journal/react'
import module from './game.ts'

// A Journal section goes in the side column, and opens the entries in a dialog.
mountGame(module.build(), { plugins: [journalUi] })
