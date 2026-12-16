import { describe, expect, it } from 'vitest'

import { formatOklch, oklchToHex } from '../color/oklch'
import { generate } from '../generate'
import { PALETTE_STEPS } from '../palette.constant'
import { CORE_TOKEN_NAMES } from '../tokens.constant'
import { designMd } from './designMd'

const FINANCE_KR_INPUT = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' } as const
const FINANCE_GLOBAL_INPUT = { brandColor: '#facc15', name: 'acme-bank', domain: 'finance', priceConvention: 'global' } as const
const GENERAL_INPUT = { brandColor: '#2563eb', name: 'acme-shop', radius: 'sm' } as const

describe('designMd (OUT-04)', () => {
  it('입력값 요약에 색, 도메인, 가격 관례, 둥글기를 적는다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const markdown = designMd(result)

    expect(markdown).toContain('| 브랜드 색 | `#2563eb` |')
    expect(markdown).toContain('| 도메인 | `finance` |')
    expect(markdown).toContain('| 가격 표기 관례 | `kr` (상승은 빨강, 하락은 파랑) |')
    expect(markdown).toContain('| 둥글기 | `md` (`--radius: 0.5rem`) |')
  })

  it('general이면 가격 관례 행이 없다', () => {
    const result = generate(GENERAL_INPUT)

    const markdown = designMd(result)

    expect(markdown).not.toContain('가격 표기 관례')
    expect(markdown).toContain('| 둥글기 | `sm` (`--radius: 0.25rem`) |')
  })

  it('팔레트 표에 결과의 팔레트마다 11단계의 OKLCH 값과 hex를 적는다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const markdown = designMd(result)

    for (const [name, palette] of Object.entries(result.palettes)) {
      expect(markdown).toContain(`### ${name}`)
      for (const step of PALETTE_STEPS) {
        const color = palette[step]
        expect(markdown).toContain(`| ${step} | \`${formatOklch(color)}\` | \`${oklchToHex(color)}\` |`)
      }
    }
  })

  it('토큰 표에 light·dark 값과 가리키는 팔레트 단계를 적는다', () => {
    const result = generate(GENERAL_INPUT)

    const markdown = designMd(result)

    const { light, dark } = result.tokens
    expect(markdown).toContain(
      `| \`background\` | \`${formatOklch(light.background)}\` | white | \`${formatOklch(dark.background)}\` | neutral-950 |`
    )
    expect(markdown).toContain(`| \`primary\` | \`${formatOklch(light.primary)}\` | 입력 색 | \`${formatOklch(dark.primary)}\` | 입력 색 |`)
    expect(markdown).toContain(`| \`primary-foreground\` | \`${formatOklch(light['primary-foreground'])}\` | white |`)
    for (const name of CORE_TOKEN_NAMES) {
      expect(markdown).toContain(`| \`${name}\` | \``)
    }
  })

  it('대비 리포트 요약에 전체 검사 수와 결과별 개수를 적는다', () => {
    const result = generate(FINANCE_GLOBAL_INPUT)

    const markdown = designMd(result)

    const count = (status: string) => result.report.checks.filter(check => check.status === status).length
    expect(markdown).toContain(`- 전체 검사: ${result.report.checks.length}개 (검사 쌍 24개 × light·dark)`)
    expect(markdown).toContain(
      `- 통과(pass) ${count('pass')}, 보정(adjusted) ${count('adjusted')}, 경고(warn) ${count('warn')}, 실패(fail) ${count('fail')}`
    )
    expect(markdown).toContain('- 결과: 통과 (실패 0개)')
  })

  it('보정·경고·실패 항목을 from → to와 함께 모두 나열한다', () => {
    const result = generate(FINANCE_GLOBAL_INPUT)

    const markdown = designMd(result)

    const notPassed = result.report.checks.filter(check => check.status !== 'pass')
    expect(notPassed.length).toBeGreaterThan(0)
    for (const check of notPassed) {
      const change = check.from && check.to ? `\`${check.from}\` → \`${check.to}\`` : '-'
      expect(markdown).toContain(`| \`${check.foreground}\` / \`${check.background}\` | ${check.mode} | ${check.ratio} | ${check.required} |`)
      expect(markdown).toContain(change)
    }
  })

  it('재생성 방법에 정규화된 입력과 생성기 버전을 적는다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const markdown = designMd(result)

    expect(markdown).toContain(JSON.stringify(result.input, null, 2))
    expect(markdown).toContain(`design-system-generator ${result.generatorVersion}`)
  })

  it('생성한 곳에 따라 달라지는 주소를 넣지 않는다 (P-01)', () => {
    const result = generate(FINANCE_KR_INPUT)

    const markdown = designMd(result)

    expect(markdown).not.toMatch(/https?:\/\//)
  })
})
