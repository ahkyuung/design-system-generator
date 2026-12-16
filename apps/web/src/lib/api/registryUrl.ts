const TRAILING_SLASHES = /\/+$/

export const toRegistryBaseUrl = (siteUrl: string, id: string): string => `${siteUrl.replace(TRAILING_SLASHES, '')}/registry/${id}`
