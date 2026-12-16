import { createDesignSystemId, isDesignSystemId, normalizeInput } from '@dsg/core'

import { describe, expect, it } from 'vitest'

import { sha256Hex } from './hash'

const webCryptoSha256Hex = async (text: string) => {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

const FINANCE_KR_INPUT = normalizeInput({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' })

describe('sha256Hex (SRV-10, API-02)', () => {
  it('SHA-256 표준 시험값과 같다', async () => {
    const digest = await sha256Hex('abc')

    // FIPS 180-2 부록 B.1의 "abc" 시험값
    expect(digest).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('Node crypto와 Web Crypto가 한글이 섞인 문자열에도 같은 값을 낸다', async () => {
    const text = '{"name":"acme-bank"}|1 한글'

    const digest = await sha256Hex(text)

    expect(digest).toBe(await webCryptoSha256Hex(text))
  })
})

describe('createDesignSystemId + sha256Hex (API-02)', () => {
  it('ID는 16자 16진수 소문자다', async () => {
    const id = await createDesignSystemId(FINANCE_KR_INPUT, sha256Hex)

    expect(id).toHaveLength(16)
    expect(isDesignSystemId(id)).toBe(true)
  })

  it('정렬된 JSON + "|" + 생성기 주 버전의 SHA-256 앞 16자다', async () => {
    const expected = (await sha256Hex('{"brandColor":"#2563eb","domain":"finance","name":"acme-bank","priceConvention":"kr","radius":"md"}|1')).slice(
      0,
      16
    )

    const id = await createDesignSystemId(FINANCE_KR_INPUT, sha256Hex)

    expect(id).toBe(expected)
  })

  it('키 순서만 다른 입력이면 같은 ID다 (P-02)', async () => {
    const reordered = normalizeInput({ priceConvention: 'kr', radius: 'md', domain: 'finance', name: 'acme-bank', brandColor: '#2563EB' })

    const id = await createDesignSystemId(reordered, sha256Hex)

    expect(id).toBe(await createDesignSystemId(FINANCE_KR_INPUT, sha256Hex))
  })

  it('Node crypto와 Web Crypto로 만든 ID가 같다', async () => {
    const id = await createDesignSystemId(FINANCE_KR_INPUT, sha256Hex)

    expect(await createDesignSystemId(FINANCE_KR_INPUT, webCryptoSha256Hex)).toBe(id)
  })

  it('입력이 다르면 ID가 다르다', async () => {
    const other = normalizeInput({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'global' })

    const id = await createDesignSystemId(other, sha256Hex)

    expect(id).not.toBe(await createDesignSystemId(FINANCE_KR_INPUT, sha256Hex))
  })
})
