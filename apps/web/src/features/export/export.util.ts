import type { IRegistryUrls } from '@dsg/core'
import { SHADCN_ADD_COMMAND } from '@dsg/core'

export interface IInstallCommand {
  slug: string
  command: string
}

export const toInstallCommand = (itemUrl: string): string => `${SHADCN_ADD_COMMAND} ${itemUrl}`

export const toInstallCommands = (registry: Readonly<IRegistryUrls>): IInstallCommand[] =>
  Object.entries(registry.items).map(([slug, url]) => ({ slug, command: toInstallCommand(url) }))

export type TCopyTarget = 'file' | 'command'

const MANUAL_COPY_HINTS = {
  file: '코드 영역을 선택해 직접 복사해 주세요',
  command: '명령 글자를 선택해 직접 복사해 주세요',
} as const satisfies Record<TCopyTarget, string>

export const formatCopyStatus = (label: string, isCopied: boolean, target: TCopyTarget): string =>
  isCopied ? `복사됨: ${label}` : `복사하지 못했습니다: ${label}. ${MANUAL_COPY_HINTS[target]}`

export const writeClipboardText = async (text: string, clipboard: Pick<Clipboard, 'writeText'> | undefined): Promise<boolean> => {
  if (clipboard === undefined) return false
  try {
    await clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
