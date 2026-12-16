// @ts-check
import process from 'node:process'

const HELP = `사용법: node scripts/check-design-rules.mjs [--cwd <dir>] [--config <path>] [--json]
  --cwd <dir>      검사할 프로젝트 루트 (기본: 현재 폴더)
  --config <path>  설정 파일 (기본: <cwd>/design-rules.json)
  --json           사람용 출력 대신 JSON 출력
종료 코드: 0 error 없음, 1 error 1개 이상, 2 설정 파일 형식 오류·잘못된 옵션`

/** CHK-06 */
const EXIT_USAGE_ERROR = 2

/** @param {readonly string[]} argv @returns {number} */
const main = argv => {
  if (argv.includes('--help')) {
    console.log(HELP)
    return 0
  }
  // 검사 전이라 0으로 끝내면 거짓 통과
  console.error('check-design-rules: 아직 구현되지 않음(T6)')
  return EXIT_USAGE_ERROR
}

process.exitCode = main(process.argv.slice(2))
