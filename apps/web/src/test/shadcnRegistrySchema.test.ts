import type { TDesignSystemInput } from '@dsg/core'
import { generate, toRegistryItems } from '@dsg/core'

import { describe, expect, it } from 'vitest'

import { SHADCN_REGISTRY_ITEM_SCHEMA, SHADCN_REGISTRY_SCHEMA, SHADCN_SCHEMA_REFS } from './__fixtures__/shadcnSchemas'
import { validateJsonSchema } from './jsonSchema'

const FINANCE_KR_INPUT: TDesignSystemInput = { brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' }
const INPUTS: [string, TDesignSystemInput][] = [
  ['finance kr', FINANCE_KR_INPUT],
  ['finance global', { brandColor: '#facc15', name: 'acme-trade', domain: 'finance', priceConvention: 'global' }],
  ['general', { brandColor: '#16a34a', name: 'acme-shop' }],
]
const BASE_URL = 'http://localhost:3100/registry/0123456789abcdef'

// 응답을 실제로 직렬화한 모양으로 검증함(undefined 키가 빠진 JSON)
const toJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

describe('toRegistryItems 결과가 보관한 shadcn 스키마를 통과한다 (API-06)', () => {
  it.each(INPUTS)('%s: 항목마다 registry-item 스키마 오류가 없다', (_label, input) => {
    const { items } = toRegistryItems(generate(input), BASE_URL)

    const errors = items.flatMap(entry => validateJsonSchema(SHADCN_REGISTRY_ITEM_SCHEMA, toJson(entry.item), SHADCN_SCHEMA_REFS))

    expect(errors).toEqual([])
  })

  it.each(INPUTS)('%s: 인덱스가 registry 스키마 오류가 없다', (_label, input) => {
    const { index } = toRegistryItems(generate(input), BASE_URL)

    const errors = validateJsonSchema(SHADCN_REGISTRY_SCHEMA, toJson(index), SHADCN_SCHEMA_REFS)

    expect(errors).toEqual([])
  })

  it('스키마가 실제로 검사한다: registry:file 파일에 target이 없으면 오류다', () => {
    const { items } = toRegistryItems(generate(FINANCE_KR_INPUT), BASE_URL)
    const rules = items.find(entry => entry.slug === 'rules')?.item
    const brokenRules = { ...rules, files: rules?.files.map(({ target: _target, ...file }) => file) }

    const errors = validateJsonSchema(SHADCN_REGISTRY_ITEM_SCHEMA, toJson(brokenRules), SHADCN_SCHEMA_REFS)

    expect(errors).toContain('$.files[0]: 필수 키 target가 없습니다')
  })
})
