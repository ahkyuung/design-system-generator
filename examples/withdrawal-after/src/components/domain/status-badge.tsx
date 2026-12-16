import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "@/lib/utils"

const STATUSES = ["success", "warning", "danger", "info", "neutral"] as const

type StatusBadgeStatus = (typeof STATUSES)[number]

const statusBadgeVariants = cva("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    status: {
      success: "bg-status-success text-status-success-foreground",
      warning: "bg-status-warning text-status-warning-foreground",
      danger: "bg-status-danger text-status-danger-foreground",
      info: "bg-status-info text-status-info-foreground",
      neutral: "bg-status-neutral text-status-neutral-foreground",
    } satisfies Record<StatusBadgeStatus, string>,
  },
  defaultVariants: {
    status: "neutral",
  },
})

interface StatusBadgeProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** 상태 종류. 기본 neutral */
  status?: StatusBadgeStatus
  /** 상태의 의미를 말하는 글자. 색만으로 의미를 전하지 않도록 필수 */
  children: Exclude<React.ReactNode, null | undefined | boolean>
}

function StatusBadge({ status = "neutral", className, children, ...props }: StatusBadgeProps) {
  return (
    <span
      data-slot="status-badge"
      data-status={status}
      className={cn(statusBadgeVariants({ status }), className)}
      {...props}
    >
      {children}
    </span>
  )
}

export { StatusBadge, statusBadgeVariants, STATUSES }
export type { StatusBadgeProps, StatusBadgeStatus }
