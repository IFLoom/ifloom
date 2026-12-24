// Keeps a released version's docs in a folder of their own:
//
//   node scripts/snapshot-docs.ts 0.3.0
//
// They come from the engine's release tag (@ifloom/engine@0.3.0), pages and snippets alike, never from the docs as they
// are now: by the time a version is kept, the latest docs already describe the one after it.
//
// The latest docs are docs/content/docs/(latest)/, served at /docs/….
// The copy goes to docs/content/docs/<version>/ and is served at
// /docs/<version>/…. Its meta.json makes it a version root titled
// <version>, so it shows in the docs' version dropdown next to the latest.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { codeOf, includesOf } from '../docs/lib/snippets.ts'

const version = process.argv[2]
if (!version || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) {
  console.error('Usage: node scripts/snapshot-docs.ts <version>, such as 0.1.0')
  process.exit(1)
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const kept = join(root, 'docs', 'content', 'docs', version)
if (existsSync(kept)) {
  console.error(`docs/content/docs/${version} already exists.`)
  process.exit(1)
}

const tag = `@ifloom/engine@${version}`
try {
  execFileSync('git', ['rev-parse', '--quiet', '--verify', `refs/tags/${tag}`], { cwd: root, stdio: 'ignore' })
} catch {
  console.error(`There's no tag ${tag} to take the docs from. If it was released, fetch it with: git fetch --tags`)
  process.exit(1)
}

// The release's own docs/, unpacked outside the checkout. The copy is made there and brought in once it's finished.
const released = mkdtempSync(join(tmpdir(), 'ifloom-docs-'))
process.on('exit', () => rmSync(released, { recursive: true, force: true }))
const archive = join(released, 'docs.tar')
execFileSync('git', ['archive', '--output', archive, `refs/tags/${tag}`, 'docs'], { cwd: root })
execFileSync('tar', ['-xf', archive, '-C', released])

const docs = join(released, 'docs', 'content', 'docs')
const latest = join(docs, '(latest)')
const target = join(docs, version)

// Not copied: the changelog, which covers every version and stays with the latest.
const skip = new Set(['changelog.md'])
for (const entry of readdirSync(latest)) {
  if (skip.has(entry)) continue
  cpSync(join(latest, entry), join(target, entry), { recursive: true })
}

// The version root: titled with the version, and without the changelog.
const metaFile = join(target, 'meta.json')
const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as { title: string; root: string; pages?: string[] }
meta.title = version
meta.pages = meta.pages?.filter((page) => page !== 'changelog')
writeFileSync(metaFile, JSON.stringify(meta, null, 2) + '\n')

// Links between pages are absolute (/docs/how-to/...), so point them into the
// snapshot. Links to the changelog keep pointing at the latest one.
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : /\.(md|mdx|json)$/.test(e.name) ? [join(dir, e.name)] : [],
  )
}
// The snippets a page includes from docs/snippets/ go on changing with the
// latest docs, so the copy gets them written into the page as they were.
const snippets = join(docs, '..', '..', 'snippets')
function inlineSnippets(text: string, file: string): string {
  const lines = text.split('\n')
  for (const include of includesOf(text)) {
    const at = fileURLToPath(new URL(include.path, pathToFileURL(file)))
    if (!at.startsWith(snippets)) continue
    const code = codeOf(include, existsSync(at) ? readFileSync(at, 'utf8') : undefined)
    if (!code.ok) throw new Error(`${relative(released, file)}:${include.line}: ${code.reason}`)
    let fence = '```'
    while (code.code.includes(fence)) fence += '`'
    lines[include.line - 1] = `${fence}${include.lang}${include.meta ? ` ${include.meta}` : ''}\n${code.code}\n${fence}`
  }
  return lines.join('\n')
}
for (const file of walk(target)) {
  const text = file.endsWith('.json') ? readFileSync(file, 'utf8') : inlineSnippets(readFileSync(file, 'utf8'), file)
  writeFileSync(file, text.replace(/\]\(\/docs\/(?!changelog\b)/g, `](/docs/${version}/`))
}

cpSync(target, kept, { recursive: true })
console.log(`The docs as ${tag} released them are in ${relative(process.cwd(), kept)}.`)
