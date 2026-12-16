// 빈 결과가 "위반 0"으로 읽히지 않게 화면 파일 없는 폴더가 있으면 결과 파일을 쓰지 않음
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HELP = `사용법: node tools/check-examples.mjs
  두 폴더(examples/withdrawal-before, examples/withdrawal-after)에 packages/checker 원본 검사기를 실행하고
  사람용 출력과 --json 출력을 examples/results/<before|after>.<txt|json>에 그대로 쓴다.
  before 설정: examples/config/before-rules.json, after 설정: 폴더 안 design-rules.json (둘 다 --config로 명시)
  src/app/withdraw/page.tsx가 없는 폴더가 있으면 결과 파일을 쓰지 않고 알린 뒤 끝난다.
종료 코드: 0 결과를 썼거나 화면 파일이 아직 없음(위반이 있어도 0), 1 준비 상태 오류(폴더·검사기·설정), 2 사용법 오류`

export const CHECKER_PATH = 'packages/checker/src/check-design-rules.mjs'
export const RESULTS_DIR = 'examples/results'
export const SCREEN_PATH = 'src/app/withdraw/page.tsx'
/** 원본과 바이트 단위로 같아야 두 폴더를 같은 검사기로 잰 것이 됨 */
export const INSTALLED_CHECKER_PATH = 'scripts/check-design-rules.mjs'

export const TARGETS = Object.freeze([
  // before에는 규칙 파일이 없어(DEMO-02) shadcn 기본 토큰 목록을 밖에서 넘김
  { name: 'before', dir: 'examples/withdrawal-before', config: 'examples/config/before-rules.json' },
  // 명시해야 규칙 파일이 없을 때 검사기가 기본 설정으로 돌지 않음 (CHK-01)
  { name: 'after', dir: 'examples/withdrawal-after', config: 'examples/withdrawal-after/design-rules.json' },
])

/** CHK-06: 0은 error 없음, 1은 error 있음. 둘 다 정상 측정 */
const MEASURED_EXIT_CODES = new Set([0, 1])

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function runChecker(root, target, isJson) {
  const args = [join(root, CHECKER_PATH), '--cwd', join(root, target.dir)]
  args.push('--config', join(root, target.config))
  if (isJson) args.push('--json')
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

function isMeasured(result, isJson) {
  if (!MEASURED_EXIT_CODES.has(result.status) || result.stdout.trim() === '') return false
  if (!isJson) return true
  try {
    const report = JSON.parse(result.stdout)
    return typeof report?.summary?.error === 'number' && typeof report.summary.warn === 'number'
  } catch {
    return false
  }
}

function findSetupErrors(root) {
  const errors = []
  const checkerPath = join(root, CHECKER_PATH)
  if (!existsSync(checkerPath)) return [`검사기 원본이 없습니다: ${CHECKER_PATH}`]
  for (const target of TARGETS) {
    if (!existsSync(join(root, target.dir))) errors.push(`폴더가 없습니다: ${target.dir}`)
    if (!existsSync(join(root, target.config))) errors.push(`설정 파일이 없습니다: ${target.config}`)
  }
  const after = TARGETS.find(target => target.name === 'after')
  const installed = join(root, after.dir, INSTALLED_CHECKER_PATH)
  if (existsSync(join(root, after.dir)) && (!existsSync(installed) || !readFileSync(installed).equals(readFileSync(checkerPath)))) {
    errors.push(`${after.dir}/${INSTALLED_CHECKER_PATH}가 ${CHECKER_PATH}와 바이트 단위로 같지 않습니다 (node tools/build-examples.mjs)`)
  }
  return errors
}

export function run(argv, root = REPO_ROOT) {
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  if (argv.length > 0) return { code: 2, out: `알 수 없는 옵션: ${argv[0]}\n${HELP}` }

  const setupErrors = findSetupErrors(root)
  if (setupErrors.length > 0) return { code: 1, out: `check:examples: 준비 상태 오류\n${setupErrors.map(line => `  ${line}`).join('\n')}` }

  const missingScreens = TARGETS.filter(target => !existsSync(join(root, target.dir, SCREEN_PATH)))
  if (missingScreens.length > 0) {
    const list = missingScreens.map(target => `  ${target.dir}/${SCREEN_PATH}`).join('\n')
    return {
      code: 0,
      out: `check:examples: 화면 파일이 아직 없다. 결과 파일을 쓰지 않았습니다.\n${list}\n사람 단계(examples/README.md 절차)로 화면을 만든 뒤 다시 실행하세요.`,
    }
  }

  const outputs = []
  for (const target of TARGETS) {
    for (const isJson of [false, true]) {
      const result = runChecker(root, target, isJson)
      if (!isMeasured(result, isJson)) {
        return {
          code: 1,
          out: `check:examples: 준비 상태 오류 — ${target.name} 검사기가 측정을 끝내지 못했습니다 (종료 코드 ${result.status}${isJson ? ', --json 출력에 summary 없음' : ', 출력 없음'})\n${result.stderr.trim()}`,
        }
      }
      outputs.push({ file: `${RESULTS_DIR}/${target.name}.${isJson ? 'json' : 'txt'}`, ...result })
    }
  }

  // 일부만 새 결과인 상태가 남지 않게 네 번 모두 끝난 뒤에 기록
  mkdirSync(join(root, RESULTS_DIR), { recursive: true })
  for (const output of outputs) writeFileSync(join(root, output.file), output.stdout)

  const lines = outputs.map(output => {
    const warning = output.stderr.trim() === '' ? '' : ` (stderr: ${output.stderr.trim()})`
    return `  ${output.file} — 검사기 종료 코드 ${output.status}${warning}`
  })
  return { code: 0, out: `check:examples: 결과를 썼습니다 (검사기: ${CHECKER_PATH})\n${lines.join('\n')}` }
}

if (import.meta.main) {
  const { code, out } = run(process.argv.slice(2))
  ;(code === 0 ? console.log : console.error)(out)
  process.exitCode = code
}
