import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'

import { findPgBin, HOMEBREW_PG_BIN } from './local-db.mjs'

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
