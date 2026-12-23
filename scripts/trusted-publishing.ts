/**
 * Asks npm, before a release publishes anything, whether it accepts this workflow as each package's trusted publisher.
 * `npm publish` makes the same exchange, but hides npm's answer and fails with a bare ENEEDAUTH, by which time the
 * packages before it are out and a new game asks for ones that aren't.
 *
 * Each package is asked about as the npm CLI does it: an OIDC token from GitHub, exchanged with npm for one that can
 * publish that package. The npm token isn't used or printed, and expires by itself.
 */
export type Refusal = { name: string; reason: string }
type Env = Record<string, string | undefined>
type Request = (url: string, init: { method?: string; headers: Record<string, string>; signal: AbortSignal }) => Promise<Response>

const REGISTRY = 'https://registry.npmjs.org'

/** The packages npm wouldn't let this workflow publish, each with npm's reason. None outside GitHub Actions, where a publish uses a login. */
export async function refusedByNpm(names: string[], env: Env = process.env, request: Request = fetch, pause = 2_000): Promise<Refusal[]> {
  if (!env.GITHUB_ACTIONS) return []
  const url = env.ACTIONS_ID_TOKEN_REQUEST_URL
  const token = env.ACTIONS_ID_TOKEN_REQUEST_TOKEN
  if (!url || !token) return names.map((name) => ({ name, reason: "the job can't ask GitHub for an OIDC token: it needs `id-token: write`" }))
  const github = new URL(url)
  github.searchParams.set('audience', `npm:${new URL(REGISTRY).hostname}`)

  /** One request's JSON, or why there's none. A server's error or a dropped connection is tried again, a refusal isn't. */
  async function ask(from: string, address: string, bearer: string, method: string): Promise<{ body: Record<string, unknown> } | { reason: string }> {
    let reason = ''
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise((done) => setTimeout(done, pause))
      try {
        const answer = await request(address, {
          method,
          headers: { accept: 'application/json', authorization: `Bearer ${bearer}` },
          signal: AbortSignal.timeout(20_000),
        })
        const body = (await answer.json().catch(() => ({}))) as Record<string, unknown>
        if (answer.ok) return { body }
        reason = `${from} answered ${answer.status}${typeof body.message === 'string' ? `: ${body.message}` : ''}`
        if (answer.status < 500 && answer.status !== 429) break
      } catch (error) {
        reason = `${from} couldn't be asked: ${error instanceof Error ? error.message : String(error)}`
      }
    }
    return { reason }
  }

  const refused: Refusal[] = []
  for (const name of names) {
    const identity = await ask('GitHub', github.href, token, 'GET')
    if ('reason' in identity) {
      refused.push({ name, reason: identity.reason })
      continue
    }
    if (typeof identity.body.value !== 'string') {
      refused.push({ name, reason: 'GitHub answered without an OIDC token' })
      continue
    }
    const exchange = await ask('npm', `${REGISTRY}/-/npm/v1/oidc/token/exchange/package/${name.replaceAll('/', '%2f')}`, identity.body.value, 'POST')
    if ('reason' in exchange) refused.push({ name, reason: exchange.reason })
    else if (typeof exchange.body.token !== 'string') refused.push({ name, reason: 'npm answered without a token to publish with' })
  }
  return refused
}
