// core는 확장자 없는 import의 TS 소스라 Node가 직접 못 불러 Vite runnerImport 사용
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

const HELP = `사용법: node tools/build-examples.mjs [--check]
  (기본)   examples/withdrawal-before 골격 + generate() 결과물로 examples/withdrawal-after를 쓴다
  --check  디스크의 after 폴더가 기대 내용과 바이트 단위로 같은지 확인만 한다
화면 파일(src/app/withdraw/page.tsx)은 사람이 만든다. 이 스크립트는 그 파일을 복사하거나 지우지 않는다.
종료 코드: 0 일치/생성 완료, 1 어긋남, 2 사용법 오류`

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CORE_ENTRY = join(REPO_ROOT, 'packages/core/src/index.ts')
const { module: core } = await runnerImport(CORE_ENTRY, { configFile: false, logLevel: 'silent' })

export const BEFORE_DIR = 'examples/withdrawal-before'
export const AFTER_DIR = 'examples/withdrawal-after'
/** DEMO-03. core 대표 입력(DONE-02)과 같은 이름 */
export const DEMO_INPUT = Object.freeze({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr', radius: 'md' })
/** 비교 대상이라 골격 비교·복사에서 제외 (DEMO-01) */
export const SCREEN_PATH = 'src/app/withdraw/page.tsx'
/** 결과물 설치 안내의 예시와 같은 값 */
export const GLOBALS_PATH = core.EXAMPLE_GLOBALS_CSS_PATH
export const THEME_IMPORT = core.EXAMPLE_THEME_CSS_IMPORT
const TAILWIND_IMPORT = core.TAILWIND_CSS_IMPORT
const BASE_LAYER_START = '@layer base {'

const IGNORED_NAMES = new Set(['node_modules', '.next', 'out', '.DS_Store', 'next-env.d.ts', 'yarn.lock', 'package-lock.json', 'pnpm-lock.yaml'])
const isIgnored = name => IGNORED_NAMES.has(name) || name.endsWith('.tsbuildinfo')

export async function generateDemoFiles() {
  return core.generate(DEMO_INPUT).files
}

export function listFiles(dir) {
  const out = []
  const walk = current => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (isIgnored(entry.name)) continue
      const full = join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else out.push(relative(dir, full).split(sep).join(posix.sep))
    }
  }
  if (existsSync(dir)) walk(dir)
  return out.filter(path => path !== SCREEN_PATH).sort()
}

/** shadcn 기본 토큰 블록은 생성 테마 CSS의 import로 바꾸고 `@layer base`는 유지 (OUT-02) */
export function toAfterGlobalsCss(beforeCss) {
  const layerStart = beforeCss.indexOf(BASE_LAYER_START)
  if (!beforeCss.startsWith(`${TAILWIND_IMPORT}\n`) || layerStart === -1) {
    throw new Error(`${GLOBALS_PATH}가 예상한 모양이 아닙니다 (첫 줄 ${TAILWIND_IMPORT}, ${BASE_LAYER_START} 블록 필요)`)
  }
  return `${TAILWIND_IMPORT}\n${THEME_IMPORT}\n\n${beforeCss.slice(layerStart)}`
}

export async function expectedAfterFiles(root) {
  const beforeDir = join(root, BEFORE_DIR)
  const expected = new Map()
  for (const path of listFiles(beforeDir)) {
    const content = readFileSync(join(beforeDir, path))
    expected.set(path, path === GLOBALS_PATH ? Buffer.from(toAfterGlobalsCss(content.toString('utf8'))) : content)
  }
  if (!expected.has(GLOBALS_PATH)) throw new Error(`${BEFORE_DIR}/${GLOBALS_PATH}가 없습니다`)
  for (const file of await generateDemoFiles()) {
    if (expected.has(file.path)) throw new Error(`생성 결과물 ${file.path}가 before 골격 파일과 겹칩니다`)
    expected.set(file.path, Buffer.from(file.content))
  }
  return expected
}

export async function run(argv, root = REPO_ROOT) {
  if (argv.includes('--help') || argv.includes('-h')) return { code: 0, out: HELP }
  const unknown = argv.find(arg => arg !== '--check')
  if (unknown !== undefined) return { code: 2, out: `알 수 없는 옵션: ${unknown}\n${HELP}` }
  const afterDir = join(root, AFTER_DIR)
  const expected = await expectedAfterFiles(root)
  const actualPaths = listFiles(afterDir)
  const extra = actualPaths.filter(path => !expected.has(path))
  const differing = [...expected].filter(([path, content]) => {
    const full = join(afterDir, path)
    return !existsSync(full) || !readFileSync(full).equals(content)
  })

  if (argv.includes('--check')) {
    if (differing.length === 0 && extra.length === 0) return { code: 0, out: `build-examples: 일치 (${AFTER_DIR}, 파일 ${expected.size}개)` }
    const lines = [...differing.map(([path]) => `  다름/없음: ${path}`), ...extra.map(path => `  남는 파일: ${path}`)]
    return { code: 1, out: `build-examples: ${AFTER_DIR}가 기대 내용과 다릅니다. node tools/build-examples.mjs를 실행하세요\n${lines.join('\n')}` }
  }

  for (const [path, content] of differing) {
    const full = join(afterDir, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  const warning = extra.length > 0 ? `\n경고: 기대 목록에 없는 파일이 있습니다 (지우지 않음)\n${extra.map(path => `  ${path}`).join('\n')}` : ''
  return { code: extra.length > 0 ? 1 : 0, out: `build-examples: ${differing.length}개 씀, 전체 ${expected.size}개 (${AFTER_DIR})${warning}` }
}

if (import.meta.main) {
  const { code, out } = await run(process.argv.slice(2))
  ;(code === 0 ? console.log : console.error)(out)
  process.exitCode = code
}
