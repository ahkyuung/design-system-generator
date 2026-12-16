import { describe, expect, it } from 'vitest'

import type { TJsonSchema } from './jsonSchema'
import { validateJsonSchema } from './jsonSchema'

const FILE_SCHEMA: TJsonSchema = {
  type: 'object',
  properties: {
    path: { type: 'string' },
    type: { type: 'string', enum: ['registry:file', 'registry:component'] },
    target: { type: 'string' },
  },
  if: { properties: { type: { enum: ['registry:file'] } } },
  then: { required: ['path', 'type', 'target'] },
  else: { required: ['path', 'type'] },
}

describe('validateJsonSchema (테스트 도구)', () => {
  it('스키마에 맞으면 오류가 없다', () => {
    const errors = validateJsonSchema(FILE_SCHEMA, { path: 'a.ts', type: 'registry:component' })

    expect(errors).toEqual([])
  })

  it.each([
    ['필수 키가 없으면', { type: 'registry:component' }, '필수 키 path'],
    ['enum 밖의 값이면', { path: 'a', type: 'registry:nope' }, '중 하나여야 합니다'],
    ['타입이 다르면', { path: 1, type: 'registry:component' }, 'string 타입이어야 합니다'],
    ['if가 참일 때 then의 required가 없으면', { path: 'a', type: 'registry:file' }, '필수 키 target'],
  ])('%s 오류를 낸다', (_label, value, message) => {
    const errors = validateJsonSchema(FILE_SCHEMA, value)

    expect(errors.join('\n')).toContain(message)
  })

  it('false 스키마인 속성이 있으면 오류를 낸다', () => {
    const schema: TJsonSchema = { type: 'object', properties: { font: false } }

    const errors = validateJsonSchema(schema, { font: {} })

    expect(errors).toEqual(['$.font: 허용되지 않는 값'])
  })

  it('외부 $ref는 넘겨준 스키마로 바꿔 검증한다', () => {
    const schema: TJsonSchema = { type: 'array', items: { $ref: 'https://example.test/file.json' } }

    const errors = validateJsonSchema(schema, [{ type: 'registry:component' }], { 'https://example.test/file.json': FILE_SCHEMA })

    expect(errors).toEqual(['$[0]: 필수 키 path가 없습니다'])
  })

  it('anyOf에 하나도 맞지 않으면 오류를 낸다', () => {
    const schema: TJsonSchema = { anyOf: [{ required: ['items'] }, { required: ['include'] }] }

    const errors = validateJsonSchema(schema, {})

    expect(errors).toEqual(['$: anyOf 중 어느 것에도 맞지 않습니다'])
  })

  it('모르는 키워드가 있으면 조용히 넘기지 않고 던진다', () => {
    const schema = { type: 'string', minLength: 1 } as TJsonSchema

    expect(() => validateJsonSchema(schema, 'a')).toThrow('지원하지 않는 키워드: minLength')
  })
})
