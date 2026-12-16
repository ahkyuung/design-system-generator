import type { Nullable } from '../types'

const TRAILING_SLASHES = /\/+$/
const SITE_PROTOCOLS = ['http:', 'https:']

export const normalizeSiteUrl = (siteUrl: string): Nullable<string> => {
  if (!URL.canParse(siteUrl)) return null
  const url = new URL(siteUrl)
  const hasExtraParts = url.search !== '' || url.hash !== '' || url.username !== '' || url.password !== ''
  if (!SITE_PROTOCOLS.includes(url.protocol) || hasExtraParts) return null
  return `${url.origin}${url.pathname}`.replace(TRAILING_SLASHES, '')
}

export const toRegistryBaseUrl = (siteUrl: string, id: string): string => {
  const normalized = normalizeSiteUrl(siteUrl)
  if (normalized === null) throw new Error('사이트 주소 형식이 아닙니다')
  return `${normalized}/registry/${id}`
}
