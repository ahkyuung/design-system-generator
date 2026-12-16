'use client'

import { useState } from 'react'

import type { TMode } from '@dsg/core'

import { PriceText } from '@/components/domain/price-text'
import { StatusBadge } from '@/components/domain/status-badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Nullable } from '@/lib/types'

import { formatWon } from '../preview.constant'

interface IWithdrawalExampleProps {
  mode: TMode
}

const AVAILABLE_AMOUNT = 1250000
const TODAY_CHANGE = -48000

export default function WithdrawalExample({ mode }: IWithdrawalExampleProps) {
  const [dialogContainer, setDialogContainer] = useState<Nullable<HTMLDivElement>>(null)

  const amountId = `preview-${mode}-withdrawal-amount`

  return (
    <Card className='gap-4 py-4'>
      <CardHeader className='px-4'>
        <CardTitle>출금</CardTitle>
      </CardHeader>
      <CardContent className='flex flex-col gap-3 px-4'>
        <dl className='grid grid-cols-2 gap-2 text-sm'>
          <dt className='text-muted-foreground'>출금 가능 금액</dt>
          <dd className='text-right tabular-nums'>{formatWon(AVAILABLE_AMOUNT)}</dd>
          <dt className='text-muted-foreground'>오늘 변동</dt>
          <dd className='text-right'>
            <PriceText value={TODAY_CHANGE} format={formatWon} />
          </dd>
          <dt className='text-muted-foreground'>계좌 상태</dt>
          <dd className='text-right'>
            <StatusBadge status='success'>정상</StatusBadge>
          </dd>
        </dl>
        <div className='flex flex-col gap-2'>
          <Label htmlFor={amountId}>출금 금액</Label>
          <Input id={amountId} inputMode='numeric' placeholder='0' />
        </div>
        <div ref={setDialogContainer}>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type='button'>출금하기</Button>
            </AlertDialogTrigger>
            <AlertDialogContent container={dialogContainer}>
              <AlertDialogHeader>
                <AlertDialogTitle>출금할까요?</AlertDialogTitle>
                <AlertDialogDescription>미리보기 예시입니다. 실제로 출금되지 않습니다.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>취소</AlertDialogCancel>
                <AlertDialogAction>출금</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  )
}
