import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'

import type { IConfig, IViolation, TRuleId } from './check-design-rules.mjs'
import {
  checkSource,
  createDefaultConfig,
  formatHumanReport,
  globToRegExp,
  maskComments,
  parseArgs,
  parseConfig,
  RULE_IDS,
} from './check-design-rules.mjs'

const SCRIPT_PATH = fileURLToPath(new URL('./check-design-rules.mjs', import.meta.url))
const FIXTURES_PATH = fileURLToPath(new URL('../fixtures/', import.meta.url))
const PASS_FIXTURES_PATH = join(FIXTURES_PATH, 'pass')
const FAIL_FIXTURES_PATH = join(FIXTURES_PATH, 'fail')
const CORE_ENTRY_PATH = fileURLToPath(new URL('../../core/src/index.ts', import.meta.url))

const FIXTURE_CONFIG = JSON.parse(readFileSync(join(FAIL_FIXTURES_PATH, 'design-rules.json'), 'utf8')) as IConfig

interface IJsonReport {
  version: number
  filesChecked: number
  summary: { error: number; warn: number }
  violations: IViolation[]
}

interface IGeneratedFileLike {
  path: string
  content: string
}

/** core를 import하면 checker의 tsc가 core 소스(Bundler 해석)까지 검사하게 됨. 실행 때만 불러오고 쓰는 모양만 적음 */
interface ICoreModule {
  generate: (input: unknown) => { files: IGeneratedFileLike[] }
}

const loadCore = async (): Promise<ICoreModule> => {
  // 동적 import는 any다. 위 interface가 이 테스트가 쓰는 core 공개 API(OUT-01)의 모양이다
  return (await import(/* @vite-ignore */ CORE_ENTRY_PATH)) as ICoreModule
}

const runChecker = (args: readonly string[], cwd?: string) => spawnSync(process.execPath, [SCRIPT_PATH, ...args], { encoding: 'utf8', cwd })

const runJson = (args: readonly string[]) => {
  const result = runChecker([...args, '--json'])
  return { status: result.status, stderr: result.stderr, report: JSON.parse(result.stdout) as IJsonReport }
}

const temporaryDirectories: string[] = []

const createProject = (files: Record<string, string>) => {
  const root = mkdtempSync(join(tmpdir(), 'dsg-checker-'))
  temporaryDirectories.push(root)
  for (const [relativePath, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, relativePath)), { recursive: true })
    writeFileSync(join(root, relativePath), content)
  }
  return root
}

afterAll(() => {
  for (const directory of temporaryDirectories) {
    rmSync(directory, { recursive: true, force: true })
  }
})

const fixtureConfig = (overrides: Partial<IConfig> = {}): IConfig => ({ ...FIXTURE_CONFIG, ...overrides })

const check = (source: string, file = 'src/app/page.tsx', config: IConfig = fixtureConfig()) =>
  checkSource(source, file, config).map(violation => [violation.rule, violation.value])

describe('fixture (DONE-03, CHK-03)', () => {
  const passReport = runJson(['--cwd', PASS_FIXTURES_PATH]).report
  const failReport = runJson(['--cwd', FAIL_FIXTURES_PATH]).report

  it.each(RULE_IDS.map(rule => [rule]))('%s pass fixture는 위반이 0건이다', rule => {
    const violations = passReport.violations.filter(violation => violation.file === `${rule}.tsx`)

    expect(violations).toEqual([])
  })

  it.each(RULE_IDS.map(rule => [rule]))('%s fail fixture는 그 규칙 위반이 1건 이상이고 다른 규칙은 없다', rule => {
    const violations = failReport.violations.filter(violation => violation.file === `${rule}.tsx`)

    expect(violations.length).toBeGreaterThan(0)
    expect(new Set(violations.map(violation => violation.rule))).toEqual(new Set([rule]))
  })

  it('pass·fail 폴더 모두 7개 파일을 검사한다', () => {
    expect([passReport.filesChecked, failReport.filesChecked]).toEqual([7, 7])
  })
})

describe('변형 접두사 (CHK-02)', () => {
  it.each([
    ['hover:bg-blue-500', 'DS001'],
    ['dark:text-gray-700', 'DS001'],
    ['md:border-red-200', 'DS001'],
    ['dark:hover:bg-zinc-800', 'DS001'],
    ['group-hover:bg-sky-500', 'DS001'],
    ['data-[state=open]:bg-blue-500', 'DS001'],
    ['!bg-blue-500', 'DS001'],
    ['bg-blue-500!', 'DS001'],
    ['md:hover:bg-[#fff]', 'DS002'],
    ['dark:bg-brand', 'DS003'],
    ['lg:p-[13px]', 'DS004'],
    ['[&>svg]:text-price-up', 'DS006'],
    ['focus:outline-none', 'DS007'],
  ])('%s를 접두사를 뗀 유틸리티로 판정해 %s로 보고하고 원래 클래스를 값으로 남긴다', (className, rule) => {
    const source = `<div className='${className}' />`

    const result = check(source)

    expect(result).toEqual([[rule, className]])
  })
})

describe('중복 보고 (CHK-04)', () => {
  it('bg-[#fff]는 DS002와 DS004에 걸리지만 DS002만 보고한다', () => {
    const result = check(`<div className='bg-[#fff]' />`)

    expect(result).toEqual([['DS002', 'bg-[#fff]']])
  })

  it('bg-blue-500은 DS001과 DS003에 걸리지만 DS001만 보고한다', () => {
    const result = check(`<div className='bg-blue-500' />`)

    expect(result).toEqual([['DS001', 'bg-blue-500']])
  })

  it('DS002를 끄면 같은 클래스를 DS004로 보고한다', () => {
    const config = fixtureConfig({ rules: { ...FIXTURE_CONFIG.rules, DS002: 'off' } })

    const result = check(`<div className='bg-[#fff]' />`, undefined, config)

    expect(result).toEqual([['DS004', 'bg-[#fff]']])
  })

  it('tokens에 없는 도메인 토큰은 DS003과 DS006 중 DS003만 보고한다', () => {
    const config = fixtureConfig({ tokens: ['primary'] })

    const result = check(`<div className='text-price-up' />`, undefined, config)

    expect(result).toEqual([['DS003', 'text-price-up']])
  })
})

describe('클래스 추출 (CHK-02)', () => {
  it.each([
    ['큰따옴표 속성', `<div className="bg-blue-500" />`],
    ['작은따옴표 속성', `<div className='bg-blue-500' />`],
    ['중괄호 안 문자열', `<div className={'bg-blue-500'} />`],
    ['템플릿 리터럴', '<div className={`p-2 bg-blue-500`} />'],
    ['템플릿 안 조건식', '<div className={`p-2 ${isActive ? "bg-blue-500" : ""}`} />'],
    ['조건부 문자열', `<div className={isActive ? 'bg-primary' : 'bg-blue-500'} />`],
    ['&& 조건', `<div className={isActive && 'bg-blue-500'} />`],
    ['cn()', `const classes = cn('p-2', isActive && 'bg-blue-500')`],
    ['clsx()', `const classes = clsx({ 'bg-blue-500': isActive })`],
    ['cva() 기본 클래스', `const variants = cva('bg-blue-500', {})`],
    ['cva() 변형', `const variants = cva('p-2', { variants: { tone: { info: 'bg-blue-500' } } })`],
    ['여러 줄 cn()', `const classes = cn(\n  'p-2',\n  'bg-blue-500'\n)`],
  ])('%s 안의 클래스를 읽는다', (_label, source) => {
    const result = check(source)

    expect(result).toEqual([['DS001', 'bg-blue-500']])
  })

  it('템플릿에서 ${...}에 붙은 조각(text-${tone}-500)은 완성되지 않은 이름이라 검사하지 않는다', () => {
    const result = check('<div className={`text-${tone}-500 bg-${tone}`} />')

    expect(result).toEqual([])
  })

  it('className 안의 cn()을 두 번 보고하지 않는다', () => {
    const result = check(`<div className={cn('bg-blue-500', className)} />`)

    expect(result).toEqual([['DS001', 'bg-blue-500']])
  })

  it('줄과 열은 1부터 세고 클래스 첫 글자를 가리킨다', () => {
    const source = `export function A() {\n  return <div className='p-2 bg-blue-500' />\n}\n`

    const [violation] = checkSource(source, 'src/a.tsx', fixtureConfig())

    expect(violation).toMatchObject({ file: 'src/a.tsx', line: 2, column: 30 })
  })

  it.each([
    ['// className="bg-blue-500"', '한 줄 주석'],
    ['/* <div className="bg-blue-500" /> */', '여러 줄 주석'],
    ["{/* <div className='bg-blue-500' /> */}", 'JSX 주석'],
  ])('%s처럼 %s 안의 클래스는 코드가 아니라 검사하지 않는다', source => {
    const result = check(source)

    expect(result).toEqual([])
  })

  it('문자열 안의 //는 주석으로 보지 않는다', () => {
    const source = `const url = 'https://example.com'; const classes = cn('bg-blue-500')`

    const result = check(source)

    expect(result).toEqual([['DS001', 'bg-blue-500']])
  })

  it('주석을 지워도 줄·열 위치가 그대로다', () => {
    const source = '/* a\n b */ x // c\ny'

    const masked = maskComments(source)

    expect(masked).toBe('    \n      x     \ny')
  })

  it('JSX 글자의 아포스트로피가 뒤의 클래스를 가리지 않는다', () => {
    const source = `<p>Don't</p>\n<div className='bg-blue-500' />`

    const result = check(source)

    expect(result).toEqual([['DS001', 'bg-blue-500']])
  })
})

describe('색 유틸리티 판정 (CHK-03)', () => {
  it.each([
    'text-xs text-sm text-2xl text-center text-wrap text-sm/6',
    'border border-2 border-x border-t-4 border-dashed border-collapse',
    'ring ring-2 ring-inset ring-offset-2 outline outline-2 outline-offset-2 outline-dashed',
    'shadow shadow-sm shadow-lg shadow-none divide-x divide-y-2 divide-dashed',
    'bg-cover bg-center bg-no-repeat bg-fixed bg-linear-to-r from-10% via-50% to-90%',
    'fill-none stroke-2 stroke-none accent-auto decoration-2 decoration-wavy',
    'bg-transparent bg-current text-inherit bg-white bg-black',
    'bg-primary/50 hover:bg-primary/90 text-muted-foreground border-border ring-ring ring-offset-background',
  ])('%s는 색 위반이 아니다', classes => {
    const result = check(`<div className='${classes}' />`)

    expect(result).toEqual([])
  })

  it.each([
    ['border-t-blue-500', 'DS001'],
    ['ring-offset-red-500', 'DS001'],
    ['decoration-pink-500', 'DS001'],
    ['shadow-[0_0_0_1px_#000]', 'DS002'],
    ['text-[red]', 'DS002'],
    ['bg-[color:var(--brand)]', 'DS004'],
    ['bg-[var(--brand)]', 'DS004'],
    ['bg-(--brand)', 'DS004'],
    ['bg-primary-foreground/50', undefined],
  ])('%s는 %s로 판정한다', (className, rule) => {
    const result = check(`<div className='${className}' />`)

    expect(result).toEqual(rule === undefined ? [] : [[rule, className]])
  })

  it('tokens가 비어 있으면 DS003을 판정하지 않는다 (CHK-01)', () => {
    const config = fixtureConfig({ tokens: [] })

    const result = check(`<div className='bg-brand bg-blue-500' />`, undefined, config)

    expect(result).toEqual([['DS001', 'bg-blue-500']])
  })

  it('off로 둔 규칙은 보고하지 않는다', () => {
    const config = fixtureConfig({ rules: { ...FIXTURE_CONFIG.rules, DS001: 'off', DS003: 'off' } })

    const result = check(`<div className='bg-blue-500' />`, undefined, config)

    expect(result).toEqual([])
  })
})

describe('DS005 인라인 style (CHK-03)', () => {
  it('색 속성마다 키 위치에 하나씩 보고하고 CSS 변수와 색이 아닌 속성은 허용한다', () => {
    const source = `<div style={{ '--primary': brand, width: 10, color: '#333', ...rest, borderTopColor: x, 'background-color': y }} />`

    const result = check(source)

    expect(result).toEqual([
      ['DS005', "color: '#333'"],
      ['DS005', 'borderTopColor: x'],
      ['DS005', 'background-color: y'],
    ])
  })

  it('style 값이 객체 변수면 검사하지 않는다', () => {
    const result = check('<div style={styles} />')

    expect(result).toEqual([])
  })
})

describe('DS006 도메인 토큰 (CHK-03)', () => {
  it('src/components/domain/ 안에서는 도메인 토큰을 써도 된다', () => {
    const result = check(`<span className='text-price-up bg-status-success' />`, 'src/components/domain/price-text.tsx')

    expect(result).toEqual([])
  })

  it('src/components/domain/ 밖에서 쓰면 warn으로 보고한다', () => {
    const violations = checkSource(`<span className='text-price-down' />`, 'src/app/page.tsx', fixtureConfig())

    expect(violations.map(violation => [violation.rule, violation.severity])).toEqual([['DS006', 'warn']])
  })
})

describe('DS007 포커스 표시 (CHK-03)', () => {
  it.each([
    ['outline-none focus-visible:ring-2', []],
    ['focus:outline-none focus-visible:outline-2', []],
    ['outline-hidden', [['DS007', 'outline-hidden']]],
    ['outline-none focus:ring-2', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:ring-0', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:ring-offset-2', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-background', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:ring-transparent', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:outline-0', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:outline-transparent', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:outline-offset-2', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:ring-inset', [['DS007', 'outline-none']]],
    ['outline-none focus-visible:ring-2 focus-visible:ring-offset-2', []],
    ['outline-none focus-visible:ring', []],
    ['outline-none focus-visible:outline-2 focus-visible:outline-offset-2', []],
  ])('한 묶음이 %s면 결과는 %j다', (classes, expected) => {
    const result = check(`<button className='${classes}' />`)

    expect(result).toEqual(expected)
  })

  it('className 안의 cn() 인자 전체를 한 묶음으로 본다', () => {
    const result = check(`<button className={cn('outline-none', isActive && 'focus-visible:ring-2')} />`)

    expect(result).toEqual([])
  })
})

describe('주석으로 볼지 가리기 (CHK-02)', () => {
  it.each([
    ['JSX 글자의 닫히지 않은 /*', '<p>Include src/* files</p>\n<div className="bg-red-500" />'],
    ['JSX 글자의 URL //', '<p>See https://x.io <b className="bg-red-500">x</b></p>'],
    ['정규식 리터럴 안의 //', 'u.replace(/^https?:\\/\\//,\'\'); <i className="bg-red-500"/>'],
    ['정규식 문자 집합 안의 /', "const re = /[/]+/; <i className='bg-red-500'/>"],
    ['JSX 글자의 백틱 하나', "<p>Press ` to open</p>\n{/* <div className='bg-blue-500' /> */}\n<i className='bg-red-500'/>"],
  ])('%s는 주석이 아니어서 뒤의 클래스를 가리지 않고, 진짜 주석은 그대로 가린다', (_label, source) => {
    const result = check(source)

    expect(result).toEqual([['DS001', 'bg-red-500']])
  })

  it('나눗셈 기호와 닫는 태그의 /는 정규식으로 읽지 않는다', () => {
    const source = "const half = total / 2 // 반\n<p>a/b</p><i className='bg-red-500'/>"

    const result = check(source)

    expect(result).toEqual([['DS001', 'bg-red-500']])
  })

  it('닫힌 /* */ 주석과 줄 끝 // 주석은 여전히 검사하지 않는다', () => {
    const source = "/* <i className='bg-red-500'/> */ x // <b className='bg-red-500'/>\n<u className='bg-blue-500'/>"

    const result = check(source)

    expect(result).toEqual([['DS001', 'bg-blue-500']])
  })

  it('BOM으로 시작하는 파일도 1행 열 번호가 BOM 없는 파일과 같다', () => {
    const source = '<div className="bg-red-500" />'

    const [withBom] = checkSource(`﻿${source}`, 'src/a.tsx', fixtureConfig())
    const [withoutBom] = checkSource(source, 'src/a.tsx', fixtureConfig())

    expect(withBom).toMatchObject({ line: 1, column: 17 })
    expect(withBom).toEqual(withoutBom)
  })
})

describe('합성 임의 값과 URL (CHK-03 DS002, CHK-04)', () => {
  it.each([
    ['border-[1px_solid_red]', 'DS002'],
    ['bg-[image:linear-gradient(red,blue)]', 'DS002'],
    ['shadow-[0_0_4px_rebeccapurple]', 'DS002'],
    ['[border:1px_solid_tan]', 'DS002'],
    ['outline-[2px_dashed_Navy]', 'DS002'],
    ["bg-[url('http://x/#fff')]", 'DS004'],
    ['bg-[url(/img/red.png)]', 'DS004'],
    ['grid-cols-[repeat(2,minmax(0,1fr))]', 'DS004'],
    ['grid-cols-[red_tan]', 'DS004'],
    ["[grid-template-areas:'red_tan']", 'DS004'],
    ['w-[calc(tan(45deg)*10px)]', 'DS004'],
    ['bg-[var(--red)]', 'DS004'],
    ["content-['red']", 'DS004'],
    ["font-['Navy_Sans']", 'DS004'],
    ['text-[length:var(--tan)]', 'DS004'],
  ])('%s는 %s로 판정한다', (className, rule) => {
    const result = check(`<div className="${className}" />`)

    expect(result).toEqual([[rule, className]])
  })

  it.each([
    ['text-shadow-red-500', 'DS001'],
    ['dark:text-shadow-sky-400/50', 'DS001'],
    ['text-shadow-brand', 'DS003'],
  ])('%s는 text-shadow 색 유틸리티라 %s로 판정한다', (className, rule) => {
    const result = check(`<div className='${className}' />`)

    expect(result).toEqual([[rule, className]])
  })

  it('text-shadow 크기 유틸리티와 text-shadow 토큰 색은 위반이 아니다', () => {
    const result = check(`<div className='text-shadow-2xs text-shadow-lg text-shadow-none text-shadow-lg/20 text-shadow-primary' />`)

    expect(result).toEqual([])
  })
})

describe('사람용 출력의 제어 문자 (CHK-05, SEC-11)', () => {
  it('file과 value의 제어 문자를 \\xNN으로 바꿔 터미널에 그대로 내보내지 않는다', () => {
    const violation: IViolation = {
      rule: 'DS003',
      severity: 'error',
      file: 'src/\u001b]0;x\u0007a.tsx',
      line: 1,
      column: 1,
      value: 'bg-x\u001b[2J\u009b',
      message: 'm',
    }

    const output = formatHumanReport([violation], 1)

    expect(output).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/)
    expect(output.split('\n')[0]).toBe('src/\\x1b]0;x\\x07a.tsx:1:1  error  DS003  bg-x\\x1b[2J\\x9b — m')
  })

  it('--json 출력은 JSON 문자열 이스케이프라 제어 문자가 그대로 나가지 않는다', () => {
    const root = createProject({ 'design-rules.json': JSON.stringify({ tokens: ['primary'] }), 'src/a.tsx': `<div className='bg-x\u001b[2J' />\n` })

    const result = runChecker(['--cwd', root, '--json'])

    expect(result.stdout).not.toContain('\u001b')
    expect(result.stdout).toContain('\\u001b')
  })
})

describe('악의적 입력의 실행 시간 (CHK-07, SEC-11)', () => {
  const measure = (run: () => void) => {
    const start = performance.now()
    run()
    return performance.now() - start
  }

  it.each([
    ['짝 없는 className={ 5만 개', '<div className={'.repeat(50000)],
    ['짝 없는 cn( 5만 개', 'cn('.repeat(50000)],
    ['짝 없는 style={{ 5만 개', '<div style={{'.repeat(50000)],
    ['겹겹이 닫힌 className={ 2만 개', `${"<a className={x('bg-red-500', ".repeat(20000)}${')}'.repeat(20000)}`],
    ['닫히지 않은 템플릿 안의 className={ 5만 개', `<a className={\`${'<b className={'.repeat(50000)}`],
    ['닫히지 않은 /* 5만 개', '/*'.repeat(50000)],
    ['짝 없는 백틱과 ${ 5만 개', '`${'.repeat(50000)],
    ['키가 5만 개인 style 객체', `<div style={{ ${'a: 1, '.repeat(50000)}}} />`],
    ['한 줄에 이스케이프된 따옴표 5만 개', `<div className={cn(${"'\\".repeat(50000)})} />`],
    ['한 줄에 닫히지 않는 정규식 5만 개', `x = ${'(/['.repeat(50000)}`],
  ])('%s가 든 파일도 1초 안에 검사를 끝낸다', (_label, source) => {
    const elapsed = measure(() => checkSource(source, 'src/a.tsx', fixtureConfig()))

    expect(elapsed).toBeLessThan(1000)
  })

  it('짝 없는 className={ 뒤에 있는 닫힌 className의 위반은 그대로 보고한다', () => {
    const source = `<div className={broken\n<b className={cn('bg-red-500')} />\n<i className='bg-blue-500' />`

    const result = check(source)

    expect(result).toEqual([
      ['DS001', 'bg-red-500'],
      ['DS001', 'bg-blue-500'],
    ])
  })

  it("include에 '{a,b}'를 20번 이어 붙여 중괄호 확장이 상한을 넘으면 설정 형식 오류다", () => {
    const result = parseConfig(JSON.stringify({ include: ['{a,b}'.repeat(20)] }))

    expect(result).toEqual({ isValid: false, message: expect.stringContaining('중괄호') })
  })

  it('중괄호 확장이 상한을 넘는 설정이면 1초 안에 2로 끝난다', () => {
    const root = createProject({ 'design-rules.json': JSON.stringify({ exclude: ['{a,b}'.repeat(20)] }), 'src/a.tsx': '' })

    const start = performance.now()
    const result = runChecker(['--cwd', root])

    expect(performance.now() - start).toBeLessThan(1000)
    expect(result.status).toBe(2)
    expect(result.stderr).toContain('중괄호')
  })

  it('1 MiB를 넘는 파일은 검사하지 않고 stderr에 경고를 남긴다', () => {
    const root = createProject({
      'src/big.tsx': `<div className='bg-red-500' />\n${' '.repeat(1024 * 1024)}`,
      'src/small.tsx': `<div className='bg-blue-500' />\n`,
    })

    const { status, report, stderr } = runJson(['--cwd', root])

    expect(status).toBe(1)
    expect(report.filesChecked).toBe(1)
    expect(report.violations.map(violation => violation.file)).toEqual(['src/small.tsx'])
    expect(stderr).toContain('src/big.tsx')
    expect(stderr).toContain('1 MiB')
  })
})

describe('파일 찾기 (CHK-01, CHK-07)', () => {
  it('설정 파일에 $schema 키가 있어도 형식 오류가 아니다', () => {
    const result = parseConfig(JSON.stringify({ $schema: './design-rules.schema.json', tokens: ['primary'] }))

    expect(result).toEqual({ isValid: true, config: { ...createDefaultConfig(), tokens: ['primary'] } })
  })

  it('node_modules, .next, dist, build, .git 폴더는 include에 맞아도 검사하지 않는다', () => {
    const violating = `<div className='bg-blue-500' />\n`
    const root = createProject({
      'design-rules.json': JSON.stringify({ include: ['**/*.tsx'] }),
      'src/a.tsx': violating,
      'node_modules/pkg/a.tsx': violating,
      '.next/server/a.tsx': violating,
      'dist/a.tsx': violating,
      'build/a.tsx': violating,
      '.git/a.tsx': violating,
      'src/dist/a.tsx': violating,
    })

    const { report } = runJson(['--cwd', root])

    expect(report.filesChecked).toBe(1)
    expect(report.violations.map(violation => violation.file)).toEqual(['src/a.tsx'])
  })

  it('심볼릭 링크는 파일이든 폴더든 따라가지 않는다', () => {
    const outside = createProject({ 'linked/a.tsx': `<div className='bg-blue-500' />\n` })
    const root = createProject({ 'src/real.tsx': `<div className='bg-primary' />\n` })
    symlinkSync(join(outside, 'linked'), join(root, 'src/linked-dir'), 'dir')
    symlinkSync(join(outside, 'linked/a.tsx'), join(root, 'src/linked-file.tsx'), 'file')

    const { report } = runJson(['--cwd', root])

    expect(report.filesChecked).toBe(1)
    expect(report.violations).toEqual([])
  })
})

describe('설정과 glob (OUT-05, CHK-07)', () => {
  it.each([
    ['src/**/*.{tsx,jsx}', 'src/app/page.tsx', true],
    ['src/**/*.{tsx,jsx}', 'src/page.jsx', true],
    ['src/**/*.{tsx,jsx}', 'src/page.ts', false],
    ['src/**/*.{tsx,jsx}', 'app/src/page.tsx', false],
    ['src/components/ui/**', 'src/components/ui/button.tsx', true],
    ['*.tsx', 'a/b.tsx', false],
    ['**/*.tsx', 'b.tsx', true],
  ])('glob %s는 %s에 %s다', (glob, file, isMatch) => {
    const pattern = globToRegExp(glob)

    expect(pattern.test(file)).toBe(isMatch)
  })

  it('빠진 항목은 기본값을 쓴다', () => {
    const result = parseConfig('{ "tokens": ["primary"], "rules": { "DS004": "off" } }')

    expect(result).toEqual({
      isValid: true,
      config: { ...createDefaultConfig(), tokens: ['primary'], rules: { ...createDefaultConfig().rules, DS004: 'off' } },
    })
  })

  it.each([
    ['JSON이 아님', '{'],
    ['배열', '[]'],
    ['모르는 키', '{ "exlude": [] }'],
    ['version 다름', '{ "version": 2 }'],
    ['include가 문자열', '{ "include": "src/**" }'],
    ['모르는 규칙', '{ "rules": { "DS999": "error" } }'],
    ['모르는 등급', '{ "rules": { "DS001": "fatal" } }'],
  ])('%s이면 형식 오류다', (_label, text) => {
    const result = parseConfig(text)

    expect(result.isValid).toBe(false)
  })

  it.each([
    [['--cwd'], false],
    [['--cwd', '--json'], false],
    [['--zzz'], false],
    [['extra'], false],
    [['--cwd=a', '--config', 'b.json', '--json'], true],
  ])('인자 %j의 파싱 성공 여부는 %s다', (argv, isValid) => {
    const result = parseArgs(argv)

    expect(result.isValid).toBe(isValid)
  })
})

describe('CLI (CHK-01, CHK-05, CHK-06)', () => {
  it('--help를 넣으면 사용법을 출력하고 0으로 끝난다', () => {
    const result = runChecker(['--help'])

    expect(result.status).toBe(0)
    expect(result.stdout).toContain('--cwd <dir>')
  })

  it('error가 있으면 1로 끝난다', () => {
    const result = runChecker(['--cwd', FAIL_FIXTURES_PATH])

    expect(result.status).toBe(1)
  })

  it('warn만 있으면 0으로 끝난다', () => {
    const root = createProject({ 'src/a.tsx': `<div className='p-[13px]' />\n` })

    const { status, report } = runJson(['--cwd', root])

    expect(status).toBe(0)
    expect(report.summary).toEqual({ error: 0, warn: 1 })
  })

  it.each([
    ['모르는 옵션', ['--zzz']],
    ['값 없는 --cwd', ['--cwd']],
    ['없는 폴더', ['--cwd', join(FIXTURES_PATH, 'missing')]],
    ['없는 --config 파일', ['--cwd', PASS_FIXTURES_PATH, '--config', join(FIXTURES_PATH, 'missing.json')]],
  ])('%s이면 2로 끝난다', (_label, args) => {
    const result = runChecker(args)

    expect(result.status).toBe(2)
    expect(result.stdout).toBe('')
  })

  it('설정 파일 형식이 틀리면 2로 끝난다', () => {
    const root = createProject({ 'design-rules.json': '{ "rules": { "DS001": "fatal" } }', 'src/a.tsx': '' })

    const result = runChecker(['--cwd', root])

    expect(result.status).toBe(2)
    expect(result.stderr).toContain('설정 파일 형식 오류')
  })

  it('--json이면 CHK-05 모양의 JSON을 출력한다', () => {
    const { report } = runJson(['--cwd', FAIL_FIXTURES_PATH])

    expect(Object.keys(report)).toEqual(['version', 'filesChecked', 'summary', 'violations'])
    expect(report.version).toBe(1)
    expect(report.summary.error + report.summary.warn).toBe(report.violations.length)
    expect(Object.keys(report.violations[0] ?? {})).toEqual(['rule', 'severity', 'file', 'line', 'column', 'value', 'message'])
  })

  it('위반은 파일 경로 → 줄 → 열 순서다 (P-01)', () => {
    const { report } = runJson(['--cwd', FAIL_FIXTURES_PATH])

    const keys = report.violations.map(violation => [violation.file, violation.line, violation.column] as const)
    const sorted = [...keys].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1] || a[2] - b[2]))
    expect(keys).toEqual(sorted)
  })

  it('사람용 출력은 위치·등급·규칙·값·메시지 줄과 요약 줄이다', () => {
    const root = createProject({
      'design-rules.json': JSON.stringify({ tokens: ['primary'] }),
      'src/app/page.tsx': `<div className='bg-blue-500'>\n  <p className='p-[13px]' />\n</div>\n`,
      'src/b.tsx': '',
    })

    const result = runChecker(['--cwd', root])

    expect(result.stdout).toBe(
      [
        'src/app/page.tsx:1:17  error  DS001  bg-blue-500 — Tailwind 기본 팔레트 색 대신 토큰을 쓰세요 (예: bg-primary)',
        'src/app/page.tsx:2:17  warn   DS004  p-[13px] — 임의 값 대신 스케일 값을 쓰세요',
        '',
        '2 problems (1 error, 1 warning) in 1 file. 2 files checked.',
        '',
      ].join('\n')
    )
  })

  it('--cwd 없이 실행하면 현재 폴더를 검사한다', () => {
    const result = spawnSync(process.execPath, [SCRIPT_PATH, '--json'], { encoding: 'utf8', cwd: FAIL_FIXTURES_PATH })

    expect((JSON.parse(result.stdout) as IJsonReport).filesChecked).toBe(7)
  })

  it('--config로 다른 설정 파일을 쓴다', () => {
    const root = createProject({ 'rules-off.json': JSON.stringify({ ...FIXTURE_CONFIG, rules: { DS001: 'off', DS003: 'off' } }) })

    const { report } = runJson(['--cwd', FAIL_FIXTURES_PATH, '--config', join(root, 'rules-off.json')])

    expect(report.violations.some(violation => violation.rule === 'DS001' || violation.rule === 'DS003')).toBe(false)
    expect(report.violations.length).toBeGreaterThan(0)
  })

  it('설정 파일이 없으면 경고 한 줄을 내고 기본 설정(src/**, DS003 끔)으로 검사한다', () => {
    const root = createProject({
      'src/a.tsx': `<div className='bg-brand bg-blue-500' />\n`,
      'src/components/ui/button.tsx': `<div className='bg-blue-500' />\n`,
      'node_modules/pkg/index.tsx': `<div className='bg-blue-500' />\n`,
      'other/b.tsx': `<div className='bg-blue-500' />\n`,
    })

    const { report, stderr } = runJson(['--cwd', root])

    expect(stderr.trim().split('\n')).toHaveLength(1)
    expect(stderr).toContain('design-rules.json이 없어')
    expect(report.filesChecked).toBe(1)
    expect(report.violations.map(violation => [violation.file, violation.rule])).toEqual([['src/a.tsx', 'DS001']])
  })

  it('import할 때는 검사를 실행하지 않는다', () => {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(SCRIPT_PATH)})`], { encoding: 'utf8' })

    expect([result.status, result.stdout, result.stderr]).toEqual([0, '', ''])
  })
})

describe('스크립트 안전성 (SEC-11, CHK-07, P-04)', () => {
  const source = readFileSync(SCRIPT_PATH, 'utf8')

  it('첫 줄이 // @ts-check다 (CORE-10)', () => {
    expect(source.split('\n')[0]).toBe('// @ts-check')
  })

  it('import는 node: 내장 모듈(fs, path, process, url)만 쓰고 동적 import·require가 없다', () => {
    const imports = [...source.matchAll(/^import\s[^'"]*['"]([^'"]+)['"]/gm)].map(match => match[1])

    expect(imports).toEqual(['node:fs', 'node:path', 'node:process', 'node:url'])
    expect(source).not.toMatch(/\bimport\s*\(|\brequire\s*\(/)
  })

  it.each([
    ['child_process', /child_process/],
    ['eval', /\beval\s*\(/],
    ['new Function', /new\s+Function\b/],
    ['fetch', /\bfetch\s*\(/],
    ['http·net 모듈', /node:(https?|http2|net|tls|dgram|dns)\b/],
    ['WebSocket·XMLHttpRequest', /WebSocket|XMLHttpRequest/],
    [
      '쓰기 API',
      /writeFile|appendFile|createWriteStream|mkdir|rmSync|rmdir|unlink|rename|copyFile|chmod|chown|truncate|symlink|\bfs\.rm\b|\bfs\.open/,
    ],
  ])('%s가 없다', (_label, pattern) => {
    expect(source).not.toMatch(pattern)
  })

  it('fs는 읽기 API만 쓴다', () => {
    const fsCalls = new Set([...source.matchAll(/\bfs\.(\w+)/g)].map(match => match[1]))

    expect([...fsCalls].sort()).toEqual(['existsSync', 'readFileSync', 'readdirSync', 'realpathSync', 'statSync'])
  })

  it('Node 22 이상 전용 API(fs.globSync, import.meta.main 등)를 쓰지 않는다 (CHK-07)', () => {
    expect(source).not.toMatch(/globSync|import\.meta\.(main|dirname|filename)|Object\.groupBy|Promise\.withResolvers/)
  })
})

describe('core 결과물 연결 (checker.md, OUT-01, OUT-06)', () => {
  const FINANCE_KR_INPUT = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' }
  const FINANCE_GLOBAL_INPUT = { brandColor: '#facc15', name: 'acme-bank', domain: 'finance', priceConvention: 'global' }
  const GENERAL_INPUT = { brandColor: '#2563eb', name: 'acme-shop' }

  it.each([
    ['finance kr', FINANCE_KR_INPUT],
    ['finance global', FINANCE_GLOBAL_INPUT],
    ['general', GENERAL_INPUT],
  ])('%s 결과물의 scripts/check-design-rules.mjs가 checker 원본과 바이트 단위로 같다', async (_label, input) => {
    const { generate } = await loadCore()
    const original = readFileSync(SCRIPT_PATH)

    const script = generate(input).files.find(file => file.path === 'scripts/check-design-rules.mjs')

    expect(Buffer.from(script?.content ?? '', 'utf8').equals(original)).toBe(true)
  })

  it.each([
    ['finance kr', FINANCE_KR_INPUT],
    ['finance global', FINANCE_GLOBAL_INPUT],
  ])('%s 결과물(theme.css, StatusBadge, PriceText)을 생성된 design-rules.json으로 검사하면 위반이 0건이다', async (_label, input) => {
    const { generate } = await loadCore()
    const files = Object.fromEntries(generate(input).files.map(file => [file.path, file.content]))
    const root = createProject(files)

    const result = spawnSync(process.execPath, [join(root, 'scripts/check-design-rules.mjs'), '--json'], { encoding: 'utf8', cwd: root })

    const report = JSON.parse(result.stdout) as IJsonReport
    expect(result.status).toBe(0)
    expect(report.filesChecked).toBe(2)
    expect(report.summary).toEqual({ error: 0, warn: 0 })
  })
})

describe('규칙 목록 (CHK-03)', () => {
  it('DS001~DS007 7개다', () => {
    const expected: TRuleId[] = ['DS001', 'DS002', 'DS003', 'DS004', 'DS005', 'DS006', 'DS007']

    expect([...RULE_IDS]).toEqual(expected)
  })
})
