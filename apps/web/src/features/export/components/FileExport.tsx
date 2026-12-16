'use client'

import type { IGeneratedFile } from '@dsg/core'

import { Copy } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { formatCopyStatus } from '../export.util'
import { useCopyToClipboard } from '../hooks/useCopyToClipboard'

interface IFileExportProps {
  files: IGeneratedFile[]
}

/** 접혀 보이는 화면 글자가 아니라 파일 원본 전체를 복사 */
export default function FileExport({ files }: IFileExportProps) {
  const { copy, lastCopy } = useCopyToClipboard()

  const [firstFile] = files

  if (firstFile === undefined) return null

  return (
    <div className='flex flex-col gap-3'>
      <Tabs defaultValue={firstFile.path} className='min-w-0'>
        <TabsList aria-label='결과물 파일' className='h-auto w-full flex-wrap justify-start'>
          {files.map(file => (
            <TabsTrigger key={file.path} value={file.path} className='flex-none font-mono text-xs'>
              {file.path}
            </TabsTrigger>
          ))}
        </TabsList>
        {files.map(file => (
          <TabsContent key={file.path} value={file.path} className='flex min-w-0 flex-col gap-2'>
            <div className='flex justify-end'>
              <Button type='button' variant='outline' size='sm' aria-label={`${file.path} 복사`} onClick={() => copy(file.content, file.path)}>
                <Copy aria-hidden='true' />
                복사
              </Button>
            </div>
            <pre
              data-testid='file-content'
              // biome-ignore lint/a11y/noNoninteractiveTabindex: 길어서 스크롤되는 코드 영역은 키보드로 스크롤할 수 있어야 함 (axe scrollable-region-focusable)
              tabIndex={0}
              className='max-h-96 overflow-auto rounded-md border border-border bg-card p-4 font-mono text-xs text-card-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
            >
              <code>{file.content}</code>
            </pre>
          </TabsContent>
        ))}
      </Tabs>
      {/* 같은 문구도 다시 읽히도록 복사할 때마다 글자 노드 교체 */}
      <p aria-live='polite' className='min-h-6 text-sm text-muted-foreground'>
        {lastCopy === null ? null : <span key={lastCopy.sequence}>{formatCopyStatus(lastCopy.label, lastCopy.isCopied, 'file')}</span>}
      </p>
    </div>
  )
}
