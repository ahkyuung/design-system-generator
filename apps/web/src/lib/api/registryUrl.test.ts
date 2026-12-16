import { describe, expect, it } from 'vitest'

import { normalizeSiteUrl, toRegistryBaseUrl } from './registryUrl'

describe('normalizeSiteUrl (API-05, WEB-06)', () => {
  it.each([
    ['https://dsg.example', 'https://dsg.example'],
    ['https://dsg.example/', 'https://dsg.example'],
    ['https://dsg.example//', 'https://dsg.example'],
    ['HTTPS://DSG.Example', 'https://dsg.example'],
    ['http://localhost:3100/', 'http://localhost:3100'],
    ['https://dsg.example/app/', 'https://dsg.example/app'],
  ])('%j는 %j로 정리한다', (siteUrl, expected) => {
    expect(normalizeSiteUrl(siteUrl)).toBe(expected)
  })

  it.each([
    ['쿼리가 있으면', 'https://dsg.example/?ref=1'],
    ['해시가 있으면', 'https://dsg.example/#x'],
    ['사용자 정보가 있으면', 'https://user:secret@dsg.example'],
    ['http(s)가 아니면', 'javascript:alert(1)'],
    ['URL이 아니면', 'dsg.example'],
  ])('%s 사용자가 복사하는 설치 명령에 들어가지 않게 null이다', (_label, siteUrl) => {
    expect(normalizeSiteUrl(siteUrl)).toBeNull()
  })
})

describe('toRegistryBaseUrl (API-05)', () => {
  it('정리한 사이트 주소 뒤에 /registry/<id>를 붙인다', () => {
    expect(toRegistryBaseUrl('https://dsg.example/', '0123456789abcdef')).toBe('https://dsg.example/registry/0123456789abcdef')
  })

  it('정리할 수 없는 사이트 주소면 던진다', () => {
    expect(() => toRegistryBaseUrl('https://dsg.example/?ref=1', '0123456789abcdef')).toThrow('사이트 주소 형식이 아닙니다')
  })
})
