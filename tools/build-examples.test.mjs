import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  AFTER_DIR,
  BEFORE_DIR,
  GLOBALS_PATH,
  generateDemoFiles,
  listFiles,
  run,
  SCREEN_PATH,
  THEME_IMPORT,
  toAfterGlobalsCss,
} from './build-examples.mjs'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const BEFORE_GLOBALS =
  '@import "tailwindcss";\n\n@custom-variant dark (&:is(.dark *));\n\n@theme inline {\n  --color-x: var(--x);\n}\n\n:root {\n  --x: red;\n}\n\n.dark {\n  --x: blue;\n}\n\n@layer base {\n  body {\n    @apply bg-background;\n  }\n}\n'

function makeRoot() {
  const root = mkdtempSync(join(tmpdir(), 'be-'))
  const before = join(root, BEFORE_DIR)
  mkdirSync(join(before, 'src/app'), { recursive: true })
  writeFileSync(join(before, 'package.json'), '{}\n')
  writeFileSync(join(before, GLOBALS_PATH), BEFORE_GLOBALS)
  return root
}

test('저장소의 after 폴더 = before 골격 + generate() 결과물 + 최소 연결 (DEMO-03)', async () => {
  const result = await run(['--check'])
  assert.equal(result.code, 0, result.out)
})

test('저장소의 after 폴더에 generate() 결과물 파일이 바이트 단위로 모두 있다 (OUT-01)', async () => {
  for (const file of await generateDemoFiles()) {
    assert.equal(readFileSync(join(REPO_ROOT, AFTER_DIR, file.path), 'utf8'), file.content, file.path)
  }
})

test('저장소의 두 폴더 차이는 생성 결과물 경로와 전역 CSS 하나뿐이다', async () => {
  const generated = new Set((await generateDemoFiles()).map(file => file.path))
  const beforeFiles = listFiles(join(REPO_ROOT, BEFORE_DIR))
  const afterFiles = listFiles(join(REPO_ROOT, AFTER_DIR))
  assert.deepEqual(
    afterFiles.filter(path => !generated.has(path)),
    beforeFiles
  )
  const changed = beforeFiles.filter(
    path => readFileSync(join(REPO_ROOT, BEFORE_DIR, path), 'utf8') !== readFileSync(join(REPO_ROOT, AFTER_DIR, path), 'utf8')
  )
  assert.deepEqual(changed, [GLOBALS_PATH])
})

test('저장소의 before 폴더에 규칙·하네스 파일이 없다 (DEMO-02)', () => {
  const files = listFiles(join(REPO_ROOT, BEFORE_DIR))
  for (const name of ['AGENTS.md', 'CLAUDE.md', 'DESIGN.md', 'design-rules.json', 'scripts/check-design-rules.mjs'])
    assert.ok(!files.includes(name), name)
  assert.ok(!files.some(path => path.startsWith('.claude/') || path.startsWith('.codex/') || path.startsWith('.agents/')))
})

test('toAfterGlobalsCss: 기본 토큰 블록을 theme.css import로 바꾸고 @layer base는 남긴다', () => {
  const css = toAfterGlobalsCss(BEFORE_GLOBALS)
  assert.equal(css, `@import "tailwindcss";\n${THEME_IMPORT}\n\n@layer base {\n  body {\n    @apply bg-background;\n  }\n}\n`)
  assert.throws(() => toAfterGlobalsCss(':root {}\n'))
})

test('생성된 DESIGN.md의 직접 복사 안내 예가 after 전역 CSS의 실제 연결 줄과 같고, 경로는 전역 CSS에서 theme.css까지의 상대 경로다 (OUT-02, OUT-04)', async () => {
  const files = await generateDemoFiles()
  const designMd = files.find(file => file.path === 'DESIGN.md')?.content ?? ''
  const themePath = files.find(file => file.path.endsWith('/theme.css'))?.path ?? ''
  const afterGlobals = readFileSync(join(REPO_ROOT, AFTER_DIR, GLOBALS_PATH), 'utf8')
  const [tailwindLine, themeLine] = afterGlobals.split('\n')

  assert.equal(themeLine, `@import "${posix.relative(posix.dirname(GLOBALS_PATH), themePath)}";`)
  assert.ok(designMd.includes(`\`${GLOBALS_PATH}\`이면 다음과 같다.\n\n   \`\`\`css\n   ${tailwindLine}\n   ${themeLine}\n   \`\`\`\n`), designMd)
})

test('run: 생성 → check 통과 → 결과물 변조나 남는 파일은 check 실패, 화면 파일은 복사·비교하지 않는다', async () => {
  const root = makeRoot()
  assert.equal((await run(['--check'], root)).code, 1)
  mkdirSync(dirname(join(root, BEFORE_DIR, SCREEN_PATH)), { recursive: true })
  writeFileSync(join(root, BEFORE_DIR, SCREEN_PATH), 'before screen\n')
  assert.equal((await run([], root)).code, 0)
  assert.equal((await run(['--check'], root)).code, 0)
  assert.ok(!existsSync(join(root, AFTER_DIR, SCREEN_PATH)), '화면 파일을 after로 복사하면 안 된다')
  assert.equal(readFileSync(join(root, AFTER_DIR, GLOBALS_PATH), 'utf8'), toAfterGlobalsCss(BEFORE_GLOBALS))

  mkdirSync(dirname(join(root, AFTER_DIR, SCREEN_PATH)), { recursive: true })
  writeFileSync(join(root, AFTER_DIR, SCREEN_PATH), 'after screen\n')
  assert.equal((await run(['--check'], root)).code, 0, '사람이 넣은 화면 파일은 비교 대상이 아니다')

  writeFileSync(join(root, AFTER_DIR, 'src/styles/theme.css'), '/* 손으로 고침 */\n')
  assert.equal((await run(['--check'], root)).code, 1)
  assert.equal((await run([], root)).code, 0)

  cpSync(join(root, AFTER_DIR, 'AGENTS.md'), join(root, AFTER_DIR, 'EXTRA.md'))
  assert.equal((await run(['--check'], root)).code, 1)
  assert.equal((await run(['--zzz'], root)).code, 2)
})

test('run: before 골격의 바이너리 파일을 바이트 그대로 복사하고, utf8로 깨진 사본은 check 실패', async () => {
  const root = makeRoot()
  const binary = Buffer.from([0x00, 0x01, 0xff, 0xfe, 0x80, 0x89, 0x50, 0x4e, 0x47])
  writeFileSync(join(root, BEFORE_DIR, 'src/app/favicon.ico'), binary)
  assert.equal((await run([], root)).code, 0)
  assert.ok(readFileSync(join(root, AFTER_DIR, 'src/app/favicon.ico')).equals(binary))

  writeFileSync(join(root, AFTER_DIR, 'src/app/favicon.ico'), Buffer.from(binary.toString('utf8'), 'utf8'))
  assert.equal((await run(['--check'], root)).code, 1)
})
