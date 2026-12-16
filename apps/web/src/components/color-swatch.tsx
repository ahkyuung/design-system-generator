import type { CSSProperties } from 'react'

import { cn } from '@/lib/utils'

interface IColorSwatchProps {
  color: string
  className?: string
}

/** 생성 결과의 색은 토큰 유틸리티로 칠할 수 없어 CSS 변수로 주입(견본 예외, DS004 경고 1건) */
export function ColorSwatch({ color, className }: IColorSwatchProps) {
  // React CSSProperties에 사용자 정의 속성(--*) 타입 없음
  const style = { '--swatch': color } as CSSProperties

  return <span aria-hidden='true' className={cn('block rounded-md border border-border bg-(--swatch)', className)} style={style} />
}
