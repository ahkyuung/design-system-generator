import { execFileSync, spawnSync } from 'node:child_process'

const HELP = `사용법: node tools/e2e-burn-in.mjs [--rounds <n>] [--base <브랜치>] [스펙 경로...]
스펙 경로가 없으면 e2e/ 전체. 빌드는 첫 실행에서 playwright.config.ts webServer가 yarn e2e와 같은 환경(.env.e2e)으로
한 번만 하고, 이후 실행은 E2E_SKIP_BUILD=1로 그 빌드를 다시 쓴다. 회차마다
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
  ])
    .flat()
    .map((args, index) => ({ args, env: index === 0 ? {} : { E2E_SKIP_BUILD: '1' } }))

export const defaultRounds = changedFiles => (changedFiles.some(file => file.startsWith(SUPPORT_DIR)) ? 3 : 1)

const listChangedFiles = base => {
  const git = args => execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean)
  return [
    ...git(['diff', '--name-only', '--no-renames', '-z', `${base}...HEAD`]),
    ...git(['diff', '--name-only', '--no-renames', '-z', 'HEAD']),
    ...git(['ls-files', '--others', '--exclude-standard', '-z']),
  ]
}

const runYarn = (args, env) => {
  const { E2E_SKIP_BUILD: _ignored, ...base } = process.env
  return spawnSync('yarn', args, { stdio: 'inherit', env: { ...base, ...env } }).status ?? 1
}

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
  const runs = toBurnInRuns(options.specs, rounds)
  for (const [index, { args, env }] of runs.entries()) {
    process.stdout.write(`\n[burn-in ${index + 1}/${runs.length}] yarn ${args.join(' ')}${index === 0 ? ' (빌드 포함)' : ''}\n`)
    if (runYarn(args, env) !== 0) {
      process.stderr.write(`burn-in 실패: yarn ${args.join(' ')}\n`)
      process.exit(1)
    }
  }
  process.stdout.write(`\nburn-in 통과 (${runs.length}회 실행)\n`)
}
