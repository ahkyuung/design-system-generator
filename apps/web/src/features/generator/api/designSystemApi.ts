import type { TCheckStatus } from '@dsg/core'
import { CHECK_STATUSES } from '@dsg/core'

import { z } from 'zod'

import type { IApiErrorIssue } from '@/lib/api/designSystem.interface'
import { API_ERROR_CODES } from '@/lib/api/designSystem.interface'

import type { TGeneratorFormValues } from '../generator.interface'
import { toCreateRequestBody } from '../generator.util'

const DESIGN_SYSTEMS_PATH = '/api/design-systems'
export const UNKNOWN_ERROR_MESSAGE = '디자인 시스템을 만들지 못했습니다. 잠시 후 다시 시도해 주세요'
export const NETWORK_ERROR_MESSAGE = '서버에 연결하지 못했습니다. 네트워크를 확인하고 다시 시도해 주세요'

const errorResponseSchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string(),
    issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
})

const createdDesignSystemSchema = z.object({
  id: z.string(),
  report: z.object({ checks: z.array(z.object({ status: z.enum(CHECK_STATUSES) })) }),
})

export interface ICreatedDesignSystem {
  id: string
  checkStatuses: TCheckStatus[]
}

export class DesignSystemRequestError extends Error {
  readonly issues: IApiErrorIssue[]

  constructor(message: string, issues: IApiErrorIssue[] = []) {
    super(message)
    this.name = 'DesignSystemRequestError'
    this.issues = issues
  }
}

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json()
  } catch {
    return null
  }
}

export const postDesignSystem = async (values: Readonly<TGeneratorFormValues>, request: typeof fetch = fetch): Promise<ICreatedDesignSystem> => {
  let response: Response
  try {
    response = await request(DESIGN_SYSTEMS_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toCreateRequestBody(values)),
    })
  } catch {
    throw new DesignSystemRequestError(NETWORK_ERROR_MESSAGE)
  }
  const body = await readJson(response)
  if (!response.ok) {
    const parsedError = errorResponseSchema.safeParse(body)
    if (!parsedError.success) throw new DesignSystemRequestError(UNKNOWN_ERROR_MESSAGE)
    throw new DesignSystemRequestError(parsedError.data.error.message, parsedError.data.error.issues)
  }
  const parsed = createdDesignSystemSchema.safeParse(body)
  if (!parsed.success) throw new DesignSystemRequestError(UNKNOWN_ERROR_MESSAGE)
  return { id: parsed.data.id, checkStatuses: parsed.data.report.checks.map(check => check.status) }
}
