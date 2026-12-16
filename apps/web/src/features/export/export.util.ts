import type { IRegistryUrls } from '@dsg/core'
import { SHADCN_ADD_COMMAND } from '@dsg/core'

export interface IInstallCommand {
  slug: string
  command: string
}

export const toInstallCommand = (itemUrl: string): string => `${SHADCN_ADD_COMMAND} ${itemUrl}`

export const toInstallCommands = (registry: Readonly<IRegistryUrls>): IInstallCommand[] =>
  Object.entries(registry.items).map(([slug, url]) => ({ slug, command: toInstallCommand(url) }))

export const formatCopyStatus = (label: string, isCopied: boolean): string => (isCopied ? `복사됨: ${label}` : `복사하지 못했습니다: ${label}`)
