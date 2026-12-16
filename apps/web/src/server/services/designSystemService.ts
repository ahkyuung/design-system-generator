import 'server-only'

import type { INormalizedInput, IRegistry, IRegistryItem } from '@dsg/core'
import { createDesignSystemId, GENERATOR_MAJOR, generate, REGISTRY_INDEX_FILE_NAME, toRegistryItemFileName, toRegistryItems } from '@dsg/core'

import { toRegistryBaseUrl } from '@/lib/api/registryUrl'
import type { Nullable } from '@/lib/types'

import { getServerEnv } from '../env'
import { sha256Hex } from '../hash'
import { ApiError } from '../http/apiError'
import { findDesignSystem, saveDesignSystem } from '../repositories/designSystemRepository'
import type { ICreateDesignSystemResult, IDesignSystem, TDesignSystemPageData } from './designSystem.interface'

const NOT_FOUND_MESSAGE = '디자인 시스템을 찾을 수 없습니다'
const REGISTRY_ITEM_NOT_FOUND_MESSAGE = '레지스트리 항목을 찾을 수 없습니다'
const GENERATOR_VERSION_MISMATCH_MESSAGE = '이 디자인 시스템은 이전 생성기 버전으로 만들어졌습니다. 같은 입력으로 다시 생성하세요'

export const createDesignSystem = async (input: Readonly<INormalizedInput>): Promise<ICreateDesignSystemResult> => {
  const result = generate(input)
  const id = await createDesignSystemId(result.input, sha256Hex)
  const isCreated = await saveDesignSystem({ id, input: result.input, generatorMajor: GENERATOR_MAJOR })
  return { isCreated, designSystem: { id, result } }
}

export const loadDesignSystemPageData = async (id: string): Promise<Nullable<TDesignSystemPageData>> => {
  const stored = await findDesignSystem(id)
  if (!stored) return null
  if (stored.generatorMajor !== GENERATOR_MAJOR) {
    return { isOutdated: true, input: stored.input, generatorMajor: stored.generatorMajor, message: GENERATOR_VERSION_MISMATCH_MESSAGE }
  }
  return { isOutdated: false, designSystem: { id: stored.id, result: generate(stored.input) } }
}

export const loadDesignSystem = async (id: string): Promise<IDesignSystem> => {
  const data = await loadDesignSystemPageData(id)
  if (data === null) throw new ApiError('NOT_FOUND', 404, NOT_FOUND_MESSAGE)
  if (data.isOutdated) throw new ApiError('GENERATOR_VERSION_MISMATCH', 409, data.message)
  return data.designSystem
}

export const loadRegistryDocument = async (id: string, fileName: string): Promise<IRegistry | IRegistryItem> => {
  const { result } = await loadDesignSystem(id)
  const { index, items } = toRegistryItems(result, toRegistryBaseUrl(getServerEnv().NEXT_PUBLIC_SITE_URL, id))
  if (fileName === REGISTRY_INDEX_FILE_NAME) return index
  const entry = items.find(candidate => toRegistryItemFileName(candidate.slug) === fileName)
  if (!entry) throw new ApiError('NOT_FOUND', 404, REGISTRY_ITEM_NOT_FOUND_MESSAGE)
  return entry.item
}
