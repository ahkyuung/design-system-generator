import type { TPriceConvention } from '../input'

/** OUT-02 */
export const GENERATOR_NAME = 'design-system-generator'

/** INPUT-03 */
export const PRICE_CONVENTION_DESCRIPTIONS = {
  kr: '상승은 빨강, 하락은 파랑',
  global: '상승은 초록, 하락은 빨강',
} as const satisfies Record<TPriceConvention, string>

/** OUT-01 */
export const THEME_CSS_PATH = 'src/styles/theme.css'

/** OUT-01 */
export const CHECK_SCRIPT_PATH = 'scripts/check-design-rules.mjs'

export const CHECK_COMMAND = `node ${CHECK_SCRIPT_PATH}`

/** OUT-02 */
export const TAILWIND_CSS_IMPORT = '@import "tailwindcss";'

/** OUT-02. 설치 안내 예시용 Next.js App Router 기본 전역 CSS 위치 */
export const EXAMPLE_GLOBALS_CSS_PATH = 'src/app/globals.css'

/** OUT-02. `EXAMPLE_GLOBALS_CSS_PATH`에서 `THEME_CSS_PATH`까지의 상대 경로 */
export const EXAMPLE_THEME_CSS_IMPORT = '@import "../styles/theme.css";'
