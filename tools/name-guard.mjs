// 금지어 목록은 비공개라 일치한 단어는 출력 금지
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const HELP = `사용법: node tools/name-guard.mjs [--staged] [--history]
  (기본)     git 추적 + 무시되지 않은 미추적 파일의 내용과 경로를 검사
  --staged   스테이징된 파일 내용(git show :경로)과 경로만 검사
  --history  git log 커밋 메시지도 검사
금지어: .harness/forbidden-terms.local (한 줄에 하나, # 주석, re: 접두사는 정규식 'iu', 그 외는 대소문자 무시 부분 문자열)
CI에는 목록이 없으므로 환경변수 FORBIDDEN_TERMS(줄바꿈 구분)를 읽는다.
출력은 경로:줄: [term hidden #목록줄번호] 형식이며 일치한 단어는 출력하지 않는다.
종료 코드: 0 이상 없음/목록 없음, 1 발견, 2 사용법 오류`

const toNfc = s => s.normalize('NFC')

export function parseTerms(text) {
  const rules = []
  toNfc(text)
    .split(/\r?\n/)
    .forEach((raw, i) => {
      const line = raw.trim()
      if (!line || line.startsWith('#')) return
      if (line.startsWith('re:')) {
        try {
          const re = new RegExp(line.slice(3), 'iu')
          rules.push({ line: i + 1, test: s => re.test(toNfc(s)) })
        } catch {
          process.stderr.write(`경고: 목록 #${i + 1} 정규식이 올바르지 않아 건너뜀\n`)
        }
        return
      }
      const needle = line.toLowerCase()
      rules.push({ line: i + 1, test: s => toNfc(s).toLowerCase().includes(needle) })
    })
  return rules
}

export function scanText(text, rules) {
  const hits = []
  const lines = text.split(/\r?\n/)
  lines.forEach((l, idx) => {
    for (const r of rules) if (r.test(l)) hits.push({ line: idx + 1, rule: r.line })
  })
  return hits
}

export function isBinary(buf) {
  return buf.subarray(0, 8000).includes(0)
}

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 })
const gitList = (args, cwd) => git(args, cwd).toString('utf8').split('\0').filter(Boolean)

function loadRules(root) {
  const file = resolve(root, '.harness/forbidden-terms.local')
  if (existsSync(file)) return parseTerms(readFileSync(file, 'utf8'))
  if (process.env.FORBIDDEN_TERMS) return parseTerms(process.env.FORBIDDEN_TERMS)
  return null
}

export function run(argv, root = process.cwd()) {
  const flags = new Set(argv)
  for (const a of argv) if (!['--staged', '--history', '--help', '-h'].includes(a)) return { code: 2, out: `알 수 없는 옵션: ${a}\n${HELP}` }
  if (flags.has('--help') || flags.has('-h')) return { code: 0, out: HELP }

  const rules = loadRules(root)
  if (!rules) return { code: 0, out: '경고: .harness/forbidden-terms.local 없음 → 이전 이름 검사를 건너뜀' }
  if (rules.length === 0) return { code: 0, out: '경고: 금지어 목록이 비어 있음 → 검사할 것 없음' }

  const staged = flags.has('--staged')
  const files = (
    staged
      ? gitList(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], root)
      : gitList(['ls-files', '-co', '--exclude-standard', '-z'], root)
  ).filter(p => !p.startsWith('.harness/'))

  const findings = []
  for (const p of files) {
    const pathRules = rules.filter(r => r.test(p))
    // 경로 자체에 단어가 들어 있어 CI 로그에 경로 출력 금지
    const label = process.env.CI && pathRules.length > 0 ? '(경로 숨김)' : p
    for (const r of pathRules) findings.push(`${label}: [경로, term hidden #${r.line}]`)
    let buf
    try {
      buf = staged ? git(['show', `:${p}`], root) : readFileSync(resolve(root, p))
    } catch {
      continue
    }
    if (isBinary(buf)) continue
    for (const h of scanText(buf.toString('utf8'), rules)) findings.push(`${label}:${h.line}: [term hidden #${h.rule}]`)
  }

  if (flags.has('--history')) {
    let log = ''
    try {
      log = git(['log', '--format=%H%x1f%B%x1e'], root).toString('utf8')
    } catch {
      log = ''
    }
    for (const entry of log.split('\x1e')) {
      const [hash, body = ''] = entry.trim().split('\x1f')
      if (!hash) continue
      for (const h of scanText(body, rules)) findings.push(`커밋 ${hash.slice(0, 8)} 메시지:${h.line}: [term hidden #${h.rule}]`)
    }
  }

  if (findings.length === 0) return { code: 0, out: `이전 이름 검사 통과 (파일 ${files.length}개, 규칙 ${rules.length}개)` }
  return { code: 1, out: `이전 이름 ${findings.length}건 발견\n${findings.join('\n')}` }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 2 ? process.stderr : process.stdout).write(`${out}\n`)
  process.exit(code)
}
