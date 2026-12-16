import { execFileSync, spawnSync } from 'node:child_process'

const HELP = `사용법: node tools/e2e-burn-in.mjs [--rounds <n>] [--base <브랜치>] [스펙 경로...]
스펙 경로가 없으면 e2e/ 전체. 빌드는 처음 한 번만 하고(E2E_SKIP_BUILD=1로 다시 쓰기) 회차마다
  1) playwright test <스펙> --repeat-each=2 --workers=1
  2) playwright test <스펙> --repeat-each=2
를 돌린다. --rounds를 주지 않으면 기준 브랜치(기본 main) 이후 e2e/_support/가 바뀌었을 때 3회, 아니면 1회.
종료 코드: 모두 통과 0, 하나라도 실패 1, 사용법 오류 2`

const SUPPORT_DIR = 'e2e/_support/'

export const parseArgs = argv => {
  const options = { rounds: undefined, base: process.env.E2E_SCOPE_BASE ?? 'main', specs: [] }
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--rounds' || arg === '--base') {
      const value = argv[index + 1]
      if (value === undefined || value.startsWith('--')) return { error: `${arg}에 값이 필요합니다` }
      if (arg === '--rounds') {
        const rounds = Number(value)
        if (!Number.isInteger(rounds) || rounds < 1) return { error: `--rounds는 1 이상의 정수여야 합니다: ${value}` }
        options.rounds = rounds
      } else options.base = value
      index += 1
    } else if (arg.startsWith('--')) return { error: `알 수 없는 옵션: ${arg}` }
    else options.specs.push(arg)
  }
  return options
}

export const toBurnInRuns = (specs, rounds) =>
  Array.from({ length: rounds }, () => [
    ['playwright', 'test', ...specs, '--repeat-each=2', '--workers=1'],
    ['playwright', 'test', ...specs, '--repeat-each=2'],
  ]).flat()

export const defaultRounds = changedFiles => (changedFiles.some(file => file.startsWith(SUPPORT_DIR)) ? 3 : 1)

const listChangedFiles = base => {
  const git = args => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean)
  return [
    ...git(['diff', '--name-only', `${base}...HEAD`]),
    ...git(['diff', '--name-only', 'HEAD']),
    ...git(['ls-files', '--others', '--exclude-standard']),
  ]
}

const runYarn = (args, env) => spawnSync('yarn', args, { stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1

if (import.meta.main) {
  const argv = process.argv.slice(2)
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(`${HELP}\n`)
    process.exit(0)
  }
  const options = parseArgs(argv)
  if ('error' in options) {
    process.stderr.write(`${options.error}\n${HELP}\n`)
    process.exit(2)
  }
  const rounds = options.rounds ?? defaultRounds(listChangedFiles(options.base))
  process.stdout.write(`burn-in: ${options.specs.length > 0 ? options.specs.join(' ') : 'e2e 전체'}, ${rounds}회\n`)
  if (runYarn(['workspace', '@dsg/web', 'build'], {}) !== 0) process.exit(1)
  const runs = toBurnInRuns(options.specs, rounds)
  for (const [index, args] of runs.entries()) {
    process.stdout.write(`\n[burn-in ${index + 1}/${runs.length}] yarn ${args.join(' ')}\n`)
    if (runYarn(args, { E2E_SKIP_BUILD: '1' }) !== 0) {
      process.stderr.write(`burn-in 실패: yarn ${args.join(' ')}\n`)
      process.exit(1)
    }
  }
  process.stdout.write(`\nburn-in 통과 (${runs.length}회 실행)\n`)
}
