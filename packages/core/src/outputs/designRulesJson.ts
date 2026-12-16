import type { IOutputContext } from './outputs.interface'
import { getTokenNames } from './outputs.util'

// TODO(T11): 배포 주소가 정해지면 실제 스키마 주소로 교체
/** OUT-05 */
const DESIGN_RULES_SCHEMA_URL = 'https://<배포 주소>/schemas/design-rules.json'

/** OUT-05 */
const DESIGN_RULES_VERSION = 1

/** OUT-05 */
const DESIGN_RULES_INCLUDE = ['src/**/*.{tsx,jsx}']

/** OUT-05 */
const DESIGN_RULES_EXCLUDE = ['src/components/ui/**']

/** CHK-03. 키 순서가 결과물 순서 */
const DEFAULT_RULE_LEVELS = {
  DS001: 'error',
  DS002: 'error',
  DS003: 'error',
  DS004: 'warn',
  DS005: 'error',
  DS006: 'warn',
  DS007: 'error',
} as const

const JSON_INDENT = 2

export const designRulesJson = (context: Readonly<IOutputContext>): string => {
  const config = {
    $schema: DESIGN_RULES_SCHEMA_URL,
    version: DESIGN_RULES_VERSION,
    include: DESIGN_RULES_INCLUDE,
    exclude: DESIGN_RULES_EXCLUDE,
    tokens: getTokenNames(context.input),
    rules: DEFAULT_RULE_LEVELS,
  }
  return `${JSON.stringify(config, null, JSON_INDENT)}\n`
}
