import { notFound } from 'next/navigation'

import { isDesignSystemId, toRegistryUrls } from '@dsg/core'

import DesignSystemResult from '@/features/generator/components/DesignSystemResult'
import GeneratorFormSync from '@/features/generator/components/GeneratorFormSync'
import OutdatedDesignSystemNotice from '@/features/generator/components/OutdatedDesignSystemNotice'
import { toFormValues } from '@/features/generator/generator.util'
import { toRegistryBaseUrl } from '@/lib/api/registryUrl'
import { getServerEnv } from '@/server/env'
import { loadDesignSystemPageData } from '@/server/services/designSystemService'

interface IDesignSystemPageProps {
  params: Promise<{ id: string }>
}

export default async function DesignSystemPage({ params }: IDesignSystemPageProps) {
  const { id } = await params
  if (!isDesignSystemId(id)) notFound()

  const data = await loadDesignSystemPageData(id)
  if (data === null) notFound()

  if (data.isOutdated) {
    return (
      <>
        <GeneratorFormSync values={toFormValues(data.input)} />
        <OutdatedDesignSystemNotice message={data.message} input={data.input} generatorMajor={data.generatorMajor} />
      </>
    )
  }

  const { result } = data.designSystem
  const registry = toRegistryUrls(result.input, toRegistryBaseUrl(getServerEnv().NEXT_PUBLIC_SITE_URL, id))

  return (
    <>
      <GeneratorFormSync values={toFormValues(result.input)} />
      <DesignSystemResult result={result} registry={registry} />
    </>
  )
}
