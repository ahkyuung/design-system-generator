import type { TMode } from '@dsg/core'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface IPreviewShowcaseProps {
  mode: TMode
}

const SAMPLE_ROWS = [
  { item: '알림 설정', value: '켜짐' },
  { item: '언어', value: '한국어' },
] as const

export default function PreviewShowcase({ mode }: IPreviewShowcaseProps) {
  const inputId = `preview-${mode}-email`

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap gap-2'>
        <Button type='button'>기본</Button>
        <Button type='button' variant='secondary'>
          보조
        </Button>
        <Button type='button' variant='outline'>
          외곽선
        </Button>
        <Button type='button' variant='destructive'>
          위험
        </Button>
      </div>
      <Card className='gap-4 py-4'>
        <CardHeader className='px-4'>
          <CardTitle>알림 받을 주소</CardTitle>
          <CardDescription>결과가 나오면 이 주소로 알려 드립니다.</CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-2 px-4'>
          <Label htmlFor={inputId}>이메일</Label>
          <Input id={inputId} type='email' placeholder='name@example.com' />
        </CardContent>
      </Card>
      <Table aria-label='설정 예시'>
        <TableHeader>
          <TableRow>
            <TableHead scope='col'>항목</TableHead>
            <TableHead scope='col'>값</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {SAMPLE_ROWS.map(row => (
            <TableRow key={row.item}>
              <TableCell>{row.item}</TableCell>
              <TableCell>{row.value}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
