'use client'

import type { IRegistryUrls } from '@dsg/core'

import { Copy } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { formatCopyStatus, toInstallCommands } from '../export.util'
import { useCopyToClipboard } from '../hooks/useCopyToClipboard'

interface IInstallCommandsProps {
  registry: IRegistryUrls
}

export default function InstallCommands({ registry }: IInstallCommandsProps) {
  const { copy, lastCopy } = useCopyToClipboard()

  const commands = toInstallCommands(registry)

  return (
    <div className='flex flex-col gap-3'>
      <ul className='flex flex-col gap-2'>
        {commands.map(({ slug, command }) => (
          <li key={slug} className='flex flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-center'>
            <code className='min-w-0 flex-1 font-mono text-xs break-all'>{command}</code>
            <Button
              type='button'
              variant='outline'
              size='sm'
              aria-label={`${slug} 설치 명령 복사`}
              onClick={() => copy(command, `${slug} 설치 명령`)}
              className='self-start sm:self-auto'
            >
              <Copy aria-hidden='true' />
              복사
            </Button>
          </li>
        ))}
      </ul>
      <p aria-live='polite' className='min-h-6 text-sm text-muted-foreground'>
        {lastCopy === null ? null : <span key={lastCopy.sequence}>{formatCopyStatus(lastCopy.label, lastCopy.isCopied, 'command')}</span>}
      </p>
    </div>
  )
}
