import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { handleAgentTool, MODEL_ID_INSTRUCTION, pickModel, routeAgentInput } from '../src/agent-route.ts'
import type { ILastJudgement } from '../src/lib/state.ts'
import { saveLastJudgement } from '../src/lib/state.ts'
import { makeTempRoot } from './helpers.ts'

const JEV_OPUS: ILastJudgement = {
  mode: 'jev',
  sessionId: 's1',
  judgement: { kind: 'feature', complexity: 'complex', model: 'opus', effort: 'high', confidence: 0.8 },
  at: '2026-12-17T00:00:00.000Z',
}

describe('agent-route: model 채우기', () => {
  it('판정이 없거나 claude 모드면 sonnet', () => {
    assert.equal(pickModel(null), 'sonnet')
    assert.equal(pickModel({ mode: 'claude', at: 'x' }), 'sonnet')
  })

  it('같은 세션의 jev 판정이면 그 model, 다른 세션이면 sonnet', () => {
    assert.equal(pickModel(JEV_OPUS, 's1'), 'opus')
    assert.equal(pickModel(JEV_OPUS, 's2'), 'sonnet')
  })

  it('model이 없으면 채우고 나머지 필드는 보존한다', () => {
    const result = routeAgentInput({ description: 'd', prompt: 'p', subagent_type: 'general-purpose' }, JEV_OPUS, 's1')
    assert.deepEqual(result?.updatedInput, {
      description: 'd',
      prompt: `p\n\n${MODEL_ID_INSTRUCTION}`,
      subagent_type: 'general-purpose',
      model: 'opus',
    })
  })

  it('model이 있으면 건드리지 않는다', () => {
    const result = routeAgentInput({ prompt: '보고 첫 줄에 실제 모델 ID', model: 'haiku' }, JEV_OPUS, 's1')
    assert.equal(result, null)
  })

  it('fork에는 model을 넣지 않는다', () => {
    const result = routeAgentInput({ prompt: 'First line: exact model ID', subagent_type: 'fork' }, JEV_OPUS, 's1')
    assert.equal(result, null)
  })
})

describe('agent-route: effort 상한', () => {
  it('opus + xhigh/max → high', () => {
    for (const effort of ['xhigh', 'max']) {
      const result = routeAgentInput({ prompt: 'model ID', model: 'opus', effort }, null)
      assert.equal(result?.updatedInput.effort, 'high')
    }
  })

  it('opus + high, sonnet + max는 그대로', () => {
    assert.equal(routeAgentInput({ prompt: 'model ID', model: 'opus', effort: 'high' }, null), null)
    assert.equal(routeAgentInput({ prompt: 'model ID', model: 'sonnet', effort: 'max' }, null), null)
  })

  it('채운 model이 opus면 상한도 적용한다', () => {
    const result = routeAgentInput({ prompt: 'model ID', effort: 'max' }, JEV_OPUS, 's1')
    assert.equal(result?.updatedInput.model, 'opus')
    assert.equal(result?.updatedInput.effort, 'high')
  })
})

describe('agent-route: 훅 출력', () => {
  it('updatedInput만 내고 permissionDecision은 내지 않는다', () => {
    const root = makeTempRoot()
    saveLastJudgement(root, JEV_OPUS)
    const output = handleAgentTool({ session_id: 's1', tool_name: 'Agent', tool_input: { prompt: '조사', description: 'd' } }, root)
    const specific = output?.hookSpecificOutput as Record<string, unknown>
    assert.equal(specific.hookEventName, 'PreToolUse')
    assert.equal('permissionDecision' in specific, false)
    assert.equal((specific.updatedInput as Record<string, unknown>).model, 'opus')
  })

  it('tool_input이 없으면 출력 없음', () => {
    assert.equal(handleAgentTool({ tool_name: 'Agent' }, makeTempRoot()), null)
    assert.equal(handleAgentTool(null, makeTempRoot()), null)
  })
})
