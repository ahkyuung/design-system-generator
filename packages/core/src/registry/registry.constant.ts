// 출처: https://ui.shadcn.com/docs/registry/registry-item-json , https://ui.shadcn.com/docs/registry/registry-json
// 스키마: https://ui.shadcn.com/schema/registry-item.json , https://ui.shadcn.com/schema/registry.json (2026-12-17 확인)

import { CHECK_SCRIPT_PATH, THEME_CSS_PATH } from '../outputs/outputs.constant'

export const REGISTRY_ITEM_SCHEMA_URL = 'https://ui.shadcn.com/schema/registry-item.json'

export const REGISTRY_SCHEMA_URL = 'https://ui.shadcn.com/schema/registry.json'

/** API-05 */
export const SHADCN_ADD_COMMAND = 'npx shadcn@latest add'

/** API-05 */
export const REGISTRY_INDEX_FILE_NAME = 'registry.json'

/** API-05. 순서가 인덱스·URL 목록 순서 */
export const REGISTRY_ITEM_SLUGS = ['theme', 'rules', 'status-badge', 'price-text'] as const
export type TRegistryItemSlug = (typeof REGISTRY_ITEM_SLUGS)[number]

/** API-05 */
export const FINANCE_REGISTRY_ITEM_SLUGS = ['status-badge', 'price-text'] as const satisfies readonly TRegistryItemSlug[]

export type TRegistryItemType = 'registry:theme' | 'registry:item' | 'registry:component'

/** `registry:file`은 `target` 필수 */
export type TRegistryFileType = 'registry:file' | 'registry:component'

/** registry-item-json 문서의 `~/` */
export const PROJECT_ROOT_TARGET_PREFIX = '~/'

/** 도메인 컴포넌트가 쓰는 `cn`을 설치하는 shadcn `utils` 항목 */
export const UTILS_REGISTRY_DEPENDENCY = 'utils'

/** shadcn 기본 구성에 이미 있음 (P-04) */
export const STATUS_BADGE_DEPENDENCIES = ['class-variance-authority'] as const

export const REGISTRY_ITEM_FILE_PATHS = {
  theme: [THEME_CSS_PATH],
  rules: ['AGENTS.md', 'DESIGN.md', 'design-rules.json', CHECK_SCRIPT_PATH],
  'status-badge': ['src/components/domain/status-badge.tsx'],
  'price-text': ['src/components/domain/price-text.tsx'],
} as const satisfies Record<TRegistryItemSlug, readonly string[]>

export const REGISTRY_ITEM_TEXTS = {
  theme: { title: '테마', description: '라이트·다크 의미 토큰과 Tailwind v4 테마 CSS' },
  rules: { title: '디자인 규칙', description: '에이전트용 규칙(AGENTS.md), 설명서(DESIGN.md), 검사 설정과 검사 스크립트' },
  'status-badge': { title: 'StatusBadge', description: '상태 배지 컴포넌트 (status 토큰 사용)' },
  'price-text': { title: 'PriceText', description: '가격 증감 표시 컴포넌트 (price 토큰과 부호, 스크린리더 문구)' },
} as const satisfies Record<TRegistryItemSlug, { title: string; description: string }>
