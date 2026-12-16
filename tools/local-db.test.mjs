import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { findPgBin, HOMEBREW_PG_BIN, main } from './local-db.mjs'

const BINARIES = ['initdb', 'pg_ctl', 'psql', 'createdb']
const existsIn = dirs => path => dirs.some(dir => BINARIES.some(name => path === join(dir, name)))

test('findPgBin: PG_BIN이 있으면 그것만 본다', () => {
  assert.equal(findPgBin({ env: { PG_BIN: '/custom/bin', PATH: '/usr/bin' }, exists: existsIn(['/custom/bin', '/usr/bin']) }), '/custom/bin')
  assert.equal(findPgBin({ env: { PG_BIN: '/missing', PATH: '/usr/bin' }, exists: existsIn(['/usr/bin']) }), null)
})

test('findPgBin: PATH → Homebrew 순서로 찾는다', () => {
  assert.equal(findPgBin({ env: { PATH: '/a:/b' }, exists: existsIn(['/b', HOMEBREW_PG_BIN]) }), '/b')
  assert.equal(findPgBin({ env: { PATH: '/a' }, exists: existsIn([HOMEBREW_PG_BIN]) }), HOMEBREW_PG_BIN)
  assert.equal(findPgBin({ env: { PATH: '/a' }, exists: () => false }), null)
})

function makeFakePgBin(pgCtlExitCode) {
  const bin = mkdtempSync(join(tmpdir(), 'pgbin-'))
  for (const name of BINARIES) {
    writeFileSync(join(bin, name), `#!/bin/sh\nexit ${name === 'pg_ctl' ? pgCtlExitCode : 0}\n`)
    chmodSync(join(bin, name), 0o755)
  }
  return bin
}

test('status: 멈춤이면 종료 코드 3, 떠 있으면 0 (스크립트에서 상태를 읽을 수 있게)', t => {
  const log = t.mock.method(console, 'log', () => {})
  const root = mkdtempSync(join(tmpdir(), 'pgroot-'))
  mkdirSync(join(root, '.harness/pg/data'), { recursive: true })
  assert.equal(main(['status'], { root, env: { PG_BIN: makeFakePgBin(3) } }), 3)
  assert.match(log.mock.calls.at(-1).arguments[0], /멈춤/)
  assert.equal(main(['status'], { root, env: { PG_BIN: makeFakePgBin(0) } }), 0)
  assert.match(log.mock.calls.at(-1).arguments[0], /실행 중/)
})
