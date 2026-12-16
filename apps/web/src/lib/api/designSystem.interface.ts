import type { IContrastReport, IGeneratedFile, INormalizedInput, IRegistryUrls } from '@dsg/core'

export interface IDesignSystemResponse {
  id: string
  generatorVersion: string
  input: INormalizedInput
  report: IContrastReport
  files: IGeneratedFile[]
  registry: IRegistryUrls
}

export const API_ERROR_CODES = [
  'INVALID_INPUT',
  'NOT_FOUND',
  'GENERATOR_VERSION_MISMATCH',
  'PAYLOAD_TOO_LARGE',
  'FORBIDDEN_ORIGIN',
  'INTERNAL',
] as const
export type TApiErrorCode = (typeof API_ERROR_CODES)[number]

export interface IApiErrorIssue {
  path: string
  message: string
}

export interface IErrorResponse {
  error: {
    code: TApiErrorCode
    message: string
    issues?: IApiErrorIssue[]
  }
}
