import { createHash } from 'node:crypto'
import type { APIRequestContext } from '@playwright/test'
import { test as base, expect } from '@playwright/test'

import type { IDesignSystemResponse } from '../../apps/web/src/lib/api/designSystem.interface'
import type { TE2eInput } from './inputs'

interface IE2eFixtures {
  allowedConsoleErrors: RegExp[]
  uniqueName: () => string
  createDesignSystem: (input: TE2eInput) => Promise<IDesignSystemResponse>
}

const DESIGN_SYSTEMS_PATH = '/api/design-systems'

const postDesignSystem = async (request: APIRequestContext, origin: string, body: unknown): Promise<IDesignSystemResponse> => {
  const response = await request.post(DESIGN_SYSTEMS_PATH, { data: body, headers: { Origin: origin } })
  expect(response.status(), await response.text()).toBeLessThan(300)
  return response.json()
}

export const test = base.extend<IE2eFixtures>({
  allowedConsoleErrors: [[], { option: true }],

  uniqueName: async ({}, use, testInfo) => {
    let count = 0
    await use(() => {
      count += 1
      const seed = `${testInfo.testId}/${testInfo.project.name}/${testInfo.repeatEachIndex}/${testInfo.retry}/${count}`
      return `e2e-w${testInfo.workerIndex}-${createHash('sha256').update(seed).digest('hex').slice(0, 8)}`
    })
  },

  createDesignSystem: async ({ request, baseURL, uniqueName }, use) => {
    const origin = new URL(baseURL ?? '').origin
    await use(input => postDesignSystem(request, origin, { ...input, name: uniqueName() }))
  },

  page: async ({ page, baseURL, allowedConsoleErrors }, use) => {
    const origin = new URL(baseURL ?? '').origin
    const blockedRequests: string[] = []
    const consoleErrors: string[] = []

    await page.context().route('**/*', route => {
      const url = route.request().url()
      if (new URL(url).origin === origin) return route.fallback()
      blockedRequests.push(url)
      return route.abort('blockedbyclient')
    })
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', error => consoleErrors.push(`pageerror: ${error.message}`))

    await use(page)

    const unexpectedErrors = consoleErrors.filter(text => !allowedConsoleErrors.some(pattern => pattern.test(text)))
    expect(blockedRequests, 'baseURL 밖으로 나간 요청').toEqual([])
    expect(unexpectedErrors, '콘솔 오류·페이지 오류').toEqual([])
  },
})

export { expect }
