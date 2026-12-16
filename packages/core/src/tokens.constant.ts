// 배열 순서가 결과물·리포트의 토큰 순서

import type { IOklch } from './color/color.interface'
import type { TPriceConvention } from './input'
import type { IModeColorSources } from './tokens.interface'

export const MODES = ['light', 'dark'] as const
export type TMode = (typeof MODES)[number]

/** SEM-01 */
export const CORE_TOKEN_NAMES = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'destructive-foreground',
  'border',
  'input',
  'ring',
] as const
export type TCoreTokenName = (typeof CORE_TOKEN_NAMES)[number]

/** SEM-02 */
export const STATUSES = ['success', 'warning', 'danger', 'info', 'neutral'] as const
export type TStatus = (typeof STATUSES)[number]

/** SEM-02 */
export const PRICE_TOKEN_NAMES = ['price-up', 'price-down', 'price-flat'] as const
export type TPriceTokenName = (typeof PRICE_TOKEN_NAMES)[number]

/** SEM-02 */
export const STATUS_TOKEN_NAMES = [
  'status-success',
  'status-success-foreground',
  'status-warning',
  'status-warning-foreground',
  'status-danger',
  'status-danger-foreground',
  'status-info',
  'status-info-foreground',
  'status-neutral',
  'status-neutral-foreground',
] as const satisfies readonly (`status-${TStatus}` | `status-${TStatus}-foreground`)[]
export type TStatusTokenName = (typeof STATUS_TOKEN_NAMES)[number]

/** SEM-02 */
export const FINANCE_TOKEN_NAMES = [...PRICE_TOKEN_NAMES, ...STATUS_TOKEN_NAMES] as const
export type TFinanceTokenName = (typeof FINANCE_TOKEN_NAMES)[number]

export type TTokenName = TCoreTokenName | TFinanceTokenName

/** 토큰 스펙의 `white` = `oklch(1 0 0)` */
export const WHITE: Readonly<IOklch> = { l: 1, c: 0, h: 0 }

/** SEM-01. 스펙 표기 `B-600`은 `['brand', 600]`, `N-950`은 `['neutral', 950]` */
export const CORE_TOKEN_SOURCES = {
  background: { light: 'white', dark: ['neutral', 950] },
  foreground: { light: ['neutral', 950], dark: ['neutral', 50] },
  card: { light: 'white', dark: ['neutral', 900] },
  'card-foreground': { light: ['neutral', 950], dark: ['neutral', 50] },
  popover: { light: 'white', dark: ['neutral', 900] },
  'popover-foreground': { light: ['neutral', 950], dark: ['neutral', 50] },
  primary: { light: 'brandColor', dark: 'brandColor' },
  'primary-foreground': { light: 'whiteOrNeutral950', dark: 'whiteOrNeutral950' },
  secondary: { light: ['neutral', 100], dark: ['neutral', 800] },
  'secondary-foreground': { light: ['neutral', 900], dark: ['neutral', 50] },
  muted: { light: ['neutral', 100], dark: ['neutral', 800] },
  'muted-foreground': { light: ['neutral', 600], dark: ['neutral', 400] },
  accent: { light: ['brand', 50], dark: ['brand', 900] },
  'accent-foreground': { light: ['brand', 900], dark: ['brand', 50] },
  destructive: { light: ['red', 600], dark: ['red', 500] },
  'destructive-foreground': { light: 'white', dark: ['neutral', 950] },
  border: { light: ['neutral', 200], dark: ['neutral', 800] },
  input: { light: ['neutral', 200], dark: ['neutral', 800] },
  ring: { light: ['brand', 500], dark: ['brand', 400] },
} as const satisfies Record<TCoreTokenName, IModeColorSources>

/** SEM-02 */
export const PRICE_TOKEN_SOURCES = {
  kr: {
    'price-up': { light: ['red', 600], dark: ['red', 400] },
    'price-down': { light: ['blue', 600], dark: ['blue', 400] },
    'price-flat': { light: ['neutral', 600], dark: ['neutral', 400] },
  },
  global: {
    'price-up': { light: ['green', 600], dark: ['green', 400] },
    'price-down': { light: ['red', 600], dark: ['red', 400] },
    'price-flat': { light: ['neutral', 600], dark: ['neutral', 400] },
  },
} as const satisfies Record<TPriceConvention, Record<TPriceTokenName, IModeColorSources>>

/** SEM-02 */
export const STATUS_TOKEN_SOURCES = {
  'status-success': { light: ['green', 100], dark: ['green', 900] },
  'status-success-foreground': { light: ['green', 800], dark: ['green', 100] },
  'status-warning': { light: ['amber', 100], dark: ['amber', 900] },
  'status-warning-foreground': { light: ['amber', 800], dark: ['amber', 100] },
  'status-danger': { light: ['red', 100], dark: ['red', 900] },
  'status-danger-foreground': { light: ['red', 800], dark: ['red', 100] },
  'status-info': { light: ['blue', 100], dark: ['blue', 900] },
  'status-info-foreground': { light: ['blue', 800], dark: ['blue', 100] },
  'status-neutral': { light: ['neutral', 100], dark: ['neutral', 800] },
  'status-neutral-foreground': { light: ['neutral', 700], dark: ['neutral', 200] },
} as const satisfies Record<TStatusTokenName, IModeColorSources>

/** SEM-01, CON-03. `primary-foreground`는 SEM-01 본문, `destructive-foreground`는 표의 고정값이 근거 */
export const FIXED_FOREGROUND_TOKEN_NAMES = ['primary-foreground', 'destructive-foreground'] as const satisfies readonly TCoreTokenName[]
