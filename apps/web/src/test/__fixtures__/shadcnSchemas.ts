// shadcn 공식 레지스트리 스키마 (API-06). 테스트가 네트워크 없이 레지스트리 응답을 검증함
// 출처(받은 날짜 2026-12-17, 받은 원본 바이트 그대로 저장. 괄호 안은 받은 파일의 sha256 앞 12자):
//   항목 스키마 ← https://ui.shadcn.com/schema/registry-item.json (cdf0fba75a26)
//   레지스트리 스키마 ← https://ui.shadcn.com/schema/registry.json (e716ebe595bb)
// 문서: https://ui.shadcn.com/docs/registry/registry-item-json , https://ui.shadcn.com/docs/registry/registry-json
// 공식 스키마가 바뀌면 다시 받아 덮어쓰고 날짜를 고침

import type { TJsonSchema } from '../jsonSchema'
import registryItemSchema from './shadcnRegistryItemSchema.json' with { type: 'json' }
import registrySchema from './shadcnRegistrySchema.json' with { type: 'json' }

/** 레지스트리 문서의 `items[].$ref`가 가리키는 주소 */
const REGISTRY_ITEM_SCHEMA_URL = 'https://ui.shadcn.com/schema/registry-item.json'

// JSON import는 리터럴 타입을 잃어(`type: string`) TJsonSchema로 바로 좁혀지지 않음. 내용은 공식 원본 그대로임
export const SHADCN_REGISTRY_ITEM_SCHEMA = registryItemSchema as TJsonSchema
// 위와 같은 이유
export const SHADCN_REGISTRY_SCHEMA = registrySchema as TJsonSchema

/** 외부 `$ref` 주소 → 저장한 스키마 */
export const SHADCN_SCHEMA_REFS: Readonly<Record<string, TJsonSchema>> = { [REGISTRY_ITEM_SCHEMA_URL]: SHADCN_REGISTRY_ITEM_SCHEMA }
