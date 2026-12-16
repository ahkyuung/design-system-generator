import { describe, expect, it } from 'vitest'

import { generate } from '../generate'
import { createThemeVariables } from '../outputs/themeCss'
import { getRegistryItemSlugs, toRegistryItems, toRegistryUrls } from './registry'
import { REGISTRY_ITEM_FILE_PATHS, REGISTRY_ITEM_SCHEMA_URL, REGISTRY_ITEM_SLUGS, REGISTRY_SCHEMA_URL } from './registry.constant'

const FINANCE_KR_INPUT = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' } as const
const GENERAL_INPUT = { brandColor: '#2563eb', name: 'acme-shop' } as const
const BASE_URL = 'https://example.test/registry/0123456789abcdef'

describe('getRegistryItemSlugs (API-05)', () => {
  it.each([
    ['finance', FINANCE_KR_INPUT, ['theme', 'rules', 'status-badge', 'price-text']],
    ['general', GENERAL_INPUT, ['theme', 'rules']],
  ])('%s면 도메인에 맞는 항목만 돌려준다', (_label, input, expected) => {
    const result = generate(input)

    const slugs = getRegistryItemSlugs(result.input)

    expect(slugs).toEqual(expected)
  })
})

describe('toRegistryUrls (API-01, API-05)', () => {
  it('인덱스와 항목 URL을 baseUrl 아래에 만든다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const urls = toRegistryUrls(result.input, `${BASE_URL}/`)

    expect(urls).toEqual({
      index: `${BASE_URL}/registry.json`,
      items: {
        theme: `${BASE_URL}/theme.json`,
        rules: `${BASE_URL}/rules.json`,
        'status-badge': `${BASE_URL}/status-badge.json`,
        'price-text': `${BASE_URL}/price-text.json`,
      },
    })
  })
})

describe('toRegistryItems (API-05, API-06)', () => {
  it('항목 이름은 입력 이름을 접두사로 쓴다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const { items } = toRegistryItems(result, BASE_URL)

    expect(items.map(entry => entry.item.name)).toEqual(['acme-bank-theme', 'acme-bank-rules', 'acme-bank-status-badge', 'acme-bank-price-text'])
  })

  it('모든 결과물 파일이 정확히 한 항목에 같은 내용으로 들어간다 (P-01)', () => {
    const result = generate(FINANCE_KR_INPUT)

    const { items } = toRegistryItems(result, BASE_URL)

    const registryFiles = items.flatMap(entry => entry.item.files.map(file => ({ path: file.path, content: file.content })))
    expect([...registryFiles].sort((a, b) => (a.path < b.path ? -1 : 1))).toEqual(result.files)
  })

  it('항목 파일 경로 표가 REGISTRY_ITEM_SLUGS를 모두 덮는다', () => {
    expect(Object.keys(REGISTRY_ITEM_FILE_PATHS)).toEqual([...REGISTRY_ITEM_SLUGS])
  })

  it('테마 항목은 registry:theme이고 cssVars가 theme.css의 변수와 같다', () => {
    const result = generate(FINANCE_KR_INPUT)
    const variables = createThemeVariables(result)

    const theme = toRegistryItems(result, BASE_URL).items.find(entry => entry.slug === 'theme')?.item

    expect(theme?.type).toBe('registry:theme')
    expect(theme?.cssVars?.light).toEqual(Object.fromEntries(variables.light))
    expect(theme?.cssVars?.dark).toEqual(Object.fromEntries(variables.dark))
    expect(theme?.cssVars?.theme).toEqual(Object.fromEntries(variables.theme))
    expect(theme?.cssVars?.light.radius).toBe('0.5rem')
    expect(theme?.cssVars?.theme['color-primary']).toBe('var(--primary)')
  })

  it('registry:file 파일은 대상 프로젝트 루트 기준 target(~/)을 가진다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const { items } = toRegistryItems(result, BASE_URL)

    for (const file of items.flatMap(entry => entry.item.files)) {
      expect(file.target).toBe(`~/${file.path}`)
    }
  })

  it('컴포넌트 항목은 utils와 같은 디자인 시스템의 테마 항목 URL에 의존한다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const { items } = toRegistryItems(result, BASE_URL)

    const components = items.filter(entry => entry.item.type === 'registry:component')
    expect(components.map(entry => entry.slug)).toEqual(['status-badge', 'price-text'])
    for (const { item } of components) {
      expect(item.registryDependencies).toEqual(['utils', `${BASE_URL}/theme.json`])
    }
  })

  it('StatusBadge 항목만 npm 의존성 class-variance-authority를 적는다. 문자열 리터럴로 고정해 상수가 바뀌면 깨진다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const { items } = toRegistryItems(result, BASE_URL)

    const dependenciesBySlug = Object.fromEntries(items.map(entry => [entry.slug, entry.item.dependencies]))
    expect(dependenciesBySlug).toEqual({
      theme: undefined,
      rules: undefined,
      'status-badge': ['class-variance-authority'],
      'price-text': undefined,
    })
  })

  it('컴포넌트 항목의 파일 type은 registry:component, 테마·규칙 항목의 파일 type은 registry:file이다', () => {
    const result = generate(FINANCE_KR_INPUT)

    const { items } = toRegistryItems(result, BASE_URL)

    const fileTypesBySlug = Object.fromEntries(items.map(entry => [entry.slug, [...new Set(entry.item.files.map(file => file.type))]]))
    expect(fileTypesBySlug).toEqual({
      theme: ['registry:file'],
      rules: ['registry:file'],
      'status-badge': ['registry:component'],
      'price-text': ['registry:component'],
    })
  })

  it('인덱스는 항목 목록을 담되 $schema와 파일 내용을 뺀다', () => {
    const result = generate(GENERAL_INPUT)

    const { index, items } = toRegistryItems(result, BASE_URL)

    expect(index.$schema).toBe(REGISTRY_SCHEMA_URL)
    expect(index.name).toBe('acme-shop')
    expect(index.homepage).toBe(BASE_URL)
    expect(index.items.map(item => item.name)).toEqual(items.map(entry => entry.item.name))
    expect(index.items.every(item => item.$schema === undefined)).toBe(true)
    expect(index.items.flatMap(item => item.files).every(file => file.content === undefined)).toBe(true)
    expect(items.every(entry => entry.item.$schema === REGISTRY_ITEM_SCHEMA_URL)).toBe(true)
  })

  it('같은 결과를 두 번 바꾸면 JSON이 같다 (P-01)', () => {
    const result = generate(FINANCE_KR_INPUT)

    const first = JSON.stringify(toRegistryItems(result, BASE_URL))

    expect(JSON.stringify(toRegistryItems(generate(FINANCE_KR_INPUT), BASE_URL))).toBe(first)
  })
})
