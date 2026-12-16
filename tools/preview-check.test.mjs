import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { test } from 'node:test'

import { BYPASS_ENV, BYPASS_HEADER, createGetter, parseArgs, runChecks, summarize } from './preview-check.mjs'

const ID = '0123456789abcdef'
const FAKE_SECRET = 'fake-bypass-value-for-test'
// 웹 앱 Next 설정의 SECURITY_HEADERS와 같은 값
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'content-security-policy': "frame-ancestors 'none'",
}

async function startFakeApp({ override } = {}) {
  const requests = []
  const server = createServer((req, res) => {
    requests.push({ method: req.method, url: req.url, headers: req.headers })
    const base = `http://${req.headers.host}`
    const json = (status, body, headers = {}) => {
      res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...headers })
      res.end(JSON.stringify(body))
    }
    const custom = override?.(req.url, { json, res, base })
    if (custom) return
    if (req.url === '/' || req.url === `/design-systems/${ID}`) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...SECURITY_HEADERS })
      return res.end('<!doctype html><title>dsg</title>')
    }
    if (req.url === `/api/design-systems/${ID}`) {
      return json(200, {
        id: ID,
        generatorVersion: '1.0.0',
        input: { name: 'acme' },
        report: { passed: true },
        files: [{ path: 'theme.css', content: '' }],
        registry: {
          index: `${base}/registry/${ID}/registry.json`,
          items: { theme: `${base}/registry/${ID}/theme.json`, rules: `${base}/registry/${ID}/rules.json` },
        },
      })
    }
    if (req.url === `/registry/${ID}/registry.json`)
      return json(200, { name: 'acme', homepage: `${base}/registry/${ID}`, items: [{ name: 'acme-theme' }] })
    if (req.url === `/registry/${ID}/theme.json` || req.url === `/registry/${ID}/rules.json`) {
      return json(200, { $schema: 'https://ui.shadcn.com/schema/registry-item.json', name: 'acme-theme', type: 'registry:theme', files: [] })
    }
    if (req.url === '/api/design-systems/not-a-valid-id') return json(400, { error: { code: 'INVALID_INPUT', message: '형식 오류' } })
    return json(404, { error: { code: 'NOT_FOUND', message: '없음' } })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return { baseUrl: `http://127.0.0.1:${port}`, requests, close: () => new Promise(resolve => server.close(resolve)) }
}

test('parseArgs: 인자가 없거나 틀리면 오류, 맞으면 출처와 id', () => {
  assert.ok(parseArgs([]).error)
  assert.ok(parseArgs(['https://a.example']).error)
  assert.ok(parseArgs(['not a url', ID]).error)
  assert.ok(parseArgs(['ftp://a.example', ID]).error)
  assert.ok(parseArgs(['https://a.example', 'ABC']).error)
  assert.ok(parseArgs(['https://a.example', ID, 'extra']).error)
  assert.deepEqual(parseArgs(['https://a.example/some/path/', ID]), { baseUrl: 'https://a.example', id: ID })
})

test('CLI: 인자가 없으면 요청 없이 종료 코드 2 (기본 대상 없음)', () => {
  const result = spawnSync(process.execPath, ['tools/preview-check.mjs'], { encoding: 'utf8' })
  assert.equal(result.status, 2)
  assert.match(result.stderr, /사용법/)
})

test('runChecks: 정상 앱이면 모두 통과하고, 서버가 받은 요청은 전부 GET이다', async () => {
  const app = await startFakeApp()
  try {
    const get = createGetter({ fetchImpl: fetch, baseUrl: app.baseUrl })
    const { results, notes } = await runChecks({ get, baseUrl: app.baseUrl, id: ID })

    assert.deepEqual(
      results.filter(result => !result.ok),
      []
    )
    assert.equal(summarize(results).code, 0)
    // 화면 2 + 조회 1 + 레지스트리 3(인덱스, theme, rules) + 없는 ID 2 + 형식 오류 ID 1
    assert.equal(results.length, 9)
    assert.equal(app.requests.length, 9)
    assert.deepEqual([...new Set(app.requests.map(request => request.method))], ['GET'])
    assert.ok(notes.some(note => note.includes(`npx shadcn@latest add ${app.baseUrl}/registry/${ID}/theme.json`)))
  } finally {
    await app.close()
  }
})

test('runChecks: CORS 헤더 누락, 404 대신 200, 리다이렉트, 401을 실패로 잡는다', async () => {
  const elsewhere = await startFakeApp()
  const app = await startFakeApp({
    override: (url, { json, res }) => {
      if (url === `/registry/${ID}/theme.json`)
        return json(200, { name: 'x', type: 'registry:theme', files: [] }, { 'access-control-allow-origin': '' }) ?? true
      if (url === '/api/design-systems/0000000000000000') return json(200, {}) ?? true
      if (url === `/design-systems/${ID}`) {
        res.writeHead(307, { location: `${elsewhere.baseUrl}/login` })
        res.end()
        return true
      }
      if (url === '/') {
        res.writeHead(401, { 'content-type': 'text/html' })
        res.end('auth')
        return true
      }
      return false
    },
  })
  try {
    const get = createGetter({ fetchImpl: fetch, baseUrl: app.baseUrl })
    const { results } = await runChecks({ get, baseUrl: app.baseUrl, id: ID })
    const failed = Object.fromEntries(results.filter(result => !result.ok).map(result => [result.name, result.detail]))

    assert.match(failed['생성기 화면 GET /'], /401 \(Vercel Deployment Protection/)
    assert.match(failed[`공유 화면 GET /design-systems/${ID}`], new RegExp(`307 → ${elsewhere.baseUrl}/login`))
    assert.match(failed[`레지스트리 항목 theme GET ${app.baseUrl}/registry/${ID}/theme.json`], /Access-Control-Allow-Origin/)
    assert.match(failed['없는 ID GET /api/design-systems/0000000000000000'], /404 기대/)
    assert.equal(summarize(results).code, 1)
    assert.deepEqual(elsewhere.requests, [], '리다이렉트를 따라가지 않는다')
    assert.deepEqual([...new Set(app.requests.map(request => request.method))], ['GET'])
  } finally {
    await app.close()
    await elsewhere.close()
  }
})

test('runChecks: 화면 응답에 보안 헤더 3종이 없거나 값이 다르면 실패', async () => {
  const app = await startFakeApp({
    override: (url, { res }) => {
      if (url === '/') {
        res.writeHead(200, { 'content-type': 'text/html', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'" })
        res.end('<!doctype html>')
        return true
      }
      return false
    },
  })
  try {
    const get = createGetter({ fetchImpl: fetch, baseUrl: app.baseUrl })
    const { results } = await runChecks({ get, baseUrl: app.baseUrl, id: ID })
    const failed = Object.fromEntries(results.filter(result => !result.ok).map(result => [result.name, result.detail]))
    assert.deepEqual(Object.keys(failed), ['생성기 화면 GET /'])
    assert.match(failed['생성기 화면 GET /'], /X-Content-Type-Options/)
    assert.match(failed['생성기 화면 GET /'], /Referrer-Policy/)
    assert.match(failed['생성기 화면 GET /'], /frame-ancestors/)
  } finally {
    await app.close()
  }
})

test('createGetter: 응답이 오지 않으면 제한 시간 뒤 요청 실패로 기록한다', async () => {
  const sockets = new Set()
  const server = createServer(() => {})
  server.on('connection', socket => sockets.add(socket))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const baseUrl = `http://127.0.0.1:${server.address().port}`
  try {
    const get = createGetter({ fetchImpl: fetch, baseUrl, timeoutMs: 50 })
    const startedAt = Date.now()
    const { results } = await runChecks({ get, baseUrl, id: ID })
    assert.ok(Date.now() - startedAt < 5_000)
    assert.match(results[0].detail, /요청 실패/)
    assert.equal(summarize(results).code, 1)
  } finally {
    for (const socket of sockets) socket.destroy()
    await new Promise(resolve => server.close(resolve))
  }
})

test('createGetter: GET·manual 리다이렉트만 쓰고, 우회 값은 baseUrl과 같은 출처에만 붙인다', async () => {
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url, init })
    return new Response('{}', { status: 200 })
  }
  const get = createGetter({ fetchImpl, baseUrl: 'https://preview.example', bypassSecret: FAKE_SECRET })

  await get('https://preview.example/api/design-systems/x')
  await get('https://other.example/registry/x/theme.json')

  assert.deepEqual(
    calls.map(call => [call.init.method, call.init.redirect]),
    [
      ['GET', 'manual'],
      ['GET', 'manual'],
    ]
  )
  assert.equal(calls[0].init.headers[BYPASS_HEADER], FAKE_SECRET)
  assert.equal(calls[1].init.headers[BYPASS_HEADER], undefined)
})

test('CLI: 로컬 가짜 서버에 GET만 보내고, 우회 값을 헤더로 보내되 출력하지 않는다', async () => {
  const app = await startFakeApp()
  try {
    const child = await new Promise(resolve => {
      const proc = spawn(process.execPath, ['tools/preview-check.mjs', app.baseUrl, ID], { env: { ...process.env, [BYPASS_ENV]: FAKE_SECRET } })
      let output = ''
      proc.stdout.on('data', chunk => {
        output += chunk
      })
      proc.stderr.on('data', chunk => {
        output += chunk
      })
      proc.on('close', code => resolve({ code, output }))
    })

    assert.equal(child.code, 0, child.output)
    assert.match(child.output, /점검 통과/)
    assert.doesNotMatch(child.output, new RegExp(FAKE_SECRET))
    assert.deepEqual([...new Set(app.requests.map(request => request.method))], ['GET'])
    assert.ok(app.requests.every(request => request.headers[BYPASS_HEADER] === FAKE_SECRET))
  } finally {
    await app.close()
  }
})
