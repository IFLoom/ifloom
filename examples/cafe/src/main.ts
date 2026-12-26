import { mountGame } from '@ifloom/react'
import { journalUi } from '@ifloom/plugin-journal/react'
import { projectsUi } from '@ifloom/plugin-projects/react'
import { rivalsUi } from '@ifloom/plugin-rivals/react'
import { cornerCafe } from './game.ts'
import { Layout } from './layout.tsx'
import './styles.css'

// The café's own layout puts the books on the story: see layout.tsx.
mountGame(cornerCafe(), { layout: Layout, plugins: [journalUi, projectsUi, rivalsUi] })
