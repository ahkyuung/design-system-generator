// covers: E2E-EXP-05, E2E-EXP-06, WEB-06
import { expect, test } from '../_support/fixtures'
import { FINANCE_KR_INPUT } from '../_support/inputs'
import { designSystemPath, fileCopyButton, installCopyButton } from '../_support/selectors'

// 복사 확인에 클립보드를 씀
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test.describe('복사 실패', () => {
  test.beforeEach(async ({ page }) => {
    // 권한 거부·안전하지 않은 출처처럼 브라우저가 쓰기를 거절하는 상황을 만든다
    await page.addInitScript(() => {
      navigator.clipboard.writeText = () => Promise.reject(new DOMException('거부됨', 'NotAllowedError'))
    })
  })

  test('파일 복사가 거절되면 → 코드 영역을 직접 선택해 복사하라는 안내가 알려진다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const [firstFile] = created.files
    await page.goto(designSystemPath(created.id))

    await fileCopyButton(page, firstFile?.path ?? '').click()

    await expect(page.getByText(`복사하지 못했습니다: ${firstFile?.path}. 코드 영역을 선택해 직접 복사해 주세요`, { exact: true })).toBeVisible()
  })

  test('설치 명령 복사가 거절되면 → 명령 글자를 직접 선택해 복사하라는 안내가 알려진다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    await page.goto(designSystemPath(created.id))

    await installCopyButton(page, 'theme').click()

    await expect(page.getByText('복사하지 못했습니다: theme 설치 명령. 명령 글자를 선택해 직접 복사해 주세요', { exact: true })).toBeVisible()
  })
})

test.describe('같은 복사 반복', () => {
  test('같은 파일을 두 번 복사하면 → 같은 문구라도 알림 영역의 글자 노드가 새로 바뀌어 다시 읽힌다', async ({ page, createDesignSystem }) => {
    const created = await createDesignSystem(FINANCE_KR_INPUT)
    const [firstFile] = created.files
    const message = `복사됨: ${firstFile?.path}`
    await page.goto(designSystemPath(created.id))
    await fileCopyButton(page, firstFile?.path ?? '').click()
    const firstNode = await page.getByText(message, { exact: true }).elementHandle()

    await fileCopyButton(page, firstFile?.path ?? '').click()

    await expect(page.getByText(message, { exact: true })).toBeVisible()
    // 스크린리더는 aria-live 영역에 새로 들어온 노드를 읽는다. 같은 노드의 같은 글자는 바뀐 것이 없어 읽지 않는다
    await expect.poll(() => firstNode?.evaluate(node => node.isConnected)).toBe(false)
  })
})
