import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import type { TManager } from '../src/dependency-gate.ts'
import { AUDIT_FAILED, DENY_REASON, evaluateCommand, handleBashTool, parseInstallCommands, parsePackageSpec } from '../src/dependency-gate.ts'
import { createFakeFetch, loadFixture, makeTempRoot, NO_NETWORK } from './helpers.ts'

interface IExpected {
  manager: TManager
  packages?: string[]
  components?: string[]
}

const summarize = (command: string): IExpected[] =>
  parseInstallCommands(command).map(item => ({
    manager: item.manager,
    packages: item.packages.map(spec => (spec.name ? `${spec.name}${spec.version ? `@${spec.version}` : ''}` : `raw:${spec.raw}`)),
    components: item.components,
  }))

const PARSE_TABLE: [string, IExpected[]][] = [
  ['yarn test', []],
  ['yarn', []],
  ['yarn install --immutable', []],
  ['yarn lint && yarn typecheck', []],
  ['yarn npm audit --all --recursive', []],
  ['npm run build', []],
  ['npm test', []],
  ['echo npm install', []],
  ['git commit -m "yarn add 금지"', []],
  ['yarn add lodash', [{ manager: 'yarn', packages: ['lodash'] }]],
  ['yarn add -D @biomejs/biome@2.3.11', [{ manager: 'yarn', packages: ['@biomejs/biome@2.3.11'] }]],
  ['yarn add react@19.0.0 react-dom@^19', [{ manager: 'yarn', packages: ['react@19.0.0', 'react-dom@^19'] }]],
  ['yarn up typescript', [{ manager: 'yarn', packages: ['typescript'] }]],
  ['yarn workspace @dsg/web add zod@3.25.0', [{ manager: 'yarn', packages: ['zod@3.25.0'] }]],
  ['cd apps/web && yarn add clsx', [{ manager: 'yarn', packages: ['clsx'] }]],
  ['CI=1 yarn add ./local-pkg', [{ manager: 'yarn', packages: ['raw:./local-pkg'] }]],
  ['yarn add my-alias@npm:lodash@4.17.21', [{ manager: 'yarn', packages: ['lodash@4.17.21'] }]],
  ['yarn dlx create-next-app@latest my-app --ts', [{ manager: 'yarn', packages: ['create-next-app@latest'] }]],
  ['npx shadcn@latest add button', [{ manager: 'npx', packages: ['shadcn@latest'], components: ['button'] }]],
  ['npx -y prettier --check .', [{ manager: 'npx', packages: ['prettier'] }]],
  ['npx -p @playwright/test playwright install', [{ manager: 'npx', packages: ['@playwright/test'] }]],
  ['shadcn add card dialog', [{ manager: 'shadcn', packages: [], components: ['card', 'dialog'] }]],
  ['yarn shadcn add tabs', [{ manager: 'shadcn', packages: [], components: ['tabs'] }]],
  ['npm i lodash', [{ manager: 'npm', packages: [] }]],
  ['npm install', [{ manager: 'npm', packages: [] }]],
  ['pnpm add zod', [{ manager: 'pnpm', packages: [] }]],
  ['pnpm dlx shadcn add x', [{ manager: 'pnpm', packages: [] }]],
  ['bun add zod', [{ manager: 'bun', packages: [] }]],
  ['bunx cowsay hi', [{ manager: 'bun', packages: [] }]],
]

describe('dependency-gate: 명령 해석', () => {
  for (const [command, expected] of PARSE_TABLE) {
    it(command, () => {
      const actual = summarize(command)
      assert.equal(actual.length, expected.length)
      expected.forEach((item, index) => {
        assert.equal(actual[index]?.manager, item.manager)
        if (item.packages) assert.deepEqual(actual[index]?.packages, item.packages)
        assert.deepEqual(actual[index]?.components, item.components ?? [])
      })
    })
  }

  it('패키지 지정자: scope, 버전, 태그, 레지스트리 밖 출처', () => {
    assert.deepEqual(parsePackageSpec('@scope/name@1.2.3'), { raw: '@scope/name@1.2.3', name: '@scope/name', version: '1.2.3' })
    assert.deepEqual(parsePackageSpec('@scope/name'), { raw: '@scope/name', name: '@scope/name' })
    assert.deepEqual(parsePackageSpec('shadcn@latest'), { raw: 'shadcn@latest', name: 'shadcn', version: 'latest' })
    assert.deepEqual(parsePackageSpec('github:user/repo'), { raw: 'github:user/repo' })
    assert.deepEqual(parsePackageSpec('https://example.com/x.tgz'), { raw: 'https://example.com/x.tgz' })
    assert.deepEqual(parsePackageSpec('pkg@workspace:*'), { raw: 'pkg@workspace:*' })
  })
})

const NOW = Date.parse('2026-12-17T00:00:00.000Z')

const registryRoute = (advisories: unknown) =>
  createFakeFetch(call => {
    if (call.url.endsWith('/-/npm/v1/security/advisories/bulk')) return advisories
    if (call.url.endsWith('/lodash')) return loadFixture('packument-lodash.json')
    if (call.url.endsWith('/@biomejs%2Fbiome')) return loadFixture('packument-biome.json')
    if (call.url.endsWith('/shadcn')) return loadFixture('packument-shadcn.json')
    return new Response('{}', { status: 404 })
  })

describe('dependency-gate: 검사와 결정', () => {
  it('취약점이 있으면 심각도별 개수와 함께 ask', async () => {
    const { fetchImpl, calls } = registryRoute(loadFixture('advisories-vuln.json'))
    const result = await evaluateCommand('yarn add lodash@4.17.20', { fetchImpl, now: NOW })
    assert.equal(result?.decision, 'ask')
    assert.match(result?.reason ?? '', /lodash@4\.17\.20: 취약점 3건 \(critical 1, high 1, moderate 1\) · 공개 \d+일/)
    const bulk = calls.find(call => call.method === 'POST')
    assert.deepEqual(JSON.parse(bulk?.body ?? '{}'), { lodash: ['4.17.20'] })
  })

  it('취약점이 없으면 "취약점 없음", 7일 미만이면 경고', async () => {
    const { fetchImpl } = registryRoute({})
    const result = await evaluateCommand('yarn add -D @biomejs/biome@2.3.11', { fetchImpl, now: NOW })
    assert.equal(result?.decision, 'ask')
    assert.match(result?.reason ?? '', /@biomejs\/biome@2\.3\.11: 취약점 없음 · 경고: 공개 3일 \(7일 미만\)/)
    assert.ok(!(result?.reason ?? '').includes(AUDIT_FAILED))
  })

  it('버전이 없거나 태그면 dist-tags로 정하고 shadcn 컴포넌트를 표시한다', async () => {
    const { fetchImpl } = registryRoute({})
    const result = await evaluateCommand('npx shadcn@latest add button', { fetchImpl, now: NOW })
    assert.match(result?.reason ?? '', /shadcn@3\.5\.0: 취약점 없음/)
    assert.match(result?.reason ?? '', /shadcn 컴포넌트: button/)
  })

  it('네트워크 오류면 "검사 실패 — 통과 아님"으로 ask', async () => {
    const result = await evaluateCommand('yarn add lodash', { fetchImpl: NO_NETWORK, now: NOW })
    assert.equal(result?.decision, 'ask')
    assert.match(result?.reason ?? '', new RegExp(AUDIT_FAILED))
  })

  it('권고 API만 실패해도 검사 실패로 표시한다', async () => {
    const { fetchImpl } = registryRoute(new Response('{}', { status: 503 }))
    const result = await evaluateCommand('yarn add lodash', { fetchImpl, now: NOW })
    assert.match(result?.reason ?? '', /lodash@4\.17\.21: 취약점 검사 실패 — 통과 아님 \(advisories 503\)/)
  })

  it('npm·pnpm·bun은 네트워크 없이 deny', async () => {
    for (const command of ['npm i lodash', 'pnpm add zod', 'bunx x', 'yarn add a && npm install b']) {
      const result = await evaluateCommand(command, { fetchImpl: NO_NETWORK })
      assert.equal(result?.decision, 'deny', command)
      assert.ok(result?.reason.startsWith(DENY_REASON))
    }
  })

  it('설치가 아닌 명령은 출력 없음', async () => {
    const root = makeTempRoot()
    assert.equal(await handleBashTool({ tool_input: { command: 'yarn test' } }, root, { fetchImpl: NO_NETWORK }), null)
    assert.equal(await handleBashTool({ tool_input: {} }, root, { fetchImpl: NO_NETWORK }), null)
  })

  it('훅 출력 형식: permissionDecision + reason', async () => {
    const output = await handleBashTool({ tool_name: 'Bash', tool_input: { command: 'npm i lodash' } }, makeTempRoot(), { fetchImpl: NO_NETWORK })
    assert.deepEqual(Object.keys((output?.hookSpecificOutput ?? {}) as object), ['hookEventName', 'permissionDecision', 'permissionDecisionReason'])
  })
})

const BYPASS_COMMANDS: [string, 'ask' | 'deny'][] = [
  ['yarn --cwd apps/web add x', 'ask'],
  ['yarn -T add x', 'ask'],
  ['yarn workspaces foreach -A add x', 'ask'],
  ['(yarn add x)', 'ask'],
  ['{ yarn add x; }', 'ask'],
  ['bash -c "yarn add x"', 'ask'],
  ["sh -c 'yarn add x'", 'ask'],
  ['bash -lc "cd apps/web && yarn add x"', 'ask'],
  ['echo $(yarn add x)', 'ask'],
  ['echo "$(yarn add x)"', 'ask'],
  ['echo `yarn add x`', 'ask'],
  [`echo "it's $(yarn add x)"`, 'ask'],
  ['eval "yarn add x"', 'ask'],
  ['corepack yarn add x', 'ask'],
  ['yarnpkg add x', 'ask'],
  ['node .yarn/releases/yarn-4.12.0.cjs add x', 'ask'],
  ['env -i yarn add x', 'ask'],
  ['npm --prefix x install', 'deny'],
  ['npm -g install x', 'deny'],
  ['npm --registry=https://registry.example.com i x', 'deny'],
  ['corepack npm install x', 'deny'],
  ['corepack pnpm add x', 'deny'],
  ['pnpm --dir x add y', 'deny'],
  ['bash -c "npm i x"', 'deny'],
  ['bash -c', 'ask'],
]

describe('dependency-gate: 명령 형태만 바꾼 우회', () => {
  for (const [command, decision] of BYPASS_COMMANDS) {
    it(`${command} → ${decision}`, async () => {
      const result = await evaluateCommand(command, { fetchImpl: NO_NETWORK, now: NOW })
      assert.equal(result?.decision, decision)
    })
  }

  it('설치가 아닌 명령은 그대로 통과한다', async () => {
    for (const command of [
      'bash -c "yarn test"',
      'echo $(git rev-parse HEAD)',
      '(cd apps/web && yarn build)',
      'node tools/doc-links.mjs',
      'corepack enable',
      "echo '$(yarn add x)'",
      `git commit -m "it's \\\`yarn add\\\` 문서"`,
      'yarn test 2>&1 | tail -5',
    ]) {
      assert.equal(await evaluateCommand(command, { fetchImpl: NO_NETWORK }), null, command)
    }
  })
})

const GATE_ENTRY = join(dirname(fileURLToPath(import.meta.url)), '../src/dependency-gate.ts')

describe('dependency-gate: fail-closed', () => {
  it('훅 코드가 예외로 끝나면 통과가 아니라 감사 실패 문구와 함께 ask', () => {
    const root = makeTempRoot()
    const result = spawnSync(
      process.execPath,
      ['--import', "data:text/javascript,AbortSignal.timeout=()=>{throw new Error('주입한 오류')}", GATE_ENTRY],
      {
        input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'yarn add lodash' } }),
        encoding: 'utf8',
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      }
    )
    assert.equal(result.status, 0, result.stderr)
    const output = JSON.parse(result.stdout || '{}')
    assert.equal(output.hookSpecificOutput?.permissionDecision, 'ask', result.stdout)
    assert.match(output.hookSpecificOutput?.permissionDecisionReason ?? '', new RegExp(AUDIT_FAILED))
  })
})
