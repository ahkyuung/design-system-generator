import 'server-only'

import { toRegistryUrls } from '@dsg/core'

import type { IDesignSystemResponse } from '@/lib/api/designSystem.interface'
import { toRegistryBaseUrl } from '@/lib/api/registryUrl'

import type { IDesignSystem } from '../services/designSystem.interface'

export const toDesignSystemResponse = (designSystem: Readonly<IDesignSystem>, siteUrl: string): IDesignSystemResponse => {
  const { id, result } = designSystem
  return {
    id,
    generatorVersion: result.generatorVersion,
    input: result.input,
    report: result.report,
    files: result.files,
    registry: toRegistryUrls(result.input, toRegistryBaseUrl(siteUrl, id)),
  }
}
