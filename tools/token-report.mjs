import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

const HELP = `사용법: node tools/token-report.mjs [--days N] [--json]
~/.claude/projects/<현재 경로의 / 를 - 로 바꾼 이름>/**/*.jsonl 의 message.usage
(input, output, cache_creation, cache_read)를 세션·모델·날짜별로 합산한다. 서브에이전트(sidechain) 포함.
.harness/logs/router.jsonl 은 kind/model 별 건수를 센다. 알 수 없는 줄은 무시한다.
  --days N  최근 N일 (기본 7)
  --json    JSON 으로 출력
종료 코드: 0 완료, 2 사용법 오류`

export const emptyTotals = () => ({ input: 0, output: 0, cacheCreation: 0, cacheRead: 0, messages: 0 })

function add(t, u) {
  t.input += u.input_tokens ?? 0
  t.output += u.output_tokens ?? 0
  t.cacheCreation += u.cache_creation_input_tokens ?? 0
  t.cacheRead += u.cache_read_input_tokens ?? 0
  t.messages += 1
}

export function parseTranscript(text, fallbackSession) {
  const byId = new Map()
  let anon = 0
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    let ev
    try {
      ev = JSON.parse(line)
    } catch {
      continue
    }
    const u = ev?.message?.usage
    if (!u || typeof u !== 'object' || !ev.timestamp) continue
    const key = ev.message.id ?? `anon-${anon++}`
    byId.set(key, {
      session: ev.sessionId ?? fallbackSession,
      model: ev.message.model ?? 'unknown',
      day: String(ev.timestamp).slice(0, 10),
      sidechain: Boolean(ev.isSidechain),
      usage: u,
    })
  }
  return [...byId.values()]
}

export function aggregate(records, sinceDay) {
  const bySession = {}
  const byModel = {}
  const byDay = {}
  let sidechain = emptyTotals()
  for (const r of records) {
    if (r.day < sinceDay || r.model === '<synthetic>') continue
    for (const [map, key] of [
      [bySession, r.session],
      [byModel, r.model],
      [byDay, r.day],
    ])
      add((map[key] ??= emptyTotals()), r.usage)
    if (r.sidechain) add(sidechain, r.usage)
  }
  return { bySession, byModel, byDay, sidechain }
}

function walk(dir) {
  const out = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...walk(p))
    else if (e.name.endsWith('.jsonl')) out.push(p)
  }
  return out
}

export function routerCounts(file, sinceDay) {
  const kind = {}
  const model = {}
  if (!existsSync(file)) return { kind, model, present: false }
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    try {
      const ev = JSON.parse(line)
      const day = String(ev.ts ?? ev.timestamp ?? '').slice(0, 10)
      if (day && day < sinceDay) continue
      if (ev.kind) kind[ev.kind] = (kind[ev.kind] ?? 0) + 1
      if (ev.model) model[ev.model] = (model[ev.model] ?? 0) + 1
    } catch {}
  }
  return { kind, model, present: true }
}

const fmt = n => n.toLocaleString('en-US')

function table(title, map, keyLabel) {
  const rows = Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
  if (rows.length === 0) return `${title}: 없음`
  const head = [keyLabel, '메시지', '입력', '출력', '캐시생성', '캐시읽기']
  const body = rows.map(([k, t]) => [k, fmt(t.messages), fmt(t.input), fmt(t.output), fmt(t.cacheCreation), fmt(t.cacheRead)])
  const w = head.map((h, i) => Math.max(h.length, ...body.map(r => r[i].length)))
  const line = r => r.map((c, i) => (i === 0 ? c.padEnd(w[i]) : c.padStart(w[i]))).join('  ')
  return [`${title}`, line(head), ...body.map(line)].join('\n')
}

export function run(argv, root = process.cwd(), home = homedir()) {
  let days = 7
  let json = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--help' || a === '-h') return { code: 0, out: HELP }
    if (a === '--json') json = true
    else if (a === '--days') {
      days = Number(argv[++i])
      if (!Number.isFinite(days) || days <= 0) return { code: 2, out: `--days 는 양수여야 함\n${HELP}` }
    } else return { code: 2, out: `알 수 없는 옵션: ${a}\n${HELP}` }
  }
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)
  const dir = join(home, '.claude/projects', root.replaceAll('/', '-'))
  let records = []
  let fileCount = 0
  if (existsSync(dir) && statSync(dir).isDirectory()) {
    for (const f of walk(dir)) {
      fileCount++
      records = records.concat(parseTranscript(readFileSync(f, 'utf8'), basename(f, '.jsonl')))
    }
  }
  const agg = aggregate(records, since)
  const router = routerCounts(join(root, '.harness/logs/router.jsonl'), since)
  if (json) return { code: 0, out: JSON.stringify({ since, dir, files: fileCount, ...agg, router }, null, 2) }
  const out = [`토큰 리포트 (최근 ${days}일, ${since} 이후) — 기록 ${fileCount}개`]
  if (fileCount === 0) out.push(`세션 기록 없음: ${dir}`)
  else
    out.push(
      table('\n[세션]', agg.bySession, '세션'),
      table('\n[모델]', agg.byModel, '모델'),
      table('\n[날짜]', agg.byDay, '날짜'),
      `\n서브에이전트(sidechain): 메시지 ${fmt(agg.sidechain.messages)}, 출력 ${fmt(agg.sidechain.output)}`
    )
  out.push(
    router.present
      ? `\n[라우터 판정] kind: ${JSON.stringify(router.kind)} / model: ${JSON.stringify(router.model)}`
      : '\n[라우터 판정] .harness/logs/router.jsonl 없음'
  )
  return { code: 0, out: out.join('\n') }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 2 ? process.stderr : process.stdout).write(`${out}\n`)
  process.exit(code)
}
