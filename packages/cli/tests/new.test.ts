import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { TEMPLATES, THEMES, newGame, type ThemeName } from '../src/index.ts'
import { BASE_COMPILER_OPTIONS, pluginNames } from '../src/new.ts'

/** The packages each template adds besides IFLoom's, in the order its package.json lists them. */
// The react template's own layout.tsx is JSX, so it lists React and React's types. A copied example lists the same.
const REACT_DEPS = ['react', 'react-dom', '@tailwindcss/vite', '@types/react', '@types/react-dom', '@vitejs/plugin-react', 'tailwindcss', 'typescript']
// A template of our own adds Vitest for its test; a copied example comes without its tests.
const FRAMEWORK_DEPS: Partial<Record<(typeof TEMPLATES)[number], string[]>> = {
  react: [...REACT_DEPS, 'vitest'],
  novel: REACT_DEPS,
  cafe: REACT_DEPS,
  town: REACT_DEPS,
  vanilla: ['typescript', 'vitest'],
  vue: ['vue', '@vitejs/plugin-vue', 'typescript', 'vitest', 'vue-tsc'],
  svelte: ['svelte', '@sveltejs/vite-plugin-svelte', 'svelte-check', 'typescript', 'vitest'],
  next: [
    'next',
    'react',
    'react-dom',
    '@tailwindcss/postcss',
    '@types/node',
    '@types/react',
    '@types/react-dom',
    'postcss',
    'tailwindcss',
    'typescript',
    'vitest',
  ],
}

/** The templates of our own, which start with the door, its room and a test; the rest are copied examples. */
const OWN = new Set(['react', 'vanilla', 'vue', 'svelte', 'next'])

/** The files a template's game has besides src/game.ts, AGENTS.md, .gitignore and tsconfig.json: a page and a Vite config, or Next's own. */
const PAGE_FILES = (template: (typeof TEMPLATES)[number]) =>
  template === 'next'
    ? ['app/layout.tsx', 'app/page.tsx', 'app/Game.tsx', 'next.config.ts', 'postcss.config.mjs', 'README.md']
    : ['index.html', 'vite.config.ts']

const fresh = () => join(mkdtempSync(join(tmpdir(), 'ifloom-new-')), 'game')
/** Every @ifloom package has the engine's version, and a game or plugin names each by its caret range. */
/** The caret range a game names an @ifloom package by: that package's own version now. */
const rangeOf = (name: string) =>
  `^${(JSON.parse(readFileSync(new URL(`../../${name.replace('@ifloom/', '')}/package.json`, import.meta.url), 'utf8')) as { version: string }).version}`

/** The templates that make a game; `plugin` makes a plugin package. */
const GAMES = TEMPLATES.filter((template) => template !== 'plugin')

describe('ifloom new', () => {
  it.each(GAMES)('makes a game from the %s template, named for it', (template) => {
    const { dir, files } = newGame({ name: 'my-story', template, into: fresh() })
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    expect(pkg.name).toBe('my-story')
    // A game lists IFLoom's packages, and the framework it draws with and that framework's Vite plugin.
    const own = FRAMEWORK_DEPS[template] ?? []
    expect(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((dep) => !dep.startsWith('@ifloom/'))).toEqual(own)
    expect(files).toEqual(expect.arrayContaining(['src/game.ts', 'AGENTS.md', '.gitignore', 'tsconfig.json', ...PAGE_FILES(template)]))
    expect(files).not.toContain('gitignore')
    expect(files.some((file) => file.startsWith('dist/') || file.startsWith('node_modules/'))).toBe(false)
    // Ours ship one test that plays a choice, and a script to run it; an example's tests stay in the checkout.
    expect(files.filter((file) => file.startsWith('tests/'))).toEqual(OWN.has(template) ? ['tests/game.test.ts'] : [])
    expect(pkg.scripts.test).toBe(OWN.has(template) ? 'vitest run' : undefined)
    expect(readFileSync(join(dir, 'AGENTS.md'), 'utf8')).toContain('# My Story')
  })

  it.each(GAMES)('lays the %s game out as world/ and story/ content that game.ts assembles', (template) => {
    const { dir, files } = newGame({ name: 'my-story', template, into: fresh() })
    expect(files.some((file) => file.startsWith('src/world/'))).toBe(true)
    expect(files.some((file) => file.startsWith('src/story/'))).toBe(true)
    expect(readFileSync(join(dir, 'src/world/stats.ts'), 'utf8')).toContain('export const stats: Content = {')
    // The templates of our own start with one area of story; the examples have their own.
    if (!['novel', 'cafe', 'town'].includes(template)) {
      expect(readFileSync(join(dir, 'src/game.ts'), 'utf8')).toContain('loadGame([stats, opening]')
      expect(readFileSync(join(dir, 'src/story/opening.ts'), 'utf8')).toContain('export const opening: Content = {')
    }
  })

  it.each(GAMES)('writes the %s game a tsconfig that works outside the checkout, and a typecheck script', (template) => {
    const { dir } = newGame({ name: 'my-story', template, into: fresh() })
    const tsconfig = JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8'))
    expect(tsconfig.extends).toBeUndefined()
    expect(tsconfig.compilerOptions.customConditions).toBeUndefined()
    if (template !== 'next') expect(tsconfig.compilerOptions).toMatchObject({ ...BASE_COMPILER_OPTIONS, lib: expect.arrayContaining(['DOM']) })
    expect(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).scripts.typecheck).toBeDefined()
  })

  it("keeps the checkout's tsconfig.base.json for a game inside the checkout, by its path from there", () => {
    const root = fileURLToPath(new URL('../../../', import.meta.url))
    const scratch = join(root, 'node_modules/.cache', `ifloom-new-${process.pid}`)
    mkdirSync(scratch, { recursive: true })
    try {
      const { dir } = newGame({ name: 'inside', into: join(scratch, 'inside') })
      expect(JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')).extends).toBe('../../../../tsconfig.base.json')
    } finally {
      rmSync(scratch, { recursive: true, force: true })
    }
  })

  it("writes out the checkout's base settings, without its source condition", () => {
    const base = JSON.parse(readFileSync(new URL('../../../tsconfig.base.json', import.meta.url), 'utf8'))
    delete base.compilerOptions.customConditions
    expect(BASE_COMPILER_OPTIONS).toEqual(base.compilerOptions)
  })

  it('fills in the react game with its name and title', () => {
    const { dir } = newGame({ name: 'the-door', into: fresh() })
    expect(readFileSync(join(dir, 'src/game.ts'), 'utf8')).toContain("{ id: 'the-door', title: 'The Door' }")
    expect(readFileSync(join(dir, 'index.html'), 'utf8')).toContain('<title>The Door</title>')
  })

  it('starts a game with the theme asked for, paper if none is, and an example with its own', () => {
    for (const theme of THEMES) {
      const { dir, theme: got } = newGame({ name: 'styled', theme, into: fresh() })
      expect(got).toBe(theme)
      const css = readFileSync(join(dir, 'src/styles.css'), 'utf8')
      expect(css.match(/@ifloom\/react\/themes\//g)).toHaveLength(1)
      expect(css).toContain(`@import "@ifloom/react/themes/${theme}.css";`)
    }
    expect(newGame({ name: 'any', into: fresh() }).theme).toBe('paper')
    expect(newGame({ name: 'letter', template: 'novel', into: fresh() }).theme).toBe('paper')
    expect(newGame({ name: 'letter', template: 'novel', theme: 'terminal', into: fresh() }).theme).toBe('terminal')
    expect(newGame({ name: 'plain', template: 'vanilla', theme: 'paper', into: fresh() }).theme).toBeNull()
    expect(() => newGame({ name: 'odd', theme: 'neon' as never, into: fresh() })).toThrow(/no theme "neon"/)
  })

  it.each([
    ['novel', 'paper'],
    ['cafe', 'studio'],
    ['town', 'storybook'],
  ] as const)("keeps the %s example's colours with its own theme, %s, and takes them out for another", (template, own) => {
    const css = (theme?: ThemeName | 'none') => readFileSync(join(newGame({ name: 'styled', template, theme, into: fresh() }).dir, 'src/styles.css'), 'utf8')
    expect(css()).toContain(':root {')
    expect(css(own)).toBe(css())
    for (const theme of THEMES.filter((name) => name !== own)) {
      expect(css(theme).trim()).toBe(`@import "@ifloom/react/styles.css";\n@import "@ifloom/react/themes/${theme}.css";`)
    }
    expect(css('none').trim()).toBe('@import "@ifloom/react/styles.css";')
  })

  it.each(['react', 'novel'] as const)('leaves the preset out of the %s template with theme none', (template) => {
    const { dir, theme } = newGame({ name: 'plain-look', template, theme: 'none', into: fresh() })
    expect(theme).toBeNull()
    const css = readFileSync(join(dir, 'src/styles.css'), 'utf8')
    expect(css).toContain('@import "@ifloom/react/styles.css";')
    expect(css).not.toMatch(/@ifloom\/react\/themes\//)
  })

  it.each(['vanilla', 'vue', 'svelte'] as const)('uses no React in the %s template, and draws the plain game', (template) => {
    const { dir, files, theme } = newGame({ name: 'the-door', template, into: fresh() })
    expect(theme).toBeNull()
    const pkg = readFileSync(join(dir, 'package.json'), 'utf8')
    expect(pkg).not.toMatch(/react/)
    expect(pkg).toContain('@ifloom/audio')
    expect(pkg).toContain('@ifloom/browser')
    expect(files).toEqual(expect.arrayContaining(['src/main.ts', 'src/game.ts', 'src/styles.css']))
    expect(files).not.toContain('src/minigame.ts')
    expect(readFileSync(join(dir, 'src/game.ts'), 'utf8')).toContain("{ id: 'the-door', title: 'The Door' }")
    // Each starts the audio player and the minigame clock beside its runner.
    const runner = readFileSync(join(dir, template === 'vanilla' ? 'src/main.ts' : 'src/runner.ts'), 'utf8')
    for (const call of [
      'await browserRunner(game)',
      "from '@ifloom/browser'",
      'startAudio(runner)',
      'startClock(runner)',
      'startKeys(runner)',
      'runner.subscribe(',
    ])
      expect(runner).toContain(call)
  })

  it.each([
    ['react', 'react(), tailwindcss()', ['src/main.ts', 'src/layout.tsx', 'src/styles.css']],
    ['vue', 'vue()', ['src/App.vue', 'src/Layout.vue', 'src/Beat.vue', 'src/InputField.vue', 'src/Minigame.vue', 'src/Panel.vue']],
    ['svelte', 'svelte()', ['src/App.svelte', 'src/Layout.svelte', 'src/Beat.svelte', 'src/InputField.svelte', 'src/Minigame.svelte', 'src/Panel.svelte']],
  ] as const)("gives the %s template its framework's Vite plugin and components", (template, plugin, components) => {
    const { dir, files } = newGame({ name: 'framed', template, into: fresh() })
    expect(readFileSync(join(dir, 'vite.config.ts'), 'utf8')).toContain(`ifloom({ vite: { plugins: [${plugin}]`)
    expect(files).toEqual(expect.arrayContaining([...components]))
  })

  it('makes the next template a Next app that draws the game with the React UI, and has no Vite config', () => {
    const { dir, files, theme } = newGame({ name: 'the-door', template: 'next', into: fresh() })
    expect(theme).toBe('paper')
    expect(files).not.toContain('vite.config.ts')
    expect(files).not.toContain('index.html')
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    expect(pkg.scripts).toMatchObject({ dev: 'next dev', build: 'next build', check: 'ifloom check', typecheck: 'next typegen && tsc --noEmit' })
    expect(pkg.scripts.playtest).toMatch(/^ifloom playtest/)
    expect(readFileSync(join(dir, 'next.config.ts'), 'utf8')).not.toContain('transpilePackages')
    expect(readFileSync(join(dir, 'app/Game.tsx'), 'utf8')).toMatch(/^'use client'/)
    expect(readFileSync(join(dir, 'app/Game.tsx'), 'utf8')).toContain('browserRunner(game)')
    expect(readFileSync(join(dir, 'app/Game.tsx'), 'utf8')).toContain('layout={Layout}')
    expect(readFileSync(join(dir, 'src/layout.tsx'), 'utf8')).toContain('<Sidebar>')
    expect(readFileSync(join(dir, 'app/layout.tsx'), 'utf8')).toContain("title: 'The Door'")
    expect(readFileSync(join(dir, 'src/game.ts'), 'utf8')).toContain("{ id: 'the-door', title: 'The Door' }")
    expect(readFileSync(join(dir, 'README.md'), 'utf8')).toContain('# The Door')
    expect(readFileSync(join(dir, '.gitignore'), 'utf8')).toContain('.next')
  })

  it('gives the vanilla template the preset alone', () => {
    const { dir, files } = newGame({ name: 'plain', template: 'vanilla', into: fresh() })
    expect(readFileSync(join(dir, 'vite.config.ts'), 'utf8')).toContain('export default ifloom()')
    expect(files).toContain('src/layout.ts')
  })

  it('makes a plugin package from the plugin template, named for the plugin', () => {
    const { dir, files, theme } = newGame({ name: 'ifloom-plugin-rainy-day', template: 'plugin', into: fresh() })
    expect(theme).toBeNull()
    expect(files.sort()).toEqual([
      '.gitignore',
      'README.md',
      'package.json',
      'src/index.ts',
      'src/react/index.tsx',
      'src/shapes.ts',
      'tests/contracts.test.ts',
      'tests/rainy-day.test.ts',
      'tests/react.test.tsx',
      'tsconfig.json',
      'tsdown.config.ts',
    ])
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    expect(pkg).toMatchObject({
      name: 'ifloom-plugin-rainy-day',
      description: 'Rainy Day: a plugin for IFLoom.',
      license: 'MIT',
      // Published compiled: ES modules and their types, built into dist/ before it's packed. Its React UI is the /react subpath.
      exports: {
        '.': { types: './dist/index.d.ts', default: './dist/index.js' },
        './react': { types: './dist/react/index.d.ts', default: './dist/react/index.js' },
      },
      files: ['dist'],
      scripts: {
        build: 'ifloom shapes && tsdown',
        test: 'vitest run',
        shapes: 'ifloom shapes',
        typecheck: 'ifloom shapes --check && tsc --noEmit',
        prepublishOnly: 'npm run build',
      },
      // The engine is the game's: a caret peer, and a dev dependency for the plugin's own tests. React and its UI are optional peers.
      peerDependencies: { '@ifloom/engine': rangeOf('@ifloom/engine'), '@ifloom/react': rangeOf('@ifloom/react'), react: '^19.0.0' },
      peerDependenciesMeta: { '@ifloom/react': { optional: true }, react: { optional: true } },
    })
    expect(pkg.private).toBeUndefined()
    expect(pkg.dependencies).toBeUndefined()
    // The React UI's own @ifloom peers too, which Yarn wouldn't install for it.
    expect(Object.keys(pkg.devDependencies)).toEqual([
      '@ifloom/audio',
      '@ifloom/browser',
      '@ifloom/cli',
      '@ifloom/engine',
      '@ifloom/react',
      '@types/node',
      '@types/react',
      '@types/react-dom',
      'react',
      'react-dom',
      'tsdown',
      'typescript',
      'vitest',
    ])
    // Standalone: the tsconfig extends nothing in the checkout.
    expect(JSON.parse(readFileSync(join(dir, 'tsconfig.json'), 'utf8')).extends).toBeUndefined()
    const source = readFileSync(join(dir, 'src/index.ts'), 'utf8')
    for (const name of [
      "const ID = 'rainy-day'",
      'function rainyDayPlugin(): DefinedPlugin<RainyDayState, RainyDayView>',
      'export const rainyDay = Object.assign(rainyDayPlugin, { marked, mark, markCommand })',
      'definePlugin<RainyDayState, RainyDayView, typeof CALLS>',
      'conditions: {',
      'effects: {',
      'commands: {',
      'view: (',
      'const markCommand = (entry: string): CommandRef',
    ]) {
      expect(source).toContain(name)
    }
    expect(readFileSync(join(dir, 'tests/rainy-day.test.ts'), 'utf8')).toContain("from '../src/index.ts'")
    // Its contract test holds it to the plugin boundary and its README to its exports, with the engine's testing entry.
    expect(readFileSync(join(dir, 'tests/contracts.test.ts'), 'utf8')).toContain("from '@ifloom/engine/testing'")
    // The React UI: the kit's front door only, a module named for the plugin, declared once with its words as a constant.
    const ui = readFileSync(join(dir, 'src/react/index.tsx'), 'utf8')
    for (const name of [
      "from '@ifloom/react'",
      'export const rainyDayUi: PluginUi',
      "const RAINY_DAY = pluginKit('rainy-day', RAINY_DAY_WORDS)",
      '...RAINY_DAY,',
      'export const RAINY_DAY_WORDS',
      'export function useRainyDay()',
    ]) {
      expect(ui).toContain(name)
    }
    // Only the React UI's public entries, never a path inside it.
    expect(ui.match(/'@ifloom\/react[^']*'/g)?.every((spec) => spec === "'@ifloom/react'" || spec === "'@ifloom/react/kit'")).toBe(true)
    const readme = readFileSync(join(dir, 'README.md'), 'utf8')
    expect(readme).toContain('# Rainy Day')
    expect(readme).toContain('npm install ifloom-plugin-rainy-day')
    expect(readme).toContain('## Getting it listed')
    // Nothing is left to fill in but the TODOs.
    for (const file of files) expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(/\{\{\w+\}\}|__(?:id|camel|Pascal|CONSTANT)__/)
  })

  it("takes a plugin's id from its package name, and refuses one that can't be an id", () => {
    expect(pluginNames('weather')).toEqual({ id: 'weather', camel: 'weather', Pascal: 'Weather', CONSTANT: 'WEATHER', title: 'Weather' })
    expect(pluginNames('plugin-bus-stops')).toEqual({ id: 'bus-stops', camel: 'busStops', Pascal: 'BusStops', CONSTANT: 'BUS_STOPS', title: 'Bus Stops' })
    expect(pluginNames('ifloom-plugin-tide')).toMatchObject({ id: 'tide' })
    expect(() => newGame({ name: 'ifloom-plugin-2d', template: 'plugin', into: fresh() })).toThrow(/can't be a plugin's id/)
    expect(() => newGame({ name: 'tide.chart', template: 'plugin', into: fresh() })).toThrow(/can't be a plugin's id/)
  })

  it('refuses a bad name, an unknown template, and a folder already in use', () => {
    expect(() => newGame({ name: 'My Story', into: fresh() })).toThrow(/package name/)
    expect(() => newGame({ name: 'ok', template: 'epic' as never, into: fresh() })).toThrow(/no template "epic"/)
    const into = fresh()
    newGame({ name: 'ok', into })
    writeFileSync(join(into, 'notes.txt'), 'mine')
    expect(() => newGame({ name: 'ok', into })).toThrow(/isn't empty/)
    expect(existsSync(join(into, 'notes.txt'))).toBe(true)
  })
})
