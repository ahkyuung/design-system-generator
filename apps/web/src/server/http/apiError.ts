import 'server-only'

import type { IApiErrorIssue, IErrorResponse, TApiErrorCode } from '@/lib/api/designSystem.interface'

const INTERNAL_ERROR_MESSAGE = '서버에서 요청을 처리하지 못했습니다. 잠시 뒤 다시 시도하세요'

export class ApiError extends Error {
  readonly code: TApiErrorCode
  readonly status: number
  readonly issues: IApiErrorIssue[] | undefined

  constructor(code: TApiErrorCode, status: number, message: string, issues?: IApiErrorIssue[]) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.issues = issues
  }
}

export const toErrorResponse = (error: unknown, headers?: HeadersInit): Response => {
  if (error instanceof ApiError) {
    const body: IErrorResponse = {
      error: { code: error.code, message: error.message, ...(error.issues ? { issues: error.issues } : {}) },
    }
    return Response.json(body, { status: error.status, headers })
  }
  console.error('[api] 처리하지 못한 오류', error)
  const body: IErrorResponse = { error: { code: 'INTERNAL', message: INTERNAL_ERROR_MESSAGE } }
  return Response.json(body, { status: 500, headers })
}
