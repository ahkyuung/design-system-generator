import type { IGenerateResult, IRegistryUrls } from '@dsg/core'

import FileExport from '@/features/export/components/FileExport'
import InstallCommands from '@/features/export/components/InstallCommands'
import ManualInstallGuide from '@/features/export/components/ManualInstallGuide'
import PaletteSection from '@/features/preview/components/PaletteSection'
import PreviewSection from '@/features/preview/components/PreviewSection'
import ContrastReport from '@/features/report/components/ContrastReport'

import InputSummary from './InputSummary'
import ResultNav from './ResultNav'

interface IDesignSystemResultProps {
  result: IGenerateResult
  registry: IRegistryUrls
}

export default function DesignSystemResult({ result, registry }: IDesignSystemResultProps) {
  return (
    <div className='flex min-w-0 flex-col gap-10'>
      <InputSummary input={result.input} generatorLabel={result.generatorVersion} />
      <ResultNav />
      <PreviewSection input={result.input} tokens={result.tokens} />
      <PaletteSection palettes={result.palettes} />
      <ContrastReport report={result.report} />
      <section
        id='files'
        aria-labelledby='files-title'
        tabIndex={-1}
        className='flex min-w-0 flex-col gap-4 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50'
      >
        <h2 id='files-title' className='text-xl font-semibold'>
          결과물 파일
        </h2>
        <FileExport files={result.files} />
        <h3 className='text-lg font-medium'>설치 명령</h3>
        <InstallCommands registry={registry} />
        <ManualInstallGuide domain={result.input.domain} />
      </section>
    </div>
  )
}
