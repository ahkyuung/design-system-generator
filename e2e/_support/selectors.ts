import type { TMode } from '@dsg/core'

import type { Page } from '@playwright/test'

const PREVIEW_REGION_NAMES = { light: '라이트 미리보기', dark: '다크 미리보기' } as const satisfies Record<TMode, string>

export const designSystemPath = (id: string) => `/design-systems/${id}`

export const DESIGN_SYSTEM_URL_PATTERN = /\/design-systems\/([0-9a-f]{16})$/

export const brandColorInput = (page: Page) => page.getByLabel('브랜드 색', { exact: true })
export const brandColorPicker = (page: Page) => page.getByLabel('브랜드 색 선택기')
export const nameInput = (page: Page) => page.getByLabel('이름', { exact: true })
export const choiceRadio = (page: Page, label: string) => page.getByRole('radio', { name: label, exact: true })
export const priceConventionGroup = (page: Page) => page.getByRole('radiogroup', { name: '가격 관례' })
export const generateButton = (page: Page) => page.getByRole('button', { name: /^(생성하기|생성 중…)$/ })
export const statusRegion = (page: Page) => page.getByRole('status')
// Next.js 경로 알림 영역도 role=alert라 폼 안으로 범위를 좁힘
export const formAlert = (page: Page) => page.getByRole('form', { name: '입력' }).getByRole('alert')

export const inputSummary = (page: Page) => page.getByRole('region', { name: '입력 요약' })
export const inputSummaryTerms = (page: Page) => inputSummary(page).getByRole('term')
export const inputSummaryValues = (page: Page) => inputSummary(page).getByRole('definition')
export const resultLink = (page: Page) => page.getByRole('link', { name: '결과 보기' })

export const previewRegion = (page: Page, mode: TMode) => page.getByRole('region', { name: PREVIEW_REGION_NAMES[mode] })
export const paletteSwatch = (page: Page, palette: string, step: number) => page.getByTestId(`palette-${palette}-${step}`)
export const statusBadgeList = (page: Page, mode: TMode) => previewRegion(page, mode).getByRole('list', { name: '상태 배지' })
export const priceList = (page: Page, mode: TMode) => previewRegion(page, mode).getByRole('list', { name: '가격 표시' })

export const reportTable = (page: Page) => page.getByRole('table', { name: '대비 리포트' })
export const reportSummary = (page: Page) => page.getByText(/^\d+개 중 \d+ 통과/)

export const fileTabList = (page: Page) => page.getByRole('tablist', { name: '결과물 파일' })
export const fileTab = (page: Page, path: string) => page.getByRole('tab', { name: path, exact: true })
export const fileCopyButton = (page: Page, path: string) => page.getByRole('button', { name: `${path} 복사`, exact: true })
export const installCopyButton = (page: Page, slug: string) => page.getByRole('button', { name: `${slug} 설치 명령 복사`, exact: true })
export const installCopyButtons = (page: Page) => page.getByRole('button', { name: /^.+ 설치 명령 복사$/ })
export const manualInstallGuide = (page: Page) => page.getByRole('region', { name: '직접 복사해 설치할 때' })
export const themeImportExample = (page: Page) => manualInstallGuide(page).getByTestId('theme-import-example')
