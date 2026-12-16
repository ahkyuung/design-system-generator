import type { Page } from '@playwright/test'

/** [r, g, b, a], 각 0~255 정수 */
export type TComparableColor = [number, number, number, number]

export const toComparableColor = async (page: Page, cssColor: string): Promise<TComparableColor> =>
  page.evaluate(color => {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('캔버스 2d 컨텍스트를 만들지 못했습니다')
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data
    return [r, g, b, a] satisfies [number, number, number, number]
  }, cssColor)
