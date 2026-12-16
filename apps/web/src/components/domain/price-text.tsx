// 생성 템플릿과 같은 구현. 클래스 목록·props·렌더 결과가 같아야 함
import type * as React from 'react'

import { cn } from '@/lib/utils'

type TPriceDirection = 'up' | 'down' | 'flat'

const PRICE_DIRECTION_CLASSES = {
  up: 'text-price-up',
  down: 'text-price-down',
  flat: 'text-price-flat',
} as const satisfies Record<TPriceDirection, string>

/** 하락 부호는 하이픈이 아니라 U+2212(−) (OUT-06) */
const PRICE_DIRECTION_SIGNS = {
  up: '+',
  down: '−',
  flat: '',
} as const satisfies Record<TPriceDirection, string>

const PRICE_DIRECTION_LABELS = {
  up: '상승',
  down: '하락',
  flat: '변동 없음',
} as const satisfies Record<TPriceDirection, string>

export interface IPriceTextProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  value: number
  /** 절댓값을 글자로 바꾸는 함수. 단위는 여기서 붙임. 기본 String */
  format?: (value: number) => string
  showSign?: boolean
}

const getPriceDirection = (value: number): TPriceDirection => {
  if (value > 0) return 'up'
  if (value < 0) return 'down'
  return 'flat'
}

export function PriceText({ value, format = String, showSign = true, className, ...props }: IPriceTextProps) {
  const direction = getPriceDirection(value)
  return (
    <span data-slot='price-text' data-direction={direction} className={cn('tabular-nums', PRICE_DIRECTION_CLASSES[direction], className)} {...props}>
      {showSign ? PRICE_DIRECTION_SIGNS[direction] : null}
      {format(Math.abs(value))}
      <span className='sr-only'> {PRICE_DIRECTION_LABELS[direction]}</span>
    </span>
  )
}
