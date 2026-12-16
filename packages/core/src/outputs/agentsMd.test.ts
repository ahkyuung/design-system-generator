import { describe, expect, it } from 'vitest'

import { generate } from '../generate'
import { CORE_TOKEN_NAMES, FINANCE_TOKEN_NAMES } from '../tokens.constant'
import { agentsMd } from './agentsMd'

const FINANCE_KR_INPUT = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' } as const
const FINANCE_GLOBAL_INPUT = { ...FINANCE_KR_INPUT, priceConvention: 'global' } as const
const GENERAL_INPUT = { brandColor: '#2563eb', name: 'acme-shop' } as const

const getTableTokenNames = (markdown: string): string[] =>
  [...markdown.matchAll(/^\| `([a-z-]+)` \| [^|]+ \| `[^`]+` \|$/gm)].map(match => match[1] ?? '')

describe('agentsMd (OUT-03)', () => {
  it('finance면 생성된 토큰 전체를 토큰 표 순서대로 표에 넣는다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const markdown = agentsMd(result)

    expect(getTableTokenNames(markdown)).toEqual([...CORE_TOKEN_NAMES, ...FINANCE_TOKEN_NAMES])
  })

  it('general이면 기본 의미 토큰만 표에 넣는다', () => {
    const result = generate(GENERAL_INPUT)

    const markdown = agentsMd(result)

    expect(getTableTokenNames(markdown)).toEqual([...CORE_TOKEN_NAMES])
  })

  it('토큰 표의 예시 클래스는 그 토큰의 유틸리티다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const markdown = agentsMd(result)

    expect(markdown).toContain('| `primary` |')
    expect(markdown).toMatch(/^\| `primary` \| [^|]+ \| `bg-primary` \|$/m)
    expect(markdown).toMatch(/^\| `muted-foreground` \| [^|]+ \| `text-muted-foreground` \|$/m)
    expect(markdown).toMatch(/^\| `ring` \| [^|]+ \| `ring-ring` \|$/m)
  })

  it('기본 팔레트 색, 임의 색, 인라인 style 색, 색만으로 의미 전달, dark: 덮어쓰기를 금지한다', () => {
    const result = generate(GENERAL_INPUT)

    const markdown = agentsMd(result)

    expect(markdown).toContain('`bg-blue-500`')
    expect(markdown).toContain('`bg-[#fff]`')
    expect(markdown).toContain("`style={{ color: '#333' }}`")
    expect(markdown).toContain('색만으로')
    expect(markdown).toContain('`dark:`')
  })

  it('테마 파일 위치와 전역 CSS가 불러온다는 것, 토큰 정의를 직접 고치지 않는다는 것을 적는다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const markdown = agentsMd(result)

    expect(markdown).toContain('## 테마 파일')
    expect(markdown).toContain('토큰 정의는 `src/styles/theme.css`에 있고 전역 CSS가 이 파일을 불러온다.')
    expect(markdown).toContain('`:root`, `.dark`, `@theme inline` 블록을 고치거나 색 변수를 더하지 않는다')
  })

  it('작업 후 검사 스크립트를 실행해 error 0을 확인하라고 적는다', () => {
    const result = generate(GENERAL_INPUT)

    const markdown = agentsMd(result)

    expect(markdown).toContain('node scripts/check-design-rules.mjs')
    expect(markdown).toContain('error 0')
  })

  it.each([
    [FINANCE_KR_INPUT, '`kr`: 상승은 빨강, 하락은 파랑'],
    [FINANCE_GLOBAL_INPUT, '`global`: 상승은 초록, 하락은 빨강'],
  ])('finance면 PriceText·StatusBadge 사용과 가격 관례를 적는다', (input, conventionLine) => {
    const result = generate(input)

    const markdown = agentsMd(result)

    expect(markdown).toContain('<PriceText>')
    expect(markdown).toContain('<StatusBadge>')
    expect(markdown).toContain(conventionLine)
    expect(markdown).toContain('`status-*`가 아니라 `price-*`')
  })

  it('general이면 금융 컴포넌트 안내가 없다', () => {
    const result = generate(GENERAL_INPUT)

    const markdown = agentsMd(result)

    expect(markdown).not.toContain('PriceText')
    expect(markdown).not.toContain('StatusBadge')
  })
})
