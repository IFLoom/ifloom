import { mountGame } from '@ifloom/react'
import module from './game.ts'

// The default layout has a Journal section, which opens the entries in a dialog.
mountGame(module.build())
