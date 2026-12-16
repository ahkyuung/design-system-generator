import type { IContrastPair } from './contrast-checks.interface'

/** CON-02 */
export const CONTRAST_LEVELS = ['error', 'warn'] as const
export type TContrastLevel = (typeof CONTRAST_LEVELS)[number]

/** CON-04 */
export const CHECK_STATUSES = ['pass', 'adjusted', 'warn', 'fail'] as const
export type TCheckStatus = (typeof CHECK_STATUSES)[number]

/** CON-02 */
const TEXT_CONTRAST_MIN = 4.5
/** CON-02 */
const NON_TEXT_CONTRAST_MIN = 3

/** CON-02 표 순서 그대로. 리포트 순서도 이 배열 순서 */
export const CONTRAST_PAIRS = [
  { foreground: 'foreground', background: 'background', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'card-foreground', background: 'card', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'popover-foreground', background: 'popover', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'primary-foreground', background: 'primary', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'secondary-foreground', background: 'secondary', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'muted-foreground', background: 'background', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'muted-foreground', background: 'muted', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'accent-foreground', background: 'accent', required: TEXT_CONTRAST_MIN, level: 'error' },
  // destructive는 글자색으로도 쓰여 배경 위 글자로 검사
  { foreground: 'destructive', background: 'background', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'destructive-foreground', background: 'destructive', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'ring', background: 'background', required: NON_TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'border', background: 'background', required: NON_TEXT_CONTRAST_MIN, level: 'warn' },
  { foreground: 'input', background: 'background', required: NON_TEXT_CONTRAST_MIN, level: 'warn' },
  { foreground: 'price-up', background: 'background', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'price-down', background: 'background', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'price-flat', background: 'background', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'price-up', background: 'card', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'price-down', background: 'card', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'price-flat', background: 'card', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'status-success-foreground', background: 'status-success', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'status-warning-foreground', background: 'status-warning', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'status-danger-foreground', background: 'status-danger', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'status-info-foreground', background: 'status-info', required: TEXT_CONTRAST_MIN, level: 'error' },
  { foreground: 'status-neutral-foreground', background: 'status-neutral', required: TEXT_CONTRAST_MIN, level: 'error' },
] as const satisfies readonly IContrastPair[]

/** CON-03 */
export const ADJUST_L_STEP = 0.01

/** CON-03 */
export const MAX_L_SHIFT = 0.4

/** CON-03 */
export const MAX_ADJUST_ROUNDS = 3

/** CON-03 */
export const LIGHT_COUNTERPART_MIN_L = 0.5

/** CON-05 */
export const RATIO_FORMAT_DIGITS = 2
