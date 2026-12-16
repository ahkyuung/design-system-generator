import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import { handleFormat, isBiomeTarget, toRepoRelative } from '../src/format.ts'
import { makeTempRoot } from './helpers.ts'

const makeRootWithFakeBiome = (): string => {
  const root = makeTempRoot()
  mkdirSync(join(root, 'node_modules/.bin'), { recursive: true })
  const biome = join(root, 'node_modules/.bin/biome')
  writeFileSync(biome, '#!/bin/sh\necho "$@" >> biome-calls.txt\n')
  chmodSync(biome, 0o755)
  return root
}

describe('format', () => {
  it('isBiomeTarget: 확장자 대소문자와 관계없이 고르고, 그 밖은 뺀다', () => {
    for (const file of ['a.ts', 'b.TSX', 'c.mjs', 'd.json', 'e.css']) assert.ok(isBiomeTarget(file), file)
    for (const file of ['a.md', 'b.yml', 'Makefile', 'c.png']) assert.ok(!isBiomeTarget(file), file)
  })

  it('toRepoRelative: 저장소 밖과 루트 자신은 undefined', () => {
    assert.equal(toRepoRelative('/repo', '/repo/src/a.ts'), join('src', 'a.ts'))
    assert.equal(toRepoRelative('/repo', 'src/a.ts'), join('src', 'a.ts'))
    assert.equal(toRepoRelative('/repo', '/other/a.ts'), undefined)
    assert.equal(toRepoRelative('/repo', '/repo/../repo2/a.ts'), undefined)
    assert.equal(toRepoRelative('/repo', '/repo'), undefined)
  })

  it('handleFormat: 대상 파일이면 로컬 biome check --write를 부르고 결과를 기록한다', () => {
    const root = makeRootWithFakeBiome()
    writeFileSync(join(root, 'a.ts'), 'export const a = 1\n')
    assert.equal(handleFormat({ tool_input: { file_path: join(root, 'a.ts') } }, root), null)
    assert.match(readFileSync(join(root, 'biome-calls.txt'), 'utf8'), /^check --write .*a\.ts$/m)
    const log = JSON.parse(readFileSync(join(root, '.harness/logs/format.jsonl'), 'utf8').trim())
    assert.equal(log.file, 'a.ts')
    assert.equal(log.status, 0)
  })

  it('handleFormat: 대상 밖·저장소 밖·없는 파일·biome 없음은 아무것도 하지 않는다', () => {
    const root = makeRootWithFakeBiome()
    writeFileSync(join(root, 'a.md'), '# a\n')
    for (const filePath of [join(root, 'a.md'), '/elsewhere/a.ts', join(root, 'missing.ts')]) {
      assert.equal(handleFormat({ tool_input: { file_path: filePath } }, root), null)
    }
    assert.equal(handleFormat({ tool_input: {} }, root), null)
    assert.equal(handleFormat(null, root), null)
    assert.ok(!existsSync(join(root, 'biome-calls.txt')))

    const noBiome = makeTempRoot()
    writeFileSync(join(noBiome, 'a.ts'), 'x\n')
    assert.equal(handleFormat({ tool_input: { file_path: join(noBiome, 'a.ts') } }, noBiome), null)
    assert.ok(!existsSync(join(noBiome, '.harness/logs/format.jsonl')))
  })
})
