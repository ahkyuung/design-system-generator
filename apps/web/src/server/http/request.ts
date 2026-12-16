import 'server-only'

import type { INormalizedInput } from '@dsg/core'
import { isDesignSystemId, normalizeInput } from '@dsg/core'

import { ZodError } from 'zod'

import { ApiError } from './apiError'

/** API-09 (바이트) */
export const MAX_BODY_BYTES = 2048

const PAYLOAD_TOO_LARGE_MESSAGE = `요청 본문은 ${MAX_BODY_BYTES}바이트를 넘을 수 없습니다`
const INVALID_JSON_MESSAGE = '요청 본문이 올바른 JSON이 아닙니다'
const INCOMPLETE_BODY_MESSAGE = '요청 본문을 끝까지 받지 못했습니다'
const INVALID_INPUT_MESSAGE = '입력값이 올바르지 않습니다'
const INVALID_ID_MESSAGE = 'id는 16자의 16진수 소문자여야 합니다'
const FORBIDDEN_ORIGIN_MESSAGE = '허용되지 않은 출처의 요청입니다'

const throwPayloadTooLarge = (): never => {
  throw new ApiError('PAYLOAD_TOO_LARGE', 413, PAYLOAD_TOO_LARGE_MESSAGE)
}

// 클라이언트가 보내다 끊으면 read()가 던지므로 서버 오류가 아니라 요청 오류로 처리
const readChunk = async (reader: ReadableStreamDefaultReader<Uint8Array>): Promise<ReadableStreamReadResult<Uint8Array>> => {
  try {
    return await reader.read()
  } catch {
    throw new ApiError('INVALID_INPUT', 400, INCOMPLETE_BODY_MESSAGE)
  }
}

const readBodyBytes = async (request: Request, maxBytes: number): Promise<Uint8Array> => {
  if (!request.body) return new Uint8Array()
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0
  for (;;) {
    const { done, value } = await readChunk(reader)
    if (done) break
    totalBytes += value.byteLength
    if (totalBytes > maxBytes) {
      await reader.cancel()
      throwPayloadTooLarge()
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export const readJsonBody = async (request: Request, maxBytes: number): Promise<unknown> => {
  const contentLength = Number(request.headers.get('content-length') ?? Number.NaN)
  if (Number.isFinite(contentLength) && contentLength > maxBytes) throwPayloadTooLarge()
  const bytes = await readBodyBytes(request, maxBytes)
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    throw new ApiError('INVALID_INPUT', 400, INVALID_JSON_MESSAGE)
  }
}

/** 브라우저는 교차 출처 `POST`에 항상 `Origin`을 붙이므로 `Origin` 없는 요청(서버 간, CLI)은 허용 */
export const assertAllowedOrigin = (request: Request, allowedOrigins: readonly string[]): void => {
  const origin = request.headers.get('origin')
  if (origin === null) return
  if (!allowedOrigins.includes(origin)) {
    throw new ApiError('FORBIDDEN_ORIGIN', 403, FORBIDDEN_ORIGIN_MESSAGE)
  }
}

export const parseDesignSystemInput = (body: unknown): INormalizedInput => {
  try {
    return normalizeInput(body)
  } catch (error) {
    if (error instanceof ZodError) {
      const issues = error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message }))
      throw new ApiError('INVALID_INPUT', 400, INVALID_INPUT_MESSAGE, issues)
    }
    throw error
  }
}

export const assertDesignSystemId = (id: string): void => {
  if (!isDesignSystemId(id)) {
    throw new ApiError('INVALID_INPUT', 400, INVALID_ID_MESSAGE, [{ path: 'id', message: INVALID_ID_MESSAGE }])
  }
}
