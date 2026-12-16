import type { TRegistryFileType, TRegistryItemSlug, TRegistryItemType } from './registry.constant'

export interface IRegistryFile {
  path: string
  type: TRegistryFileType
  target: string
  content?: string
}

export interface IRegistryCssVars {
  theme: Record<string, string>
  light: Record<string, string>
  dark: Record<string, string>
}

export interface IRegistryItem {
  $schema?: string
  name: string
  type: TRegistryItemType
  title: string
  description: string
  dependencies?: string[]
  registryDependencies?: string[]
  cssVars?: IRegistryCssVars
  files: IRegistryFile[]
}

export interface IRegistry {
  $schema: string
  name: string
  homepage: string
  items: IRegistryItem[]
}

export interface IRegistryItemEntry {
  slug: TRegistryItemSlug
  item: IRegistryItem
}

export interface IRegistryDocuments {
  index: IRegistry
  items: IRegistryItemEntry[]
}

export interface IRegistryUrls {
  index: string
  items: Record<string, string>
}
