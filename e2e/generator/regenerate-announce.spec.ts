// covers: E2E-GEN-18, WEB-02
import { expect, test } from '../_support/fixtures'
import { DESIGN_SYSTEM_URL_PATTERN, generateButton, nameInput, statusRegion } from '../_support/selectors'

const isCreateResponse = (url: string, method: string) => url.endsWith('/api/design-systems') && method === 'POST'

test.describe('생성 완료 알림', () => {
  test('같은 입력으로 다시 생성하면 → 같은 문구라도 상태 영역의 글자 노드가 새로 바뀌어 다시 읽힌다', async ({ page, uniqueName }) => {
    await page.goto('/')
    await nameInput(page).fill(uniqueName())
    await generateButton(page).click()
    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    await expect(statusRegion(page)).toContainText('생성 완료')
    const message = (await statusRegion(page).textContent()) ?? ''
    const firstNode = await statusRegion(page).getByText(message, { exact: true }).elementHandle()

    const [response] = await Promise.all([
      page.waitForResponse(candidate => isCreateResponse(candidate.url(), candidate.request().method())),
      generateButton(page).click(),
    ])

    expect(response.status()).toBe(200)
    await expect(statusRegion(page)).toHaveText(message)
    // 스크린리더는 aria-live 영역에 새로 들어온 노드를 읽는다. 같은 노드의 같은 글자는 바뀐 것이 없어 읽지 않는다
    await expect.poll(() => firstNode?.evaluate(node => node.isConnected)).toBe(false)
  })
})
