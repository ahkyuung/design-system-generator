import { notFound } from 'next/navigation'

import { isDesignSystemId, toRegistryUrls } from '@dsg/core'

import DesignSystemResult from '@/features/generator/components/DesignSystemResult'
import { toRegistryBaseUrl } from '@/lib/api/registryUrl'
import { getServerEnv } from '@/server/env'
import { ApiError } from '@/server/http/apiError'
import { loadDesignSystem } from '@/server/services/designSystemService'

interface IDesignSystemPageProps {
  params: Promise<{ id: string }>
}

export default async function DesignSystemPage({ params }: IDesignSystemPageProps) {
  const { id } = await params
  if (!isDesignSystemId(id)) notFound()

  const designSystem = await loadDesignSystem(id).catch((error: unknown) => {
    if (error instanceof ApiError && error.code === 'NOT_FOUND') notFound()
    throw error
  })
  const registry = toRegistryUrls(designSystem.result.input, toRegistryBaseUrl(getServerEnv().NEXT_PUBLIC_SITE_URL, id))

  return <DesignSystemResult result={designSystem.result} registry={registry} />
}
