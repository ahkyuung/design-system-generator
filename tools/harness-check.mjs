import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const HELP = `사용법: node tools/harness-check.mjs
순서대로 실행하고 ✅/❌ 로 요약한다 (실패해도 계속):
  yarn lint, yarn typecheck, yarn test:harness, sync-agents --check, name-guard, doc-links, e2e-lint, skill-evals --static
스크립트 파일이 없는 단계는 ⚠️ 건너뜀. 하나라도 실패하면 종료 1.
종료 코드: 0 모두 통과, 1 실패 있음, 2 사용법 오류`

export const STEPS = [
  { name: 'yarn lint', cmd: 'yarn', args: ['lint'] },
  { name: 'yarn typecheck', cmd: 'yarn', args: ['typecheck'] },
  { name: 'yarn test:harness', cmd: 'yarn', args: ['test:harness'] },
  { name: 'sync-agents --check', cmd: 'node', args: ['tools/sync-agents.mjs', '--check'], script: 'tools/sync-agents.mjs' },
  { name: 'name-guard', cmd: 'node', args: ['tools/name-guard.mjs'], script: 'tools/name-guard.mjs' },
  { name: 'doc-links', cmd: 'node', args: ['tools/doc-links.mjs'], script: 'tools/doc-links.mjs' },
  { name: 'e2e-lint', cmd: 'node', args: ['tools/e2e-lint.mjs'], script: 'tools/e2e-lint.mjs' },
  { name: 'skill-evals --static', cmd: 'node', args: ['tools/skill-evals/run.mjs', '--static'], script: 'tools/skill-evals/run.mjs' },
]

export function summarize(results) {
  const failed = results.filter(r => r.status === 'fail').length
  return { failed, code: failed ? 1 : 0 }
}

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) return console.log(HELP)
  if (argv.length) {
    console.error(`알 수 없는 옵션: ${argv[0]}\n${HELP}`)
    process.exit(2)
  }
  const root = process.cwd()
  const results = []
  for (const s of STEPS) {
    if (s.script && !existsSync(resolve(root, s.script))) {
      results.push({ name: s.name, status: 'skip' })
      console.log(`⚠️ ${s.name} — 스크립트 없음, 건너뜀`)
      continue
    }
    const r = spawnSync(s.cmd, s.args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    const ok = r.status === 0
    results.push({ name: s.name, status: ok ? 'pass' : 'fail' })
    console.log(`${ok ? '✅' : '❌'} ${s.name}`)
    if (!ok) {
      const tail = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').slice(-15).join('\n')
      console.log(tail.replace(/^/gm, '    '))
    }
  }
  const { failed, code } = summarize(results)
  console.log(failed ? `\n검증 실패 ${failed}건` : '\n검증 통과')
  process.exit(code)
}

// import.meta.main은 Node 24.2부터. 그 전에는 도구가 아무것도 안 하고 0으로 끝나 통과처럼 보임
if (import.meta.main === undefined) {
  console.error(
    `harness:check: Node ${process.versions.node}에는 import.meta.main이 없어 도구가 실행되지 않습니다. Node 24.2 이상(package.json engines)을 쓰세요`
  )
  process.exit(1)
}
if (import.meta.main) main(process.argv.slice(2))
