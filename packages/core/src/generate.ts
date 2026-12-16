import packageJson from '../package.json' with { type: 'json' }
import { checkAndAdjust } from './contrast-checks'
import type { INormalizedInput } from './input'
import { normalizeInput } from './input'
import { agentsMd } from './outputs/agentsMd'
import { checkDesignRulesMjs } from './outputs/checkDesignRulesMjs'
import { designMd } from './outputs/designMd'
import { designRulesJson } from './outputs/designRulesJson'
import { CHECK_SCRIPT_PATH, THEME_CSS_PATH } from './outputs/outputs.constant'
import type { IOutputContext } from './outputs/outputs.interface'
import { priceTextTsx } from './outputs/priceTextTsx'
import { statusBadgeTsx } from './outputs/statusBadgeTsx'
import { themeCss } from './outputs/themeCss'
import { createPalettes } from './palette'
import { createTokens } from './tokens'

export interface IGeneratedFile {
  path: string
  content: string
}

export interface IGenerateResult extends IOutputContext {
  files: IGeneratedFile[]
}

interface IOutputFileSpec {
  path: string
  create: (context: Readonly<IOutputContext>) => string
  isIncluded: (input: Readonly<INormalizedInput>) => boolean
}

const always = () => true
const isFinance = (input: Readonly<INormalizedInput>) => input.domain === 'finance'

const OUTPUT_FILE_SPECS: readonly IOutputFileSpec[] = [
  { path: 'AGENTS.md', create: agentsMd, isIncluded: always },
  { path: 'DESIGN.md', create: designMd, isIncluded: always },
  { path: 'design-rules.json', create: designRulesJson, isIncluded: always },
  { path: CHECK_SCRIPT_PATH, create: checkDesignRulesMjs, isIncluded: always },
  { path: THEME_CSS_PATH, create: themeCss, isIncluded: always },
  { path: 'src/components/domain/status-badge.tsx', create: statusBadgeTsx, isIncluded: isFinance },
  { path: 'src/components/domain/price-text.tsx', create: priceTextTsx, isIncluded: isFinance },
]

export const GENERATOR_VERSION: string = packageJson.version

const byPath = (a: IGeneratedFile, b: IGeneratedFile) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)

export const generate = (input: unknown): IGenerateResult => {
  const normalizedInput = normalizeInput(input)
  const palettes = createPalettes(normalizedInput)
  const { tokens, report } = checkAndAdjust(createTokens(palettes, normalizedInput))
  const context: IOutputContext = { generatorVersion: GENERATOR_VERSION, input: normalizedInput, palettes, tokens, report }
  const files = OUTPUT_FILE_SPECS.filter(spec => spec.isIncluded(normalizedInput))
    .map(spec => ({ path: spec.path, content: spec.create(context) }))
    .sort(byPath)
  return { ...context, files }
}
