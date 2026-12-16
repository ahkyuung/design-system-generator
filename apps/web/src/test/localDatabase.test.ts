import { describe, expect, it } from 'vitest'

import { assertLocalDatabaseUrl, isLocalDatabaseUrl, toDatabaseUrl } from './localDatabase'

describe('isLocalDatabaseUrl (data.md §1)', () => {
  it.each([
    ['postgres://postgres:postgres@localhost:54329/dsg_dev', true],
    ['postgres://postgres:postgres@127.0.0.1:54329/dsg_dev', true],
    ['postgres://postgres:postgres@[::1]:54329/dsg_dev', true],
    ['postgres://user:pw@db.project.supabase.co:5432/postgres', false],
    ['postgres://user:pw@localhost.evil.example:5432/postgres', false],
    ['not a url', false],
  ])('%s이면 %s다', (url, expected) => {
    expect(isLocalDatabaseUrl(url)).toBe(expected)
  })
})

describe('assertLocalDatabaseUrl (data.md §1)', () => {
  it('원격 주소면 호스트만 담은 메시지로 던진다', () => {
    const url = 'postgres://someone:hunter2@db.project.supabase.co:5432/postgres'

    expect(() => assertLocalDatabaseUrl(url)).toThrow('로컬 DB만 사용합니다. 현재 호스트: db.project.supabase.co')
    expect(() => assertLocalDatabaseUrl(url)).not.toThrow(/hunter2/)
  })
})

describe('toDatabaseUrl', () => {
  it('같은 서버의 다른 DB 주소를 만든다', () => {
    const url = toDatabaseUrl('postgres://postgres:postgres@localhost:54329/postgres', 'dsg_test_ab12')

    expect(url).toBe('postgres://postgres:postgres@localhost:54329/dsg_test_ab12')
  })
})
