import { GENERATOR_MAJOR } from './generator.constant'
import type { INormalizedInput } from './input'
import { normalizeInput } from './input'

/** API-02 */
export const DESIGN_SYSTEM_ID_LENGTH = 16

/** API-02 */
const DESIGN_SYSTEM_ID_PATTERN = /^[0-9a-f]{16}$/

const HASH_HEX_PATTERN = /^[0-9a-f]+$/

export type THashFunction = (text: string) => Promise<string>

type TJsonValue = string | number | boolean | null | readonly TJsonValue[] | { readonly [key: string]: TJsonValue | undefined }

// Array.isArray는 readonly 배열 유니온을 좁히지 못해 타입 가드로 감쌈
const isJsonArray = (value: TJsonValue): value is readonly TJsonValue[] => Array.isArray(value)

/** 로케일에 따라 순서가 바뀌지 않게 코드 포인트로 비교 */
const byCodePoint = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export const toSortedJson = (value: TJsonValue): string => {
  if (isJsonArray(value)) return `[${value.map(toSortedJson).join(',')}]`
  if (value !== null && typeof value === 'object') {
    const entries = Object.keys(value)
      .sort(byCodePoint)
      .flatMap(key => {
        const item = value[key]
        return item === undefined ? [] : [`${JSON.stringify(key)}:${toSortedJson(item)}`]
      })
    return `{${entries.join(',')}}`
  }
  return JSON.stringify(value)
}

export const isDesignSystemId = (id: string): boolean => DESIGN_SYSTEM_ID_PATTERN.test(id)

export const createDesignSystemId = async (input: Readonly<INormalizedInput>, hash: THashFunction): Promise<string> => {
  const normalizedInput = normalizeInput(input)
  const digest = await hash(`${toSortedJson({ ...normalizedInput })}|${GENERATOR_MAJOR}`)
  if (digest.length < DESIGN_SYSTEM_ID_LENGTH || !HASH_HEX_PATTERN.test(digest)) {
    throw new Error('해시 함수는 16진수 소문자 다이제스트를 돌려줘야 합니다')
  }
  return digest.slice(0, DESIGN_SYSTEM_ID_LENGTH)
}
