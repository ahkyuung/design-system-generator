import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { compareJudgements, parseStream, scoreCase, staticCheckSkill } from './lib.mjs'

const HELP = `사용법:
  node tools/skill-evals/run.mjs [--static]
      .claude/skills/*/SKILL.md 구조 검사 (무료): frontmatter, name==폴더, 참조 경로, 금지 패턴, .agents/skills 사본 일치
  node tools/skill-evals/run.mjs --live --skill <이름> [--yes] [--model <m>] [--budget <USD>]
      케이스(tools/skill-evals/cases/<이름>/*.json)를 임시 복사본에서 claude -p 로 실행하고 채점 (유료!)
      결과: .harness/skill-evals/<날짜>/<이름>.json
  node tools/skill-evals/run.mjs --live --skill router [--yes]
      라우터 케이스의 라벨(opus|sonnet|haiku)과 claude 판정을 비교. JEV_API_KEY 가 없으면 Jev 열은 건너뜀
유료 실행은 모델 호출 비용이 든다. --yes 없이는 경고만 출력하고 종료 1.
종료 코드: 0 통과, 1 실패/발견, 2 사용법 오류`

const here = dirname(fileURLToPath(import.meta.url))

export function staticRun(root) {
  const dir = join(root, '.claude/skills')
  if (!existsSync(dir)) return { code: 0, out: '스킬 없음 (.claude/skills 없음)' }
  const names = readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isDirectory())
    .map(e => e.name)
  const lines = []
  let bad = 0
  for (const n of names) {
    const f = join(dir, n, 'SKILL.md')
    if (!existsSync(f)) {
      lines.push(`❌ ${n}: SKILL.md 없음`)
      bad++
      continue
    }
    const text = readFileSync(f, 'utf8')
    const copy = join(root, '.agents/skills', n, 'SKILL.md')
    const problems = staticCheckSkill({ folder: n, text, root, agentsCopy: existsSync(copy) ? readFileSync(copy, 'utf8') : null })
    if (problems.length) {
      bad++
      lines.push(`❌ ${n}`, ...problems.map(p => `   - ${p}`))
    } else lines.push(`✅ ${n}`)
  }
  lines.push(`스킬 ${names.length}개 중 문제 ${bad}개`)
  return { code: bad ? 1 : 0, out: lines.join('\n') }
}

function loadCases(skill) {
  const d = join(here, 'cases', skill)
  if (!existsSync(d)) return []
  return readdirSync(d)
    .filter(n => n.endsWith('.json'))
    .sort()
    .map(n => JSON.parse(readFileSync(join(d, n), 'utf8')))
}

function makeSandbox(root, fixtureFile) {
  const dir = mkdtempSync(join(tmpdir(), 'skill-eval-'))
  const files = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8' }).stdout.split('\0').filter(Boolean)
  for (const f of files) {
    if (!existsSync(join(root, f))) continue
    mkdirSync(dirname(join(dir, f)), { recursive: true })
    cpSync(join(root, f), join(dir, f))
  }
  spawnSync('git', ['init', '-q'], { cwd: dir })
  if (fixtureFile && existsSync(fixtureFile)) {
    mkdirSync(join(dir, '.harness/fixtures'), { recursive: true })
    cpSync(fixtureFile, join(dir, '.harness/fixtures', fixtureFile.split('/').pop()))
  }
  return dir
}

function claude(args, cwd) {
  return spawnSync('claude', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
}

function liveSkill(root, skill, opts) {
  const cases = loadCases(skill)
  if (cases.length === 0) return { code: 2, out: `케이스 없음: tools/skill-evals/cases/${skill}/*.json` }
  const results = []
  for (const c of cases) {
    const fixture = c.setup?.fixture ? resolve(here, 'cases', skill, c.setup.fixture) : null
    const sandbox = makeSandbox(root, fixture)
    try {
      const args = [
        '-p',
        c.prompt,
        '--output-format',
        'stream-json',
        '--verbose',
        '--permission-mode',
        'acceptEdits',
        '--max-budget-usd',
        String(opts.budget),
      ]
      if (opts.model) args.push('--model', opts.model)
      const r = claude(args, sandbox)
      const parsed = parseStream(r.stdout ?? '')
      const score = scoreCase(c.expect ?? {}, parsed)
      results.push({
        id: c.id,
        pass: score.pass,
        checks: score.checks,
        toolCount: parsed.uses.length,
        cost: parsed.usage?.cost ?? null,
        error: r.status === 0 ? null : (r.stderr ?? '').slice(0, 300),
      })
    } finally {
      rmSync(sandbox, { recursive: true, force: true })
    }
  }
  const date = new Date().toISOString().slice(0, 10)
  const outDir = join(root, '.harness/skill-evals', date)
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, `${skill}.json`), `${JSON.stringify({ skill, date, results }, null, 2)}\n`)
  const lines = results.map(
    r =>
      `${r.pass ? '✅' : '❌'} ${r.id}${r.error ? ` (오류: ${r.error})` : ''}${r.checks
        .filter(k => !k.pass)
        .map(k => `\n   - 실패 ${k.kind}: ${k.want}`)
        .join('')}`
  )
  lines.push(`통과 ${results.filter(r => r.pass).length}/${results.length} → .harness/skill-evals/${date}/${skill}.json`)
  return { code: results.every(r => r.pass) ? 0 : 1, out: lines.join('\n') }
}

const RUBRIC = `작업 요청을 읽고 어떤 모델이 맡아야 하는지 한 단어(opus, sonnet, haiku)만 답하라.
기준 4가지: 1) 요구가 한 가지로 읽히는가 2) 한 도메인 안에 갇히는가 3) 틀리면 데이터나 생성 결과가 상하는가 4) 기존 패턴을 그대로 따라가는가.
하나라도 복잡이면 opus, 애매하면 opus. 기존 패턴을 따르는 정형 구현·탐색은 sonnet. 단순 변환·목록 정리·오탈자는 haiku.`

function liveRouter(root, opts) {
  const cases = loadCases('router')
  const judged = {}
  let cost = 0
  for (const c of cases) {
    const r = claude(
      ['-p', `${RUBRIC}\n\n요청: ${c.prompt}`, '--output-format', 'json', '--tools', '', ...(opts.model ? ['--model', opts.model] : [])],
      root
    )
    try {
      const j = JSON.parse(r.stdout)
      const word = String(j.result ?? '')
        .toLowerCase()
        .match(/opus|sonnet|haiku/)?.[0]
      if (word) judged[c.id] = word
      cost += j.total_cost_usd ?? 0
    } catch {}
  }
  const cmp = compareJudgements(cases, judged)
  const jevCol = process.env.JEV_API_KEY ? 'Jev 엔드포인트 미확정 → 건너뜀' : 'JEV_API_KEY 없음 → 건너뜀'
  const date = new Date().toISOString().slice(0, 10)
  const outDir = join(root, '.harness/skill-evals', date)
  mkdirSync(outDir, { recursive: true })
  writeFileSync(join(outDir, 'router.json'), `${JSON.stringify({ date, claude: cmp, jev: jevCol, cost }, null, 2)}\n`)
  const out = [
    '| 판정기 | 일치 | 일치율 | 비용 |',
    '|---|---|---|---|',
    `| claude -p | ${cmp.match}/${cmp.total} | ${(cmp.rate * 100).toFixed(0)}% | $${cost.toFixed(3)} |`,
    `| Jev | - | - | ${jevCol} |`,
    ...cmp.wrong.map(w => `불일치 ${w.id}: 라벨 ${w.label}, 판정 ${w.judged}`),
  ]
  return { code: 0, out: out.join('\n') }
}

export function run(argv, root = process.cwd()) {
  const opts = { live: false, yes: false, skill: null, model: null, budget: 1 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--help' || a === '-h') return { code: 0, out: HELP }
    if (a === '--static') opts.live = false
    else if (a === '--live') opts.live = true
    else if (a === '--yes') opts.yes = true
    else if (a === '--skill' || a === '--model' || a === '--budget') {
      const v = argv[++i]
      if (!v) return { code: 2, out: `${a} 값이 필요함\n${HELP}` }
      if (a === '--skill') opts.skill = v
      else if (a === '--model') opts.model = v
      else opts.budget = Number(v) || 1
    } else return { code: 2, out: `알 수 없는 옵션: ${a}\n${HELP}` }
  }
  if (!opts.live) return staticRun(root)
  if (!opts.skill) return { code: 2, out: `--live 에는 --skill <이름> 이 필요함\n${HELP}` }
  if (!opts.yes) {
    return {
      code: 1,
      out: `경고: --live 는 claude 모델을 케이스마다 호출해 비용이 든다 (케이스당 최대 $${opts.budget}). 진행하려면 --yes 를 붙여 다시 실행하라.`,
    }
  }
  return opts.skill === 'router' ? liveRouter(root, opts) : liveSkill(root, opts.skill, opts)
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 2 ? process.stderr : process.stdout).write(`${out}\n`)
  process.exit(code)
}
