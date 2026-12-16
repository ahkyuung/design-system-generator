import * as React from "react"
import { cn } from "@/lib/utils"

type PriceDirection = "up" | "down" | "flat"

const PRICE_DIRECTION_CLASSES = {
  up: "text-price-up",
  down: "text-price-down",
  flat: "text-price-flat",
} satisfies Record<PriceDirection, string>

const PRICE_DIRECTION_SIGNS = {
  up: "+",
  down: "−",
  flat: "",
} satisfies Record<PriceDirection, string>

const PRICE_DIRECTION_LABELS = {
  up: "상승",
  down: "하락",
  flat: "변동 없음",
} satisfies Record<PriceDirection, string>

interface PriceTextProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** 변동 값. 양수는 상승, 음수는 하락, 0은 변동 없음 */
  value: number
  /** 절댓값을 글자로 바꾸는 함수. 단위는 여기서 붙임. 기본 String */
  format?: (value: number) => string
  /** 부호(+/−) 글자 표시 여부. 기본 true. 주변 글자가 이미 방향을 말할 때만 끔 */
  showSign?: boolean
}

function getPriceDirection(value: number): PriceDirection {
  if (value > 0) return "up"
  if (value < 0) return "down"
  return "flat"
}

function PriceText({ value, format = String, showSign = true, className, ...props }: PriceTextProps) {
  const direction = getPriceDirection(value)
  return (
    <span
      data-slot="price-text"
      data-direction={direction}
      className={cn("tabular-nums", PRICE_DIRECTION_CLASSES[direction], className)}
      {...props}
    >
      {showSign ? PRICE_DIRECTION_SIGNS[direction] : null}
      {format(Math.abs(value))}
      <span className="sr-only"> {PRICE_DIRECTION_LABELS[direction]}</span>
    </span>
  )
}

export { PriceText }
export type { PriceTextProps }
