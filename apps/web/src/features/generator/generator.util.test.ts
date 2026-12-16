import { describe, expect, it } from 'vitest'

import { formatGenerationStatus, isGeneratorFieldName, toColorPickerValue, toHexInputValue } from './generator.util'

describe('toHexInputValue (WEB-01)', () => {
  it.each([
    [' 2563eb ', '#2563eb'],
    ['#2563EB', '#2563EB'],
    ['\t#abc\n', '#abc'],
    ['abc', '#abc'],
    ['   ', ''],
  ])('%j를 붙여 넣으면 %j가 된다', (pasted, expected) => {
    const value = toHexInputValue(pasted)

    expect(value).toBe(expected)
  })
})

describe('toColorPickerValue (WEB-01 색 선택기 동기화)', () => {
  it.each([
    ['#2563EB', '#2563eb'],
    ['#ABC', '#aabbcc'],
    ['#12345', null],
    ['2563eb', null],
  ])('hex 입력이 %j이면 색 선택기 값은 %j다', (value, expected) => {
    const pickerValue = toColorPickerValue(value)

    expect(pickerValue).toBe(expected)
  })
})

describe('formatGenerationStatus (WEB-02)', () => {
  it('검사 수와 pass 개수로 생성 완료 문구를 만든다', () => {
    const message = formatGenerationStatus(['pass', 'adjusted', 'pass', 'warn'])

    expect(message).toBe('생성 완료: 대비 검사 4개 중 2개 통과')
  })
})

describe('isGeneratorFieldName (FORM-08)', () => {
  it.each([
    ['brandColor', true],
    ['priceConvention', true],
    ['', false],
    ['unknown', false],
  ])('%j이면 %s다', (path, expected) => {
    const isField = isGeneratorFieldName(path)

    expect(isField).toBe(expected)
  })
})
