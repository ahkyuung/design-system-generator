// covers: E2E-A11Y-02, WEB-08, DONE-05
import type { IDesignSystemResponse } from '../../apps/web/src/lib/api/designSystem.interface'
import { expect, test } from '../_support/fixtures'
import {
  brandColorInput,
  brandColorPicker,
  choiceRadio,
  DESIGN_SYSTEM_URL_PATTERN,
  fileCopyButton,
  fileTab,
  generateButton,
  nameInput,
  statusRegion,
} from '../_support/selectors'

// 복사 확인에 클립보드를 읽음
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

// 이 스펙은 click·fill 없이 키보드만 씀. 입력은 keyboard.type
test.describe('키보드 전용 흐름', () => {
  test('키보드만으로 입력 → 생성 → 파일 탭 이동 → 복사까지 끝난다', async ({ page, request, uniqueName }) => {
    const name = uniqueName()
    await page.goto('/')

    // 입력: 색 선택기 → hex → 이름 → 도메인 → 가격 관례 → 둥글기 → 생성하기
    await page.keyboard.press('Tab')
    await expect(brandColorPicker(page)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(brandColorInput(page)).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(nameInput(page)).toBeFocused()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type(name)
    await page.keyboard.press('Tab')
    await expect(choiceRadio(page, '금융')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(choiceRadio(page, '한국')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(choiceRadio(page, '보통')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(generateButton(page)).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(DESIGN_SYSTEM_URL_PATTERN)
    await expect(statusRegion(page)).toContainText('생성 완료')
    await expect(generateButton(page)).toBeFocused()
    const id = new URL(page.url()).pathname.split('/').at(-1)
    const created: IDesignSystemResponse = await (await request.get(`/api/design-systems/${id}`)).json()
    const [firstFile, secondFile] = created.files

    // 결과 구역 링크로 결과물 파일 구역까지 이동
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: '미리보기' })).toBeFocused()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name: '결과물 파일' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('region', { name: '결과물 파일' })).toBeFocused()

    // 파일 탭 이동: 첫 탭 → 화살표로 두 번째 탭
    await page.keyboard.press('Tab')
    await expect(fileTab(page, firstFile?.path ?? '')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(fileTab(page, secondFile?.path ?? '')).toBeFocused()
    await expect(fileTab(page, secondFile?.path ?? '')).toHaveAttribute('aria-selected', 'true')

    // 탭 패널 → 복사 버튼 → Space로 복사
    await page.keyboard.press('Tab')
    await expect(page.getByRole('tabpanel', { name: secondFile?.path ?? '' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(fileCopyButton(page, secondFile?.path ?? '')).toBeFocused()
    await page.keyboard.press('Space')

    await expect(page.getByText(`복사됨: ${secondFile?.path}`, { exact: true })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(secondFile?.content)
  })
})
