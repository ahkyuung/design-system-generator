import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import { findJevKey, parseDotenv } from '../src/lib/env.ts'
import { makeTempRoot } from './helpers.ts'

describe('env: JEV_API_KEY 찾는 순서', () => {
  it('셸 환경변수가 .env.local보다 먼저다', () => {
    const root = makeTempRoot()
    writeFileSync(join(root, '.env.local'), 'JEV_API_KEY=from-file\n')
    assert.deepEqual(findJevKey(root, { JEV_API_KEY: 'from-env' }), { key: 'from-env', source: 'env' })
  })

  it('환경변수가 없으면 .env.local', () => {
    const root = makeTempRoot()
    writeFileSync(join(root, '.env.local'), '# vercel\nOTHER=1\nexport JEV_API_KEY="from-file" # comment\n')
    assert.deepEqual(findJevKey(root, {}), { key: 'from-file', source: 'env-file' })
  })

  it('빈 환경변수는 없는 것으로 본다', () => {
    const root = makeTempRoot()
    writeFileSync(join(root, '.env.local'), 'JEV_API_KEY=from-file\n')
    assert.equal(findJevKey(root, { JEV_API_KEY: '  ' }).source, 'env-file')
  })

  it('둘 다 없으면 none', () => {
    const root = makeTempRoot()
    assert.deepEqual(findJevKey(root, {}), { source: 'none' })
    writeFileSync(join(root, '.env.local'), 'JEV_API_KEY=\n')
    assert.deepEqual(findJevKey(root, {}), { source: 'none' })
  })

  it('dotenv 파싱: 따옴표, 주석, export', () => {
    assert.deepEqual(parseDotenv('A=1\n# x\nexport B=\'two words\'\nC=3 # tail\nbad line\nD="x#y"'), { A: '1', B: 'two words', C: '3', D: 'x#y' })
  })
})
