import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HELP = `사용법: node tools/local-db.mjs <start|stop|status>
  start   데이터 폴더가 없으면 initdb, 포트 54329(localhost만)로 띄우고 dsg_dev DB를 만든다
  stop    내린다
  status  떠 있는지 출력한다 (떠 있으면 0, 멈춤이면 3)
바이너리 찾는 순서: PG_BIN 환경변수 → PATH → /opt/homebrew/opt/postgresql@17/bin
데이터 폴더: .harness/pg/data (gitignore)
종료 코드: 0 성공, 1 실패, 2 사용법 오류, 3 status에서 멈춤`

/** 개발 서버·다른 Postgres와 겹치지 않게 고른 포트 */
export const LOCAL_DB_PORT = 54329
/** 로컬 전용 계정이라 비밀 값 아님 */
export const LOCAL_DB_USER = 'postgres'
const LOCAL_DB_PASSWORD = 'postgres'
export const DEV_DB_NAME = 'dsg_dev'
export const HOMEBREW_PG_BIN = '/opt/homebrew/opt/postgresql@17/bin'
/** pg_ctl status·LSB의 "실행 중이 아님" 코드 */
export const EXIT_STOPPED = 3
const DATA_DIR = '.harness/pg/data'
const LOG_FILE = '.harness/pg/postgres.log'
const REQUIRED_BINARIES = ['initdb', 'pg_ctl', 'psql', 'createdb']

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

export function findPgBin({ env = process.env, exists = existsSync } = {}) {
  const hasAll = dir => REQUIRED_BINARIES.every(name => exists(join(dir, name)))
  if (env.PG_BIN) return hasAll(env.PG_BIN) ? env.PG_BIN : null
  const pathDirs = (env.PATH ?? '').split(delimiter).filter(Boolean)
  const found = pathDirs.find(hasAll)
  if (found) return found
  return hasAll(HOMEBREW_PG_BIN) ? HOMEBREW_PG_BIN : null
}

function run(bin, name, args, options = {}) {
  return spawnSync(join(bin, name), args, { encoding: 'utf8', ...options })
}

function isRunning(bin, dataDir) {
  return existsSync(dataDir) && run(bin, 'pg_ctl', ['status', '-D', dataDir]).status === 0
}

function initCluster(bin, dataDir) {
  mkdirSync(dirname(dataDir), { recursive: true })
  // 명령 인자의 비밀번호는 프로세스 목록에 보여 임시 파일로 넘기고 바로 삭제
  const tempDir = mkdtempSync(join(tmpdir(), 'dsg-pg-'))
  const passwordFile = join(tempDir, 'pw')
  writeFileSync(passwordFile, `${LOCAL_DB_PASSWORD}\n`, { mode: 0o600 })
  try {
    const result = run(bin, 'initdb', [
      '-D',
      dataDir,
      '-U',
      LOCAL_DB_USER,
      '--pwfile',
      passwordFile,
      '--auth=scram-sha-256',
      '-E',
      'UTF8',
      '--locale=C',
    ])
    if (result.status !== 0) throw new Error(`initdb 실패\n${result.stderr}`)
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}

function ensureDevDatabase(bin) {
  const env = { ...process.env, PGPASSWORD: LOCAL_DB_PASSWORD }
  const connection = ['-h', 'localhost', '-p', String(LOCAL_DB_PORT), '-U', LOCAL_DB_USER]
  const query = run(bin, 'psql', [...connection, '-d', 'postgres', '-tAc', `SELECT 1 FROM pg_database WHERE datname = '${DEV_DB_NAME}'`], { env })
  if (query.status !== 0) throw new Error(`DB 목록 조회 실패\n${query.stderr}`)
  if (query.stdout.trim() === '1') return false
  const created = run(bin, 'createdb', [...connection, DEV_DB_NAME], { env })
  if (created.status !== 0) throw new Error(`${DEV_DB_NAME} 생성 실패\n${created.stderr}`)
  return true
}

function start(bin, root) {
  const dataDir = join(root, DATA_DIR)
  if (!existsSync(join(dataDir, 'PG_VERSION'))) {
    initCluster(bin, dataDir)
    console.log(`initdb 완료: ${DATA_DIR}`)
  }
  if (!isRunning(bin, dataDir)) {
    const options = `-p ${LOCAL_DB_PORT} -c listen_addresses=localhost`
    const result = run(bin, 'pg_ctl', ['start', '-D', dataDir, '-l', join(root, LOG_FILE), '-w', '-o', options])
    if (result.status !== 0) throw new Error(`pg_ctl start 실패 (로그: ${LOG_FILE})\n${result.stderr}`)
  }
  const isCreated = ensureDevDatabase(bin)
  console.log(`로컬 Postgres 실행 중: localhost:${LOCAL_DB_PORT}${isCreated ? ` (${DEV_DB_NAME} 생성)` : ''}`)
  return 0
}

function stop(bin, root) {
  const dataDir = join(root, DATA_DIR)
  if (!isRunning(bin, dataDir)) {
    console.log('로컬 Postgres가 떠 있지 않습니다')
    return 0
  }
  const result = run(bin, 'pg_ctl', ['stop', '-D', dataDir, '-m', 'fast', '-w'])
  if (result.status !== 0) throw new Error(`pg_ctl stop 실패\n${result.stderr}`)
  console.log('로컬 Postgres를 내렸습니다')
  return 0
}

function status(bin, root) {
  if (!isRunning(bin, join(root, DATA_DIR))) {
    console.log('멈춤')
    return EXIT_STOPPED
  }
  console.log(`실행 중: localhost:${LOCAL_DB_PORT}`)
  return 0
}

const COMMANDS = { start, stop, status }

export function main(argv, { root = REPO_ROOT, env = process.env } = {}) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP)
    return 0
  }
  const [command, ...rest] = argv
  if (!command || !(command in COMMANDS) || rest.length > 0) {
    console.error(`${command ? `알 수 없는 명령: ${argv.join(' ')}` : '명령이 없습니다'}\n${HELP}`)
    return 2
  }
  const bin = findPgBin({ env })
  if (!bin) {
    console.error(`Postgres 바이너리(${REQUIRED_BINARIES.join(', ')})를 찾지 못했습니다. PG_BIN 환경변수로 폴더를 알려 주거나 PATH에 추가하세요.`)
    return 1
  }
  try {
    return COMMANDS[command](bin, root)
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    return 1
  }
}

if (import.meta.main) process.exitCode = main(process.argv.slice(2))
