import { GENERATOR_MAJOR, generate, normalizeInput } from '@dsg/core'

import { describe, expect, it } from 'vitest'

import { saveDesignSystem } from '@/server/repositories/designSystemRepository'
import { createForTest } from '@/test/integration/designSystemRoutes'

import { loadDesignSystemPageData } from './designSystemService'

describe('loadDesignSystemPageData (WEB-02, API-04)', () => {
  it('지금 주 버전으로 저장된 id면 결과를 다시 만들어 돌려준다', async () => {
    const created = await createForTest({ brandColor: '#be123c', name: 'it-page-current', domain: 'finance', priceConvention: 'global' })

    const data = await loadDesignSystemPageData(created.id)

    expect(data).toEqual({ isOutdated: false, designSystem: { id: created.id, result: generate(created.input) } })
  })

  it('이전 주 버전으로 저장된 id면 결과 대신 저장된 입력과 409 안내 문구를 돌려준다', async () => {
    const id = '00000000000000cc'
    const input = normalizeInput({ brandColor: '#222222', name: 'it-page-old', domain: 'finance', priceConvention: 'global', radius: 'sm' })
    await saveDesignSystem({ id, input, generatorMajor: GENERATOR_MAJOR - 1 })

    const data = await loadDesignSystemPageData(id)

    expect(data).toEqual({
      isOutdated: true,
      input,
      generatorMajor: GENERATOR_MAJOR - 1,
      message: '이 디자인 시스템은 이전 생성기 버전으로 만들어졌습니다. 같은 입력으로 다시 생성하세요',
    })
  })

  it('없는 id면 null이다', async () => {
    expect(await loadDesignSystemPageData('dddddddddddddddd')).toBeNull()
  })
})
