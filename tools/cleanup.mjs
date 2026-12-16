import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

const HELP = `사용법: node tools/cleanup.mjs [--dry-run] [--yes]
삭제 대상(이것만):
  .harness/logs/*.jsonl         14일 지난 것
  .harness/skill-evals/*        30일 지난 것
  test-results/, playwright-report/   통째로
기본은 --dry-run(목록만 출력). 실제 삭제는 --yes.
종료 코드: 0 완료, 2 사용법 오류`

const DAY = 86400000

export function plan(root, now = Date.now()) {
  const items = []
  const old = (dir, days, filter = () => true) => {
    const d = join(root, dir)
    if (!existsSync(d)) return
    for (const n of readdirSync(d)) {
      const p = join(d, n)
      if (filter(n) && now - statSync(p).mtimeMs > days * DAY) items.push(p)
    }
  }
  old('.harness/logs', 14, n => n.endsWith('.jsonl'))
  old('.harness/skill-evals', 30)
  for (const d of ['test-results', 'playwright-report']) if (existsSync(join(root, d))) items.push(join(root, d))
  return items
}

export function run(argv, root = process.cwd()) {
  for (const a of argv) if (!['--dry-run', '--yes', '--help', '-h'].includes(a)) return { code: 2, out: `알 수 없는 옵션: ${a}\n${HELP}` }
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  if (argv.includes('--yes') && argv.includes('--dry-run')) return { code: 2, out: '--yes 와 --dry-run 은 함께 쓸 수 없음' }
  const items = plan(root)
  const rel = items.map(p => p.slice(root.length + 1))
  if (items.length === 0) return { code: 0, out: '정리할 것 없음' }
  if (!argv.includes('--yes')) return { code: 0, out: `[dry-run] 삭제 예정 ${items.length}개 (실제 삭제는 --yes)\n${rel.join('\n')}` }
  for (const p of items) rmSync(p, { recursive: true, force: true })
  return { code: 0, out: `삭제 ${items.length}개\n${rel.join('\n')}` }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 2 ? process.stderr : process.stdout).write(`${out}\n`)
  process.exit(code)
}
