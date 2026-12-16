// 생성 템플릿과 같은 구현. 클래스 목록·props·렌더 결과가 같아야 함
import type * as React from 'react'

import type { TStatus } from '@dsg/core'

import { cva } from 'class-variance-authority'

import { cn } from '@/lib/utils'

export const statusBadgeVariants = cva('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap', {
  variants: {
    status: {
      success: 'bg-status-success text-status-success-foreground',
      warning: 'bg-status-warning text-status-warning-foreground',
      danger: 'bg-status-danger text-status-danger-foreground',
      info: 'bg-status-info text-status-info-foreground',
      neutral: 'bg-status-neutral text-status-neutral-foreground',
    } satisfies Record<TStatus, string>,
  },
  defaultVariants: {
    status: 'neutral',
  },
})

export interface IStatusBadgeProps extends Omit<React.ComponentProps<'span'>, 'children'> {
  status?: TStatus
  children: Exclude<React.ReactNode, null | undefined | boolean>
}

export function StatusBadge({ status = 'neutral', className, children, ...props }: IStatusBadgeProps) {
  return (
    <span data-slot='status-badge' data-status={status} className={cn(statusBadgeVariants({ status }), className)} {...props}>
      {children}
    </span>
  )
}
