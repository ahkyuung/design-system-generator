import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { isBinary, parseTerms, run, scanText } from './name-guard.mjs'

const SECRET = 'zebracorp'

test('parseTerms: 주석·빈 줄 무시, re: 와 부분 문자열', () => {
  const rules = parseTerms(`# 주석\n\n${SECRET}\nre:^foo\\d+$\n`)
  assert.deepEqual(
    rules.map(r => r.line),
    [3, 4]
  )
  assert.ok(rules[0].test(`x ${SECRET.toUpperCase()} y`))
  assert.ok(rules[1].test('FOO12'))
  assert.ok(!rules[1].test('foo12x'))
})

test('scanText: 줄 번호와 규칙 번호만 반환', () => {
  const hits = scanText(`a\nb ${SECRET}\n`, parseTerms(SECRET))
  assert.deepEqual(hits, [{ line: 2, rule: 1 }])
})

test('isBinary', () => {
  assert.ok(isBinary(Buffer.from([1, 0, 2])))
  assert.ok(!isBinary(Buffer.from('text')))
})

test('run: 목록 없으면 경고 후 0, 있으면 단어를 출력하지 않고 1', () => {
  const root = mkdtempSync(join(tmpdir(), 'ng-'))
  const sh = (...a) => execFileSync('git', a, { cwd: root })
  sh('init', '-q')
  writeFileSync(join(root, 'a.txt'), `hello ${SECRET}\n`)
  writeFileSync(join(root, `${SECRET}-path.txt`), 'clean\n')
  const saved = process.env.FORBIDDEN_TERMS
  delete process.env.FORBIDDEN_TERMS
  try {
    assert.equal(run([], root).code, 0)
    mkdirSync(join(root, '.harness'))
    writeFileSync(join(root, '.harness/forbidden-terms.local'), `# 목록\n${SECRET}\n`)
    const r = run([], root)
    assert.equal(r.code, 1)
    assert.match(r.out, /a\.txt:1: \[term hidden #2\]/)
    assert.match(r.out, /경로/)
    assert.ok(!r.out.includes('hello'))
    assert.ok(!r.out.replace(`${SECRET}-path.txt`, '').toLowerCase().includes(SECRET))
    assert.equal(run(['--bogus'], root).code, 2)
  } finally {
    if (saved !== undefined) process.env.FORBIDDEN_TERMS = saved
  }
})
