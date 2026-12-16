import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { extractRefs, ignorable, run } from './doc-links.mjs'

test('extractRefs: 링크와 백틱 경로, 코드 펜스 안은 제외', () => {
  const refs = extractRefs('see [a](b.md#x) and `agents/x.md` and `src/y`\n```\n[z](nope.md)\n```\n')
  assert.deepEqual(
    refs.map(r => r.target),
    ['b.md#x', 'agents/x.md']
  )
})

test('ignorable: URL, 글롭, 플레이스홀더', () => {
  for (const t of ['https://a.b', 'mailto:a@b', '#top', 'agents/*.md', 'tools/<name>.mjs']) assert.ok(ignorable(t), t)
  assert.ok(!ignorable('agents/a.md'))
})

test('run: 누락 보고', () => {
  const root = mkdtempSync(join(tmpdir(), 'dl-'))
  mkdirSync(join(root, 'agents'))
  writeFileSync(join(root, 'agents/ok.md'), '# ok\n')
  writeFileSync(join(root, 'README.md'), '[ok](agents/ok.md) `agents/ok.md` [bad](agents/gone.md#a) `tools/gone.mjs`\n')
  const r = run([], root)
  assert.equal(r.code, 1)
  assert.match(r.out, /README\.md:1: 없는 경로 agents\/gone\.md#a/)
  assert.match(r.out, /tools\/gone\.mjs/)
  assert.ok(!r.out.includes('agents/ok.md'))
})

test('extractRefs: 백틱 4개 펜스 안의 ``` 줄은 펜스를 닫지 않는다', () => {
  const refs = extractRefs('````md\n```\n[in](inside.md)\n```\n````\n[out](after.md)\n')
  assert.deepEqual(
    refs.map(r => r.target),
    ['after.md']
  )
})

test('extractRefs: ~~~ 펜스 안은 제외하고, 닫힌 뒤의 링크는 검사한다', () => {
  const refs = extractRefs('~~~\n[in](inside.md)\n```\n~~~\n[out](after.md)\n')
  assert.deepEqual(
    refs.map(r => r.target),
    ['after.md']
  )
})

test('extractRefs: 참조형 링크 정의, 꺾쇠 주소, 주소 안 괄호', () => {
  const refs = extractRefs('[a][ref] [b](<my file.md>) [c](docs/a(1).md "t")\n\n[ref]: agents/ref.md "제목"\n')
  assert.deepEqual(
    refs.map(r => r.target),
    ['my file.md', 'docs/a(1).md', 'agents/ref.md']
  )
})

test('run: 실제 파일 이름과 대소문자가 다르면 누락, %20은 디코딩해 찾는다', () => {
  const root = mkdtempSync(join(tmpdir(), 'dl-'))
  mkdirSync(join(root, 'agents'))
  writeFileSync(join(root, 'agents/Guide.md'), '# g\n')
  writeFileSync(join(root, 'agents/my file.md'), '# s\n')
  writeFileSync(join(root, 'README.md'), '[case](agents/guide.md) [ok](agents/Guide.md) [space](agents/my%20file.md)\n')
  const r = run([], root)
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /README\.md:1: 없는 경로 agents\/guide\.md/)
  assert.ok(!r.out.includes('agents/Guide.md'), r.out)
  assert.ok(!r.out.includes('my%20file'), r.out)
})

test('run: git 저장소의 한글 이름 문서도 검사한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'dl-'))
  execFileSync('git', ['init', '-q'], { cwd: root })
  writeFileSync(join(root, '안내.md'), '[bad](gone.md)\n')
  const r = run([], root)
  assert.equal(r.code, 1, r.out)
  assert.match(r.out, /안내\.md:1: 없는 경로 gone\.md/)
})
