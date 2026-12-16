import type { IGeneratedFile, IGenerateResult } from '../generate'
import type { INormalizedInput } from '../input'
import type { TCssVariable } from '../outputs/outputs.interface'
import { createThemeVariables } from '../outputs/themeCss'
import type { TRegistryFileType, TRegistryItemSlug } from './registry.constant'
import {
  FINANCE_REGISTRY_ITEM_SLUGS,
  PROJECT_ROOT_TARGET_PREFIX,
  REGISTRY_INDEX_FILE_NAME,
  REGISTRY_ITEM_FILE_PATHS,
  REGISTRY_ITEM_SCHEMA_URL,
  REGISTRY_ITEM_SLUGS,
  REGISTRY_ITEM_TEXTS,
  REGISTRY_SCHEMA_URL,
  STATUS_BADGE_DEPENDENCIES,
  UTILS_REGISTRY_DEPENDENCY,
} from './registry.constant'
import type { IRegistryCssVars, IRegistryDocuments, IRegistryFile, IRegistryItem, IRegistryItemEntry, IRegistryUrls } from './registry.interface'

const TRAILING_SLASHES = /\/+$/

const FINANCE_SLUGS: ReadonlySet<TRegistryItemSlug> = new Set(FINANCE_REGISTRY_ITEM_SLUGS)

export const getRegistryItemSlugs = (input: Readonly<INormalizedInput>): TRegistryItemSlug[] =>
  REGISTRY_ITEM_SLUGS.filter(slug => input.domain === 'finance' || !FINANCE_SLUGS.has(slug))

export const toRegistryItemFileName = (slug: TRegistryItemSlug): string => `${slug}.json`

const trimBaseUrl = (baseUrl: string) => baseUrl.replace(TRAILING_SLASHES, '')

export const toRegistryUrls = (input: Readonly<INormalizedInput>, baseUrl: string): IRegistryUrls => {
  const base = trimBaseUrl(baseUrl)
  const items = Object.fromEntries(getRegistryItemSlugs(input).map(slug => [slug, `${base}/${toRegistryItemFileName(slug)}`]))
  return { index: `${base}/${REGISTRY_INDEX_FILE_NAME}`, items }
}

const toRecord = (variables: readonly TCssVariable[]): Record<string, string> => Object.fromEntries(variables)

const findFile = (files: readonly IGeneratedFile[], path: string): IGeneratedFile => {
  const file = files.find(candidate => candidate.path === path)
  if (!file) {
    throw new Error(`레지스트리 항목에 넣을 결과물 파일이 없습니다: ${path}`)
  }
  return file
}

const toRegistryFiles = (result: Readonly<IGenerateResult>, slug: TRegistryItemSlug, type: TRegistryFileType): IRegistryFile[] =>
  REGISTRY_ITEM_FILE_PATHS[slug].map(path => {
    const file = findFile(result.files, path)
    return { path: file.path, type, target: `${PROJECT_ROOT_TARGET_PREFIX}${file.path}`, content: file.content }
  })

const createItem = (result: Readonly<IGenerateResult>, slug: TRegistryItemSlug, themeUrl: string): IRegistryItem => {
  const name = `${result.input.name}-${slug}`
  const common = { $schema: REGISTRY_ITEM_SCHEMA_URL, name, ...REGISTRY_ITEM_TEXTS[slug] }
  switch (slug) {
    case 'theme': {
      const variables = createThemeVariables(result)
      const cssVars: IRegistryCssVars = { theme: toRecord(variables.theme), light: toRecord(variables.light), dark: toRecord(variables.dark) }
      return { ...common, type: 'registry:theme', cssVars, files: toRegistryFiles(result, slug, 'registry:file') }
    }
    case 'rules':
      return { ...common, type: 'registry:item', files: toRegistryFiles(result, slug, 'registry:file') }
    case 'status-badge':
      return {
        ...common,
        type: 'registry:component',
        dependencies: [...STATUS_BADGE_DEPENDENCIES],
        registryDependencies: [UTILS_REGISTRY_DEPENDENCY, themeUrl],
        files: toRegistryFiles(result, slug, 'registry:component'),
      }
    case 'price-text':
      return {
        ...common,
        type: 'registry:component',
        registryDependencies: [UTILS_REGISTRY_DEPENDENCY, themeUrl],
        files: toRegistryFiles(result, slug, 'registry:component'),
      }
    default: {
      const unreachable: never = slug
      throw new Error(`알 수 없는 레지스트리 항목: ${unreachable}`)
    }
  }
}

const toIndexItem = ({ $schema: _schema, files, ...item }: IRegistryItem): IRegistryItem => ({
  ...item,
  files: files.map(({ content: _content, ...file }) => file),
})

export const toRegistryItems = (result: Readonly<IGenerateResult>, baseUrl: string): IRegistryDocuments => {
  const themeUrl = `${trimBaseUrl(baseUrl)}/${toRegistryItemFileName('theme')}`
  const items: IRegistryItemEntry[] = getRegistryItemSlugs(result.input).map(slug => ({ slug, item: createItem(result, slug, themeUrl) }))
  return {
    index: {
      $schema: REGISTRY_SCHEMA_URL,
      name: result.input.name,
      homepage: trimBaseUrl(baseUrl),
      items: items.map(entry => toIndexItem(entry.item)),
    },
    items,
  }
}
