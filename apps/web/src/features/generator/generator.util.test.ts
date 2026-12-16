import { describe, expect, it } from 'vitest'

import {
  formatGenerationStatus,
  isGeneratorFieldName,
  toColorPickerValue,
  toCreateRequestBody,
  toFormValues,
  toHexInputValue,
} from './generator.util'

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
  it('리포트 요약과 같은 형식(통과·보정·경고·실패)으로 생성 완료 문구를 만든다', () => {
    const message = formatGenerationStatus(['pass', 'adjusted', 'pass', 'warn', 'adjusted'])

    expect(message).toBe('생성 완료: 대비 검사 5개 중 2 통과, 2 보정, 1 경고, 0 실패')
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

describe('toFormValues (WEB-02 공유 주소의 입력 폼)', () => {
  it('금융 입력은 그대로 폼 값이 된다', () => {
    const values = toFormValues({ brandColor: '#facc15', name: 'acme-bank', domain: 'finance', priceConvention: 'global', radius: 'sm' })

    expect(values).toEqual({ brandColor: '#facc15', name: 'acme-bank', domain: 'finance', priceConvention: 'global', radius: 'sm' })
  })

  it('가격 관례가 없는 일반 입력은 폼의 가격 관례를 기본값(한국)으로 채운다 (E2E-GEN-04)', () => {
    const values = toFormValues({ brandColor: '#2563eb', name: 'acme-shop', domain: 'general', radius: 'none' })

    expect(values).toEqual({ brandColor: '#2563eb', name: 'acme-shop', domain: 'general', priceConvention: 'kr', radius: 'none' })
  })
})

describe('toCreateRequestBody (WEB-02)', () => {
  it('일반 도메인이면 화면에 없는 가격 관례를 요청에서 뺀다', () => {
    const body = toCreateRequestBody({ brandColor: '#2563eb', name: 'acme-shop', domain: 'general', priceConvention: 'global', radius: 'md' })

    expect(body).toEqual({ brandColor: '#2563eb', name: 'acme-shop', domain: 'general', radius: 'md' })
  })

  it('금융 도메인이면 고른 값을 그대로 보낸다', () => {
    const values = { brandColor: '#facc15', name: 'acme-bank', domain: 'finance', priceConvention: 'global', radius: 'lg' } as const

    expect(toCreateRequestBody(values)).toEqual(values)
  })
})
