import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { judgeWithClaude } from '../src/judge/claude.ts'
import { buildRubricText, KIND_HINTS, RUBRIC_HEADER, recommendFor, TASK_KINDS } from '../src/judge/rubric.ts'

describe('rubric', () => {
  it('기준표는 헤더, 작업 종류 10개, 기준 4가지, 상한을 담는다', () => {
    const text = buildRubricText()
    const lines = text.split('\n')
    assert.equal(lines[0], RUBRIC_HEADER)
    assert.match(text, /feature \| bugfix \| refactor \| test \| e2e \| docs \| harness \| deps \| question \| other/)
    assert.equal(lines.filter(line => /^ {2}[1-4]\. /.test(line)).length, 4)
    assert.match(text, /opus effort high/)
    assert.match(text, /xhigh·max 금지/)
    assert.match(text, /orchestration\.md/)
    assert.ok(lines.length <= 12, '기준표는 짧게 유지한다')
  })

  it('claude 판정기는 기준표를 그대로 돌려준다', () => {
    assert.equal(judgeWithClaude(), buildRubricText())
  })

  it('복잡도·종류 → 권장 모델', () => {
    assert.deepEqual(recommendFor('feature', 'complex'), { model: 'opus', effort: 'high' })
    assert.deepEqual(recommendFor('feature', 'simple'), { model: 'sonnet', effort: 'medium' })
    assert.deepEqual(recommendFor('question', 'simple'), { model: 'haiku', effort: 'low' })
    assert.deepEqual(recommendFor('question', 'complex'), { model: 'opus', effort: 'high' })
  })

  it('모든 작업 종류에 AGENTS.md 행 힌트가 있다', () => {
    for (const kind of TASK_KINDS) assert.ok(KIND_HINTS[kind].row.length > 0, kind)
    assert.deepEqual(KIND_HINTS.deps.docs, ['agents/sensors/environment/dependencies.md'])
  })
})
