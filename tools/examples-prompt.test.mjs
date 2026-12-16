// 사람이 예시 프롬프트 문서를 통째로 복사해 두 세션에 붙이므로, 스펙 인용문의 본문과 바이트 단위로 같아야 함 (DEMO-01)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SPEC_PATH = 'agents/guides/domain/demo.md'
const PROMPT_PATH = 'examples/prompt.md'

function extractSpecPrompt(markdown) {
  const lines = markdown.split('\n')
  const start = lines.findIndex(line => line.startsWith('## DEMO-01'))
  assert.notEqual(start, -1, 'DEMO-01 절이 없습니다')
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '))
  const section = lines.slice(start + 1, end === -1 ? undefined : end)
  const quote = section.filter(line => line.startsWith('>')).map(line => line.replace(/^> ?/, ''))
  assert.ok(quote.length > 0, 'DEMO-01 인용문이 없습니다')
  return `${quote.join('\n')}\n`
}

test('examples/prompt.md가 DEMO-01 인용문 본문과 바이트 단위로 같다', () => {
  const expected = Buffer.from(extractSpecPrompt(readFileSync(join(REPO_ROOT, SPEC_PATH), 'utf8')), 'utf8')
  const actual = readFileSync(join(REPO_ROOT, PROMPT_PATH))
  assert.ok(actual.equals(expected), `${PROMPT_PATH}가 ${SPEC_PATH} DEMO-01 인용문과 다릅니다`)
})

test('인용문 추출: 빈 인용 줄은 빈 줄이 되고 다음 절은 섞이지 않는다', () => {
  const markdown = [
    '## DEMO-01. 프롬프트',
    '',
    '설명',
    '',
    '> 첫 줄',
    '> 둘째 줄',
    '>',
    '> 끝 줄',
    '',
    '뒤 설명',
    '',
    '## DEMO-02',
    '> 다른 절',
  ].join('\n')
  assert.equal(extractSpecPrompt(markdown), '첫 줄\n둘째 줄\n\n끝 줄\n')
})
