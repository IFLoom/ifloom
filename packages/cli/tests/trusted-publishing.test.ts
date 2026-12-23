import { describe, expect, it } from 'vitest'
import { refusedByNpm } from '../../../scripts/trusted-publishing.ts'

// The release's check that npm accepts the workflow for every package, with GitHub and npm played by a function.
const env = { GITHUB_ACTIONS: 'true', ACTIONS_ID_TOKEN_REQUEST_URL: 'https://github.test/token?api-version=2', ACTIONS_ID_TOKEN_REQUEST_TOKEN: 'job' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function servers(npm: (name: string, asked: number) => Response) {
  const calls: { url: string; method?: string; authorization?: string }[] = []
  const request = async (url: string, init: { method?: string; headers: Record<string, string> }) => {
    calls.push({ url, method: init.method, authorization: init.headers.authorization })
    if (url.startsWith('https://github.test/')) return json({ value: 'identity' })
    const name = decodeURIComponent(url.split('/package/')[1]!)
    return npm(name, calls.filter((call) => call.url === url).length)
  }
  return { calls, request }
}

describe('refusedByNpm', () => {
  it('asks npm about each package as npm publish does, and refuses none it accepts', async () => {
    const { calls, request } = servers(() => json({ token: 'npm' }, 201))
    expect(await refusedByNpm(['@ifloom/engine', 'ifloom'], env, request, 0)).toEqual([])
    expect(calls[0]).toEqual({ url: 'https://github.test/token?api-version=2&audience=npm%3Aregistry.npmjs.org', method: 'GET', authorization: 'Bearer job' })
    expect(calls[1]).toEqual({
      url: 'https://registry.npmjs.org/-/npm/v1/oidc/token/exchange/package/@ifloom%2fengine',
      method: 'POST',
      authorization: 'Bearer identity',
    })
    expect(calls).toHaveLength(4)
  })

  it("gives npm's reason for each one it refuses, and still asks about the rest", async () => {
    const { calls, request } = servers((name) => (name === 'ifloom' ? json({ token: 'npm' }) : json({ message: 'no trusted publisher' }, 404)))
    expect(await refusedByNpm(['@ifloom/audio', 'ifloom', '@ifloom/react'], env, request, 0)).toEqual([
      { name: '@ifloom/audio', reason: 'npm answered 404: no trusted publisher' },
      { name: '@ifloom/react', reason: 'npm answered 404: no trusted publisher' },
    ])
    expect(calls).toHaveLength(6)
  })

  it("tries again after a server's error, and gives up after three", async () => {
    const once = servers((_, asked) => (asked === 1 ? json({}, 503) : json({ token: 'npm' })))
    expect(await refusedByNpm(['ifloom'], env, once.request, 0)).toEqual([])
    const down = servers(() => json({}, 503))
    expect(await refusedByNpm(['ifloom'], env, down.request, 0)).toEqual([{ name: 'ifloom', reason: 'npm answered 503' }])
    expect(down.calls).toHaveLength(4)
  })

  it('refuses an answer with no token in it', async () => {
    const { request } = servers(() => json({}))
    expect(await refusedByNpm(['ifloom'], env, request, 0)).toEqual([{ name: 'ifloom', reason: 'npm answered without a token to publish with' }])
  })

  it('says when the job may not ask for a token, and asks nothing outside GitHub Actions', async () => {
    const { calls, request } = servers(() => json({}))
    expect(await refusedByNpm(['ifloom'], { GITHUB_ACTIONS: 'true' }, request, 0)).toEqual([
      { name: 'ifloom', reason: expect.stringContaining('id-token: write') },
    ])
    expect(await refusedByNpm(['ifloom'], {}, request, 0)).toEqual([])
    expect(calls).toEqual([])
  })
})
