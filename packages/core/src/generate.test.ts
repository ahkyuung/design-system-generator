import { describe, expect, it } from 'vitest'

import packageJson from '../package.json'
import { generate } from './generate'
import { CORE_TOKEN_NAMES, FINANCE_TOKEN_NAMES } from './tokens.constant'

const FINANCE_KR_INPUT = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' } as const
const FINANCE_GLOBAL_INPUT = { brandColor: '#facc15', name: 'acme-bank', domain: 'finance', priceConvention: 'global' } as const
const GENERAL_INPUT = { brandColor: '#2563eb', name: 'acme-shop' } as const

// OUT-01 파일 목록 표를 path 코드 포인트 오름차순으로 옮겨 적음. 생성 코드의 상수와 따로 적어야 어긋남이 잡힘
const SPEC_FINANCE_PATHS = [
  'AGENTS.md',
  'DESIGN.md',
  'design-rules.json',
  'scripts/check-design-rules.mjs',
  'src/components/domain/price-text.tsx',
  'src/components/domain/status-badge.tsx',
  'src/styles/theme.css',
]
const SPEC_GENERAL_PATHS = ['AGENTS.md', 'DESIGN.md', 'design-rules.json', 'scripts/check-design-rules.mjs', 'src/styles/theme.css']

/** 결과물 검사 스크립트는 checker 원본 그대로임. checker는 도메인과 관계없는 도구라 금융 낱말(DS006 규칙)이 들어 있음 */
const CHECKER_SCRIPT_PATH = 'scripts/check-design-rules.mjs'

describe('generate 결정성 (OUT-01, P-01)', () => {
  it('같은 입력으로 두 번 생성하면 files가 경로 순서까지 완전히 같다', () => {
    const first = generate(FINANCE_KR_INPUT)

    const second = generate(FINANCE_KR_INPUT)

    expect(second.files).toEqual(first.files)
  })

  it('키 순서만 다른 입력이면 files가 완전히 같다', () => {
    const reordered = { radius: 'md', priceConvention: 'kr', domain: 'finance', name: 'acme-bank', brandColor: '#2563eb' }

    const result = generate(reordered)

    expect(result.files).toEqual(generate(FINANCE_KR_INPUT).files)
  })

  it('결과물 어디에도 날짜·시각·절대 경로가 없다', () => {
    const contents = [...generate(FINANCE_KR_INPUT).files, ...generate(GENERAL_INPUT).files].map(file => file.content)

    const joined = contents.join('\n')

    expect(joined).not.toMatch(/\d{4}-\d{2}-\d{2}/)
    expect(joined).not.toMatch(/\d{1,2}:\d{2}:\d{2}/)
    expect(joined).not.toMatch(/(^|[\s"'`(=])\/(Users|home|private|tmp|var|opt|root)\//m)
    expect(joined).not.toMatch(/[A-Za-z]:\\/)
    expect(joined).not.toMatch(/file:\/\//)
  })

  it('입력 객체를 얼려서 넘겨도 생성된다 (CORE-01)', () => {
    const frozen = Object.freeze({ ...FINANCE_KR_INPUT })

    const result = generate(frozen)

    expect(result.files.length).toBe(SPEC_FINANCE_PATHS.length)
  })
})

describe('generate 결과 모양 (OUT-01)', () => {
  it('finance면 files 경로가 OUT-01 목록 전체와 정확히 같고 path 오름차순이다', () => {
    const result = generate(FINANCE_KR_INPUT)

    expect(result.files.map(file => file.path)).toEqual(SPEC_FINANCE_PATHS)
  })

  it('general이면 컴포넌트 두 파일을 뺀 OUT-01 목록과 정확히 같다', () => {
    const result = generate(GENERAL_INPUT)

    expect(result.files.map(file => file.path)).toEqual(SPEC_GENERAL_PATHS)
  })

  it.each([
    ['finance kr', FINANCE_KR_INPUT],
    ['finance global', FINANCE_GLOBAL_INPUT],
    ['general', GENERAL_INPUT],
  ])('%s 결과물은 모두 LF 줄바꿈이고 파일 끝 줄바꿈이 하나다', (_label, input) => {
    const result = generate(input)

    for (const file of result.files) {
      expect(file.content, file.path).not.toContain('\r')
      expect(file.content.endsWith('\n'), file.path).toBe(true)
      expect(file.content.endsWith('\n\n'), file.path).toBe(false)
    }
  })

  it('generatorVersion은 packages/core package.json의 version이다', () => {
    const result = generate(GENERAL_INPUT)

    expect(result.generatorVersion).toBe(packageJson.version)
  })

  it('정규화된 입력과 보정 후 토큰, 리포트를 함께 돌려준다', () => {
    const result = generate({ ...FINANCE_KR_INPUT, brandColor: '#2563EB' })

    expect(result.input).toEqual({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr', radius: 'md' })
    expect(Object.keys(result.palettes)).toEqual(['brand', 'neutral', 'red', 'amber', 'green', 'blue'])
    expect(result.report.checks.length).toBe(48)
  })

  it('입력이 틀리면 zod 오류를 그대로 던진다', () => {
    const invalid = { ...FINANCE_KR_INPUT, brandColor: '#12345' }

    const run = () => generate(invalid)

    expect(run).toThrow('brandColor는 #RRGGBB 또는 #RGB 형식이어야 합니다')
  })
})

describe('generate general 도메인 (OUT-01, OUT-06, SEM-02)', () => {
  it('general이면 금융 컴포넌트와 금융 토큰이 files 내용 어디에도 없다', () => {
    const result = generate(GENERAL_INPUT)

    const contents = result.files.filter(file => file.path !== CHECKER_SCRIPT_PATH).map(file => file.content)
    for (const content of contents) {
      for (const name of FINANCE_TOKEN_NAMES) {
        expect(content).not.toContain(name)
      }
      expect(content).not.toContain('StatusBadge')
      expect(content).not.toContain('PriceText')
      expect(content).not.toContain('components/domain')
    }
  })

  it('general이어도 기본 의미 토큰은 모두 theme.css에 있다', () => {
    const result = generate(GENERAL_INPUT)

    const themeCss = result.files.find(file => file.path === 'src/styles/theme.css')?.content ?? ''
    for (const name of CORE_TOKEN_NAMES) {
      expect(themeCss).toContain(`--color-${name}: var(--${name});`)
    }
  })
})

describe('generate 대표 입력 스냅샷 (OUT-01, DONE-02)', () => {
  it.each([
    ['finance-kr', FINANCE_KR_INPUT],
    ['finance-global', FINANCE_GLOBAL_INPUT],
  ])('%s 결과물 파일이 스냅샷과 같고 리포트가 passed: true다', async (snapshotName, input) => {
    const result = generate(input)

    expect(result.report.passed).toBe(true)
    for (const file of result.files) {
      await expect(file.content).toMatchFileSnapshot(`__snapshots__/${snapshotName}/${file.path}`)
    }
  })
})
