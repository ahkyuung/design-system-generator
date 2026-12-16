import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const FIXTURES_DIR = join(dirname(fileURLToPath(import.meta.url)), 'fixtures')

export const loadFixture = (name: string): unknown => JSON.parse(readFileSync(join(FIXTURES_DIR, name), 'utf8'))

export const makeTempRoot = (): string => mkdtempSync(join(tmpdir(), 'jev-test-'))

export interface IFetchCall {
  url: string
  method: string
  body?: string
  headers?: Record<string, string>
}

export type TRoute = (call: IFetchCall) => unknown

export const createFakeFetch = (route: TRoute): { fetchImpl: typeof fetch; calls: IFetchCall[] } => {
  const calls: IFetchCall[] = []
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const call: IFetchCall = {
      url,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? init.body : undefined,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
    }
    calls.push(call)
    const result = route(call)
    if (result instanceof Response) return result
    return new Response(JSON.stringify(result), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  return { fetchImpl, calls }
}

export const NO_NETWORK = createFakeFetch(() => {
  throw new Error('테스트에서 네트워크를 쓰면 안 된다')
}).fetchImpl
