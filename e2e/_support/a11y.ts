import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'

import { expect } from './fixtures'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

interface IA11yCheckOptions {
  include?: Locator
  label: string
}

export const expectNoA11yViolations = async (page: Page, { include, label }: IA11yCheckOptions) => {
  const builder = new AxeBuilder({ page }).withTags(WCAG_TAGS)
  const scoped = include === undefined ? builder : builder.include(await toAxeSelector(include))
  const { violations } = await scoped.analyze()

  const summary = violations.map(violation => ({
    rule: violation.id,
    help: violation.helpUrl,
    targets: violation.nodes.map(node => node.target.join(' ')),
  }))
  expect(summary, `axe 위반: ${label}`).toEqual([])
}

/** axe include는 CSS 선택자만 받아 범위 요소에 임시 데이터 속성을 붙여 넘김 */
const toAxeSelector = async (locator: Locator): Promise<string> => {
  const marker = `axe-scope-${Math.random().toString(36).slice(2, 10)}`
  await locator.evaluate((element, value) => element.setAttribute('data-axe-scope', value), marker)
  return `[data-axe-scope="${marker}"]`
}

export interface IFocusIndicator {
  element: string
  isVisible: boolean
}

/** shadcn 컴포넌트는 평소에도 그림자가 있어, 포커스 상태와 포커스를 뺀 상태의 계산된 스타일을 비교함 */
export const collectFocusIndicators = async (page: Page, limit: number): Promise<IFocusIndicator[]> => {
  const indicators: IFocusIndicator[] = []
  const seen = new Set<string>()
  for (let index = 0; index < limit; index += 1) {
    await page.keyboard.press('Tab')
    const focused = await page.evaluate(() => {
      const element = document.activeElement
      if (!(element instanceof HTMLElement) || element === document.body) return null
      const path: string[] = []
      for (let node: Element | null = element; node; node = node.parentElement) {
        path.unshift(`${node.tagName}:${node.parentElement ? Array.prototype.indexOf.call(node.parentElement.children, node) : 0}`)
      }
      const focusedStyle = getComputedStyle(element)
      const focusedOutline = focusedStyle.outlineStyle !== 'none' && focusedStyle.outlineWidth !== '0px'
      const focusedShadow = focusedStyle.boxShadow
      element.blur()
      const restingShadow = getComputedStyle(element).boxShadow
      element.focus({ focusVisible: true } as FocusOptions)
      const label = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40)
      return {
        key: path.join('>'),
        element: `${element.tagName.toLowerCase()}[role=${element.getAttribute('role') ?? ''}] ${label}`,
        isVisible: focusedOutline || focusedShadow !== restingShadow,
      }
    })
    if (focused === null || seen.has(focused.key)) break
    seen.add(focused.key)
    indicators.push({ element: focused.element, isVisible: focused.isVisible })
  }
  return indicators
}
