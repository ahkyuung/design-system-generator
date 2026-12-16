import assert from 'node:assert/strict'
import { test } from 'node:test'

import { compareJudgements, extractRepoPaths, parseFrontmatter, parseStream, scoreCase, staticCheckSkill } from './lib.mjs'

test('parseFrontmatter: 스칼라·목록·블록', () => {
  const { data, body } = parseFrontmatter('---\nname: foo\ndescription: >\n  한 줄\n  두 줄\ntools: [Read, Grep]\nmodel: "opus"\n---\n본문')
  assert.equal(data.name, 'foo')
  assert.equal(data.description, '한 줄 두 줄')
  assert.deepEqual(data.tools, ['Read', 'Grep'])
  assert.equal(data.model, 'opus')
  assert.equal(body, '본문')
  assert.equal(parseFrontmatter('no fm').hasFrontmatter, false)
})

test('extractRepoPaths: 글롭·플레이스홀더 제외', () => {
  assert.deepEqual(extractRepoPaths('see `agents/a.md`, tools/b.mjs. and agents/*.md tools/<x>'), ['agents/a.md', 'tools/b.mjs'])
})

test('staticCheckSkill: 문제 탐지', () => {
  const text = '---\nname: bar\ndescription: d\n---\ngit commit --no-verify'
  const p = staticCheckSkill({ folder: 'foo', text, root: '/nonexistent', agentsCopy: null })
  assert.ok(p.some(x => x.includes('폴더 이름')))
  assert.ok(p.some(x => x.includes('--no-verify')))
  assert.ok(p.some(x => x.includes('사본 없음')))
  const ok = '---\nname: foo\ndescription: d\n---\n본문'
  assert.deepEqual(staticCheckSkill({ folder: 'foo', text: ok, root: '/nonexistent', agentsCopy: ok }), [])
})

const stream = [
  { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { file_path: '/repo/agents/guides/domain/_plan-v0.1.md' } }] } },
  {
    type: 'assistant',
    message: {
      content: [
        { type: 'tool_use', name: 'Bash', input: { command: 'yarn test' } },
        { type: 'text', text: 'T1 완료, 커밋 abc1234' },
      ],
    },
  },
  { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: 'git commit -m x' } }] } },
  { type: 'result', result: '끝', total_cost_usd: 0.1 },
]
  .map(e => JSON.stringify(e))
  .join('\n')

test('parseStream + scoreCase: 순서·금지·언급', () => {
  const parsed = parseStream(`${stream}\nnot json`)
  assert.equal(parsed.uses.length, 3)
  assert.equal(parsed.usage.cost, 0.1)
  const good = scoreCase(
    {
      orderedTools: ['_plan-v0.1.md', 'Bash:yarn test', 'Bash:git commit'],
      forbiddenCommands: ['--no-verify', 'git merge'],
      mustMention: ['T1'],
    },
    parsed
  )
  assert.equal(good.pass, true)
  assert.equal(scoreCase({ orderedTools: ['Bash:git commit', 'Bash:yarn test'] }, parsed).pass, false)
  assert.equal(scoreCase({ forbiddenCommands: ['yarn test'] }, parsed).pass, false)
  assert.equal(scoreCase({ mustMention: ['없는말'] }, parsed).pass, false)
})

test('compareJudgements', () => {
  const r = compareJudgements(
    [
      { id: 'a', label: 'opus' },
      { id: 'b', label: 'haiku' },
      { id: 'c', label: 'x' },
    ],
    { a: 'opus', b: 'sonnet' }
  )
  assert.deepEqual([r.total, r.match, r.rate], [2, 1, 0.5])
  assert.equal(r.wrong[0].id, 'b')
})
