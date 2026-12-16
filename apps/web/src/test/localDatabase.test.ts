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

describe('isLocalDatabaseUrl — pg가 실제로 붙는 대상 (data.md §1)', () => {
  it.each([
    ['?host=로 원격 호스트를 가리키면', 'postgres://postgres:postgres@localhost:54329/dsg_dev?host=evil.example'],
    ['?host=로 유닉스 소켓을 가리키면', 'postgres://postgres:postgres@localhost:54329/dsg_dev?host=/tmp'],
    ['?hostaddr=로 주소를 정하면', 'postgres://postgres:postgres@localhost:54329/dsg_dev?hostaddr=203.0.113.7'],
    ['?port=로 포트를 바꾸면', 'postgres://postgres:postgres@localhost:54329/dsg_dev?port=5432'],
    ['호스트가 퍼센트 인코딩한 소켓 경로면', 'postgres://postgres:postgres@%2Ftmp/dsg_dev'],
    ['스킴이 postgres가 아니면', 'socket://postgres:postgres@localhost/tmp?db=dsg_dev'],
  ])('%s 로컬이 아니다', (_label, url) => {
    expect(isLocalDatabaseUrl(url)).toBe(false)
  })

  it('postgresql:// 스킴도 로컬 주소로 읽는다', () => {
    expect(isLocalDatabaseUrl('postgresql://postgres:postgres@localhost:54329/dsg_dev?sslmode=disable')).toBe(true)
  })
})

describe('assertLocalDatabaseUrl (data.md §1)', () => {
  it('원격 주소면 호스트만 담은 메시지로 던진다', () => {
    const url = 'postgres://someone:hunter2@db.project.supabase.co:5432/postgres'

    expect(() => assertLocalDatabaseUrl(url)).toThrow('로컬 DB만 사용합니다. 현재 호스트: db.project.supabase.co')
    expect(() => assertLocalDatabaseUrl(url)).not.toThrow(/hunter2/)
  })

  it('접속 대상을 바꾸는 쿼리가 있으면 그 사실만 담은 메시지로 던진다', () => {
    const url = 'postgres://someone:hunter2@localhost:54329/postgres?host=evil.example'

    expect(() => assertLocalDatabaseUrl(url)).toThrow('로컬 DB만 사용합니다. 현재 호스트: (접속 대상을 읽을 수 없음)')
    expect(() => assertLocalDatabaseUrl(url)).not.toThrow(/hunter2|evil/)
  })
})

describe('toDatabaseUrl', () => {
  it('같은 서버의 다른 DB 주소를 만든다', () => {
    const url = toDatabaseUrl('postgres://postgres:postgres@localhost:54329/postgres', 'dsg_test_ab12')

    expect(url).toBe('postgres://postgres:postgres@localhost:54329/dsg_test_ab12')
  })
})
