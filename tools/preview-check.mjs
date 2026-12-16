// 생성(POST)은 DB 쓰기라 보내지 않음. 사람이 화면에서 생성한 ID를 인자로 받음

const HELP = `사용법: node tools/preview-check.mjs <baseUrl> <id>
  baseUrl  Preview(또는 Production) 주소. 예: https://<프로젝트>-git-<브랜치>-<팀>.vercel.app
  id       화면에서 한 번 생성한 디자인 시스템 ID (16자 16진수)

GET 요청만 보낸다. 리다이렉트는 따라가지 않는다(3xx는 실패로 본다). 요청마다 10초 안에 응답이 없으면 실패로 본다.
화면 응답(/, /design-systems/<id>)의 보안 헤더 X-Content-Type-Options·Referrer-Policy·CSP frame-ancestors도 확인한다.
환경변수 VERCEL_AUTOMATION_BYPASS_SECRET가 있으면 baseUrl과 같은 출처에만
x-vercel-protection-bypass 헤더로 붙인다(값은 출력하지 않는다).
종료 코드: 0 모두 통과, 1 실패 있음, 2 사용법 오류`

const ID_PATTERN = /^[0-9a-f]{16}$/

const MISSING_IDS = ['0000000000000000', '0000000000000001']

const INVALID_ID = 'not-a-valid-id'

/** Protection Bypass for Automation 헤더 (https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation) */
export const BYPASS_HEADER = 'x-vercel-protection-bypass'
export const BYPASS_ENV = 'VERCEL_AUTOMATION_BYPASS_SECRET'
export const REQUEST_TIMEOUT_MS = 10_000

export function parseArgs(argv) {
  if (argv.length !== 2) return { error: '인자는 <baseUrl> <id> 두 개입니다' }
  const [rawBase, id] = argv
  if (!URL.canParse(rawBase)) return { error: 'baseUrl이 URL 형식이 아닙니다' }
  const base = new URL(rawBase)
  if (base.protocol !== 'https:' && base.protocol !== 'http:') return { error: 'baseUrl은 http(s) 주소여야 합니다' }
  if (!ID_PATTERN.test(id)) return { error: 'id는 16자 16진수 소문자여야 합니다' }
  return { baseUrl: base.origin, id }
}

/** 우회 헤더가 다른 출처로 넘어가지 않게 리다이렉트를 따라가지 않고 같은 출처에만 우회 값 부착 */
export function createGetter({ fetchImpl, baseUrl, bypassSecret, timeoutMs = REQUEST_TIMEOUT_MS }) {
  const baseOrigin = new URL(baseUrl).origin
  return async url => {
    const headers = { accept: 'application/json, text/html;q=0.9' }
    if (bypassSecret && new URL(url).origin === baseOrigin) headers[BYPASS_HEADER] = bypassSecret
    return fetchImpl(url, { method: 'GET', redirect: 'manual', headers, signal: AbortSignal.timeout(timeoutMs) })
  }
}

const readJson = async response => {
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

const describeStatus = response => {
  if (response.status >= 300 && response.status < 400) return `${response.status} → ${response.headers.get('location') ?? '(location 없음)'}`
  if (response.status === 401 || response.status === 403) {
    return `${response.status} (Vercel Deployment Protection일 수 있음: ${BYPASS_ENV}를 설정하거나 docs/deploy.md §7 참고)`
  }
  return String(response.status)
}

const securityHeaderChecks = response => [
  [response.headers.get('x-content-type-options') === 'nosniff', 'X-Content-Type-Options: nosniff 아님'],
  [response.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'Referrer-Policy: strict-origin-when-cross-origin 아님'],
  [
    /(^|;)\s*frame-ancestors 'none'\s*(;|$)/.test(response.headers.get('content-security-policy') ?? ''),
    "Content-Security-Policy에 frame-ancestors 'none' 없음",
  ],
]

const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value)

const expectResponse = (name, response, checks) => {
  const problems = []
  for (const [ok, message] of checks) if (!ok) problems.push(message)
  return { name, ok: problems.length === 0, detail: problems.length === 0 ? String(response.status) : problems.join('; ') }
}

export async function runChecks({ get, baseUrl, id }) {
  const results = []
  const notes = []
  const push = result => results.push(result)
  const safely = async (name, run) => {
    try {
      await run()
    } catch (error) {
      push({ name, ok: false, detail: `요청 실패: ${error instanceof Error ? error.message : String(error)}` })
    }
  }

  await safely('생성기 화면 GET /', async () => {
    const response = await get(`${baseUrl}/`)
    push(
      expectResponse('생성기 화면 GET /', response, [
        [response.status === 200, `상태 ${describeStatus(response)}`],
        [(response.headers.get('content-type') ?? '').includes('text/html'), 'content-type이 text/html이 아님'],
        [response.headers.get('x-powered-by') === null, 'X-Powered-By 헤더가 있음(next.config.ts poweredByHeader)'],
        ...securityHeaderChecks(response),
      ])
    )
  })

  await safely(`공유 화면 GET /design-systems/${id}`, async () => {
    const response = await get(`${baseUrl}/design-systems/${id}`)
    push(
      expectResponse(`공유 화면 GET /design-systems/${id}`, response, [
        [response.status === 200, `상태 ${describeStatus(response)}`],
        ...securityHeaderChecks(response),
      ])
    )
  })

  let registry
  await safely(`조회 API GET /api/design-systems/${id}`, async () => {
    const response = await get(`${baseUrl}/api/design-systems/${id}`)
    const body = response.status === 200 ? await readJson(response) : undefined
    registry = isObject(body) && isObject(body.registry) ? body.registry : undefined
    push(
      expectResponse(`조회 API GET /api/design-systems/${id}`, response, [
        [response.status === 200, `상태 ${describeStatus(response)}`],
        [response.headers.get('access-control-allow-origin') === '*', 'Access-Control-Allow-Origin: * 아님'],
        [response.headers.get('x-powered-by') === null, 'X-Powered-By 헤더가 있음'],
        [isObject(body) && body.id === id, '본문 id가 요청한 id와 다름'],
        [isObject(body) && typeof body.generatorVersion === 'string', 'generatorVersion 없음'],
        [isObject(body) && isObject(body.input) && isObject(body.report), 'input·report 없음'],
        [isObject(body) && Array.isArray(body.files) && body.files.length > 0, 'files가 비었거나 없음'],
        [registry !== undefined && typeof registry.index === 'string' && isObject(registry.items), 'registry.index·items 없음'],
      ])
    )
  })

  if (registry !== undefined && typeof registry.index === 'string' && isObject(registry.items)) {
    const registryUrls = [
      [
        '레지스트리 인덱스',
        registry.index,
        body => isObject(body) && typeof body.name === 'string' && Array.isArray(body.items) && body.items.length > 0,
      ],
      ...Object.entries(registry.items).map(([slug, url]) => [
        `레지스트리 항목 ${slug}`,
        url,
        body =>
          isObject(body) &&
          typeof body.name === 'string' &&
          typeof body.type === 'string' &&
          body.type.startsWith('registry:') &&
          Array.isArray(body.files),
      ]),
    ]
    for (const [label, url, isValidShape] of registryUrls) {
      const name = `${label} GET ${typeof url === 'string' ? url : '(주소 아님)'}`
      await safely(name, async () => {
        if (typeof url !== 'string' || !URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) {
          push({ name, ok: false, detail: '레지스트리 주소가 http(s) URL이 아님' })
          return
        }
        if (new URL(url).origin !== baseUrl) notes.push(`${label}: 출처가 baseUrl과 다름 (${new URL(url).origin}). NEXT_PUBLIC_SITE_URL을 확인하세요`)
        const response = await get(url)
        const body = response.status === 200 ? await readJson(response) : undefined
        push(
          expectResponse(name, response, [
            [response.status === 200, `상태 ${describeStatus(response)}`],
            [response.headers.get('access-control-allow-origin') === '*', 'Access-Control-Allow-Origin: * 아님'],
            [isValidShape(body), 'shadcn 레지스트리 형식이 아님(name·type·files 또는 name·items)'],
          ])
        )
      })
    }
    const theme = registry.items.theme
    if (typeof theme === 'string') notes.push(`설치 명령 예: npx shadcn@latest add ${theme}`)
  } else {
    push({ name: '레지스트리 인덱스·항목', ok: false, detail: '조회 API에서 registry 주소를 받지 못해 확인하지 못함' })
  }

  const missingId = MISSING_IDS.find(candidate => candidate !== id)
  for (const path of [`/api/design-systems/${missingId}`, `/registry/${missingId}/registry.json`]) {
    const name = `없는 ID GET ${path}`
    await safely(name, async () => {
      const response = await get(`${baseUrl}${path}`)
      const body = await readJson(response)
      push(
        expectResponse(name, response, [
          [response.status === 404, `상태 ${describeStatus(response)} (404 기대)`],
          [isObject(body) && isObject(body.error) && body.error.code === 'NOT_FOUND', 'error.code가 NOT_FOUND가 아님'],
          [response.headers.get('access-control-allow-origin') === '*', 'Access-Control-Allow-Origin: * 아님'],
        ])
      )
    })
  }

  const invalidPath = `/api/design-systems/${INVALID_ID}`
  await safely(`형식 오류 ID GET ${invalidPath}`, async () => {
    const response = await get(`${baseUrl}${invalidPath}`)
    const body = await readJson(response)
    push(
      expectResponse(`형식 오류 ID GET ${invalidPath}`, response, [
        [response.status === 400, `상태 ${describeStatus(response)} (400 기대)`],
        [isObject(body) && isObject(body.error) && body.error.code === 'INVALID_INPUT', 'error.code가 INVALID_INPUT이 아님'],
      ])
    )
  })

  return { results, notes }
}

export function summarize(results) {
  const failed = results.filter(result => !result.ok).length
  return { failed, code: failed === 0 ? 0 : 1 }
}

async function main(argv, env) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP)
    return 0
  }
  const parsed = parseArgs(argv)
  if (parsed.error) {
    console.error(`${parsed.error}\n\n${HELP}`)
    return 2
  }
  const bypassSecret = env[BYPASS_ENV] || undefined
  console.log(`대상: ${parsed.baseUrl}  ID: ${parsed.id}  (GET만, 우회 헤더 ${bypassSecret ? '있음' : '없음'})`)
  const get = createGetter({ fetchImpl: fetch, baseUrl: parsed.baseUrl, bypassSecret })
  const { results, notes } = await runChecks({ get, baseUrl: parsed.baseUrl, id: parsed.id })
  for (const result of results) console.log(`${result.ok ? '✅' : '❌'} ${result.name} — ${result.detail}`)
  for (const note of notes) console.log(`ℹ️ ${note}`)
  const { failed, code } = summarize(results)
  console.log(failed === 0 ? `\n점검 통과 (${results.length}건)` : `\n점검 실패 ${failed}건 / ${results.length}건`)
  return code
}

if (import.meta.main) process.exit(await main(process.argv.slice(2), process.env))
