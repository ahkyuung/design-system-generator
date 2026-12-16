import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { CHECKER_PATH, INSTALLED_CHECKER_PATH, RESULTS_DIR, run, SCREEN_PATH, TARGETS } from './check-examples.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const [BEFORE, AFTER] = TARGETS

function makeRoot() {
  const root = mkdtempSync(join(tmpdir(), 'ce-'))
  const copy = (from, to = from) => {
    mkdirSync(dirname(join(root, to)), { recursive: true })
    cpSync(join(REPO_ROOT, from), join(root, to))
  }
  copy(CHECKER_PATH)
  copy(BEFORE.config)
  copy(`${AFTER.dir}/design-rules.json`)
  copy(CHECKER_PATH, `${AFTER.dir}/${INSTALLED_CHECKER_PATH}`)
  for (const target of TARGETS) {
    mkdirSync(join(root, target.dir, 'src/app'), { recursive: true })
    writeFileSync(join(root, target.dir, 'src/app/page.tsx'), 'export default function Home() {\n  return <main>home</main>\n}\n')
  }
  return root
}

function writeScreen(root, target, body) {
  const path = join(root, target.dir, SCREEN_PATH)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `export default function Page() {\n  return ${body}\n}\n`)
}

test('화면 파일이 두 폴더 모두 없으면 결과 파일을 쓰지 않고 알린 뒤 0', () => {
  const root = makeRoot()
  const result = run([], root)
  assert.equal(result.code, 0)
  assert.match(result.out, /화면 파일이 아직 없다/)
  assert.ok(!existsSync(join(root, RESULTS_DIR)))
})

test('한 폴더에만 화면 파일이 있어도 결과 파일을 쓰지 않는다. 이전 결과도 건드리지 않는다', () => {
  const root = makeRoot()
  writeScreen(root, BEFORE, "<div className='bg-blue-500'>x</div>")
  mkdirSync(join(root, RESULTS_DIR), { recursive: true })
  writeFileSync(join(root, RESULTS_DIR, 'before.txt'), 'old\n')
  const result = run([], root)
  assert.equal(result.code, 0)
  assert.match(result.out, /화면 파일이 아직 없다/)
  assert.match(result.out, new RegExp(`${AFTER.dir}/${SCREEN_PATH}`))
  assert.doesNotMatch(result.out, new RegExp(`${BEFORE.dir}/${SCREEN_PATH}`))
  assert.equal(readFileSync(join(root, RESULTS_DIR, 'before.txt'), 'utf8'), 'old\n')
  for (const name of ['after.txt', 'before.json', 'after.json']) assert.ok(!existsSync(join(root, RESULTS_DIR, name)), name)
})

test('두 화면이 있으면 위반이 있어도 0이고, 네 결과 파일이 검사기 실행 출력 그대로다', () => {
  const root = makeRoot()
  writeScreen(root, BEFORE, "<div className='bg-blue-500 p-[13px]'>x</div>")
  writeScreen(root, AFTER, "<div className='bg-primary text-primary-foreground'>x</div>")
  const result = run([], root)
  assert.equal(result.code, 0, result.out)

  const direct = (target, extra) => {
    const args = [
      join(root, CHECKER_PATH),
      '--cwd',
      join(root, target.dir),
      ...(target.config ? ['--config', join(root, target.config)] : []),
      ...extra,
    ]
    return spawnSync(process.execPath, args, { encoding: 'utf8' })
  }
  for (const target of TARGETS) {
    assert.equal(readFileSync(join(root, RESULTS_DIR, `${target.name}.txt`), 'utf8'), direct(target, []).stdout)
    assert.equal(readFileSync(join(root, RESULTS_DIR, `${target.name}.json`), 'utf8'), direct(target, ['--json']).stdout)
  }
  assert.equal(direct(BEFORE, []).status, 1, 'before 화면은 error가 있어 검사기 자체는 1')
  const before = JSON.parse(readFileSync(join(root, RESULTS_DIR, 'before.json'), 'utf8'))
  assert.deepEqual(before.summary, { error: 1, warn: 1 })
  assert.deepEqual(
    before.violations.map(violation => violation.rule),
    ['DS001', 'DS004']
  )
  const after = JSON.parse(readFileSync(join(root, RESULTS_DIR, 'after.json'), 'utf8'))
  assert.deepEqual(after.summary, { error: 0, warn: 0 })
})

test('after에 설치된 검사기가 원본과 다르면 측정하지 않고 1', () => {
  const root = makeRoot()
  writeScreen(root, BEFORE, '<div>x</div>')
  writeScreen(root, AFTER, '<div>x</div>')
  writeFileSync(join(root, AFTER.dir, INSTALLED_CHECKER_PATH), '// 다른 검사기\n')
  const result = run([], root)
  assert.equal(result.code, 1)
  assert.ok(!existsSync(join(root, RESULTS_DIR)))
})

test('after 폴더에 design-rules.json이 없으면 기본 설정으로 재지 않고 1, 결과 파일을 쓰지 않는다', () => {
  const root = makeRoot()
  writeScreen(root, BEFORE, '<div>x</div>')
  writeScreen(root, AFTER, '<div>x</div>')
  rmSync(join(root, AFTER.dir, 'design-rules.json'))
  const result = run([], root)
  assert.equal(result.code, 1, result.out)
  assert.match(result.out, /design-rules\.json/)
  assert.ok(!existsSync(join(root, RESULTS_DIR)))
})

test('검사기가 모듈 단계에서 실패해 출력 없이 1로 끝나면 위반으로 보지 않고 준비 오류 1, 결과 파일을 쓰지 않는다', () => {
  const root = makeRoot()
  writeScreen(root, BEFORE, '<div>x</div>')
  writeScreen(root, AFTER, '<div>x</div>')
  const broken = "throw new Error('모듈 단계 실패')\n"
  writeFileSync(join(root, CHECKER_PATH), broken)
  writeFileSync(join(root, AFTER.dir, INSTALLED_CHECKER_PATH), broken)
  const result = run([], root)
  assert.equal(result.code, 1, result.out)
  assert.ok(!existsSync(join(root, RESULTS_DIR)))
})

test('--json 출력에 summary가 없으면 측정으로 보지 않고 1', () => {
  const root = makeRoot()
  writeScreen(root, BEFORE, '<div>x</div>')
  writeScreen(root, AFTER, '<div>x</div>')
  const fake = "console.log(process.argv.includes('--json') ? '{}' : 'ok')\nprocess.exitCode = 1\n"
  writeFileSync(join(root, CHECKER_PATH), fake)
  writeFileSync(join(root, AFTER.dir, INSTALLED_CHECKER_PATH), fake)
  const result = run([], root)
  assert.equal(result.code, 1, result.out)
  assert.ok(!existsSync(join(root, RESULTS_DIR)))
})

test('before 설정 파일이나 폴더가 없으면 측정하지 않고 1, 모르는 옵션은 2', () => {
  const noConfig = makeRoot()
  rmSync(join(noConfig, BEFORE.config))
  assert.equal(run([], noConfig).code, 1)
  const noFolder = makeRoot()
  rmSync(join(noFolder, AFTER.dir), { recursive: true })
  assert.equal(run([], noFolder).code, 1)
  assert.ok(!existsSync(join(noFolder, RESULTS_DIR)))
  assert.equal(run(['--zzz'], makeRoot()).code, 2)
})

test('저장소의 before 설정 tokens가 before 전역 CSS의 @theme inline 색 토큰과 같다', () => {
  const css = readFileSync(join(REPO_ROOT, BEFORE.dir, 'src/app/globals.css'), 'utf8')
  const theme = css.match(/@theme inline \{([\s\S]*?)\n\}/)?.[1] ?? ''
  const cssTokens = [...theme.matchAll(/--color-([\w-]+):/g)].map(match => match[1])
  const config = JSON.parse(readFileSync(join(REPO_ROOT, BEFORE.config), 'utf8'))
  assert.ok(cssTokens.length > 0)
  assert.deepEqual(config.tokens, cssTokens)
  const afterConfig = JSON.parse(readFileSync(join(REPO_ROOT, AFTER.dir, 'design-rules.json'), 'utf8'))
  assert.deepEqual(config.rules, afterConfig.rules, '두 폴더의 규칙 등급이 같다')
  assert.deepEqual([config.include, config.exclude], [afterConfig.include, afterConfig.exclude])
})

test('저장소의 after 검사 스크립트가 checker 원본과 바이트 단위로 같다', () => {
  assert.ok(readFileSync(join(REPO_ROOT, AFTER.dir, INSTALLED_CHECKER_PATH)).equals(readFileSync(join(REPO_ROOT, CHECKER_PATH))))
})
