import type { TDomain } from '@dsg/core'
import { CHECK_COMMAND, EXAMPLE_GLOBALS_CSS_PATH, EXAMPLE_THEME_CSS_IMPORT, TAILWIND_CSS_IMPORT, THEME_CSS_PATH } from '@dsg/core'

interface IManualInstallGuideProps {
  domain: TDomain
}

const INLINE_CODE_CLASS_NAME = 'font-mono text-xs break-all'

export default function ManualInstallGuide({ domain }: IManualInstallGuideProps) {
  return (
    <section aria-labelledby='manual-install-title' className='flex flex-col gap-3'>
      <h3 id='manual-install-title' className='text-lg font-medium'>
        직접 복사해 설치할 때
      </h3>
      <p className='text-sm text-muted-foreground'>설치 명령 대신 파일을 복사하면 전역 CSS에서 테마 파일을 직접 불러와야 해요.</p>
      <ol className='list-decimal space-y-3 pl-5 text-sm'>
        <li>
          파일을 같은 경로로 프로젝트 루트에 복사해요. 예: <code className={INLINE_CODE_CLASS_NAME}>{THEME_CSS_PATH}</code>
        </li>
        <li className='space-y-2'>
          <p>
            전역 CSS에서 <code className={INLINE_CODE_CLASS_NAME}>{TAILWIND_CSS_IMPORT}</code> 다음 줄에 테마 파일을 불러와요. 경로는 전역 CSS 위치에
            따라 달라요. <code className={INLINE_CODE_CLASS_NAME}>{EXAMPLE_GLOBALS_CSS_PATH}</code>라면 이렇게 써요.
          </p>
          <pre
            data-testid='theme-import-example'
            className='rounded-md border border-border bg-card p-3 font-mono text-xs break-all whitespace-pre-wrap text-card-foreground'
          >
            <code>{`${TAILWIND_CSS_IMPORT}\n${EXAMPLE_THEME_CSS_IMPORT}`}</code>
          </pre>
        </li>
        <li>
          전역 CSS에 있던 shadcn 기본 <code className={INLINE_CODE_CLASS_NAME}>@custom-variant dark</code>,{' '}
          <code className={INLINE_CODE_CLASS_NAME}>:root</code>, <code className={INLINE_CODE_CLASS_NAME}>.dark</code>,{' '}
          <code className={INLINE_CODE_CLASS_NAME}>@theme inline</code> 블록은 지워요. 남겨 두면 생성한 토큰을 덮어써요.
        </li>
        {domain === 'finance' && (
          <li>
            <code className={INLINE_CODE_CLASS_NAME}>StatusBadge</code>와 <code className={INLINE_CODE_CLASS_NAME}>PriceText</code>는{' '}
            <code className={INLINE_CODE_CLASS_NAME}>@/lib/utils</code>의 <code className={INLINE_CODE_CLASS_NAME}>cn</code>을,{' '}
            <code className={INLINE_CODE_CLASS_NAME}>StatusBadge</code>는 <code className={INLINE_CODE_CLASS_NAME}>class-variance-authority</code>도
            써요. shadcn 기본 구성에 들어 있어요.
          </li>
        )}
        <li>
          <code className={INLINE_CODE_CLASS_NAME}>{CHECK_COMMAND}</code>로 검사해 error 0을 확인해요.
        </li>
      </ol>
      <p className='text-sm text-muted-foreground'>
        자세한 방법은 <code className={INLINE_CODE_CLASS_NAME}>DESIGN.md</code>의 설치 절에 있어요.
      </p>
    </section>
  )
}
