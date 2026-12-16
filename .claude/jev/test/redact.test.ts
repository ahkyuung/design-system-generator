import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { redactSecrets } from '../src/lib/redact.ts'

// 아래 값은 모두 형식만 맞춘 가짜임. 저장소 비밀 검사에 걸리지 않게 접두사를 나눠 씀
const fake = (...parts: string[]): string => parts.join('')
const SK = fake('sk-', 'ant-api03-AbCdEfGhIjKlMnOpQrStUv')
const GHP = fake('ghp', '_1234567890abcdefghijABCDEFGHIJ1234')
const PAT = fake('github', '_pat_11ABCDEFG0123456789_abcdefghijklmnopqrstuvwxyz')
const AWS = fake('AKIA', 'IOSFODNN7EXAMPLE')
const JWT = fake('eyJ', 'hbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJlX3BhcnQ')
const PEM_BEGIN = fake('-----BEGIN ', 'PRIVATE KEY-----')
const PEM_END = fake('-----END ', 'PRIVATE KEY-----')
const SECRET_CASES = [
  {
    name: '연결 문자열 사용자정보',
    text: '접속은 postgres://admin:hunter2pass@db.example.com:5432/app 로 한다',
    secrets: ['admin', 'hunter2pass'],
    kind: '접속정보',
  },
  { name: '사용자만 있는 주소', text: 'git clone https://tok3nvalue@github.com/a/b.git', secrets: ['tok3nvalue'], kind: '접속정보' },
  {
    name: 'Bearer',
    text: 'curl -H "Authorization: Bearer abcDEF123.ghi-jkl_mno" https://api.example.com',
    secrets: ['abcDEF123.ghi-jkl_mno'],
    kind: '토큰',
  },
  { name: 'sk- 키', text: `키는 ${SK} 이다`, secrets: [SK.slice(3)], kind: '토큰' },
  { name: 'ghp_ 토큰', text: `GH ${GHP} 사용`, secrets: [GHP], kind: '토큰' },
  { name: 'github_pat_ 토큰', text: PAT, secrets: [PAT.slice(11)], kind: '토큰' },
  { name: 'AWS 접근 키', text: `aws key ${AWS} 확인`, secrets: [AWS], kind: 'AWS키' },
  { name: 'JWT', text: `token ${JWT} 끝`, secrets: JWT.split('.'), kind: 'JWT' },
  {
    name: 'PEM 블록',
    text: `아래 키\n${PEM_BEGIN}\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\nabcdefgh\n${PEM_END}\n끝`,
    secrets: ['MIIEvQIBADANBgkqhkiG9w0BAQEFAASC', 'abcdefgh'],
    kind: 'PEM',
  },
  { name: 'PEM 시작만 있음', text: `${PEM_BEGIN}\nb3BlbnNzaC1rZXktdjEAAAA`, secrets: ['b3BlbnNzaC1rZXktdjEAAAA'], kind: 'PEM' },
  { name: 'KEY= 줄', text: 'JEV_API_KEY=plainvalue123\n다음 줄', secrets: ['plainvalue123'], kind: '값' },
  { name: 'TOKEN= 따옴표', text: 'export GITHUB_TOKEN="quoted value 1"', secrets: ['quoted value 1'], kind: '값' },
  { name: 'SECRET= 소문자', text: 'client_secret=s3cr3t-v4lue', secrets: ['s3cr3t-v4lue'], kind: '값' },
  { name: 'PASSWORD=', text: 'DB_PASSWORD = pa55word!', secrets: ['pa55word!'], kind: '값' },
] as const

describe('redactSecrets', () => {
  for (const { name, text, secrets, kind } of SECRET_CASES) {
    it(`${name} → 원래 값이 남지 않고 [가림:${kind}]만 남는다`, () => {
      const redacted = redactSecrets(text)
      for (const secret of secrets) assert.ok(!redacted.includes(secret), `${secret} 이(가) 남음: ${redacted}`)
      assert.ok(redacted.includes(`[가림:${kind}]`), redacted)
    })
  }

  it('여러 비밀이 섞여도 모두 가린다', () => {
    const text = SECRET_CASES.map(item => item.text).join('\n')
    const redacted = redactSecrets(text)
    for (const { secrets } of SECRET_CASES) for (const secret of secrets) assert.ok(!redacted.includes(secret), secret)
  })

  it('일반 문장은 그대로 둔다', () => {
    const plain = [
      '팔레트 생성 로직에 무채색 입력 처리를 추가해줘',
      'https://github.com/acme/repo/pull/12 리뷰 반영',
      'JEV_API_KEY가 없으면 기준표만 주입한다',
      'sk-learn 대신 직접 구현한다, task-key 이름 정리',
      'DATABASE_URL은 localhost:54329를 쓴다',
      '`yarn add zod` 하지 말고 이유를 적어',
      'BEGIN 블록과 END 블록을 맞춰라',
    ].join('\n')
    assert.equal(redactSecrets(plain), plain)
  })
})
