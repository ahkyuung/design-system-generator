import { GET as getDesignSystemRoute } from '@/app/api/design-systems/[id]/route'
import { POST as postDesignSystemRoute } from '@/app/api/design-systems/route'
import { GET as getRegistryRoute } from '@/app/registry/[id]/[item]/route'
import type { IDesignSystemResponse } from '@/lib/api/designSystem.interface'

import { TEST_SITE_URL } from '../testEnv'

export const callCreateRoute = (body: unknown, headers: Record<string, string> = {}): Promise<Response> =>
  postDesignSystemRoute(
    new Request(`${TEST_SITE_URL}/api/design-systems`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json', ...headers },
    })
  )

export const createForTest = async (body: unknown): Promise<IDesignSystemResponse> => {
  const response = await callCreateRoute(body)
  if (response.status !== 201 && response.status !== 200) {
    throw new Error(`생성 준비 실패: ${response.status} ${await response.text()}`)
  }
  return response.json()
}

export const callReadRoute = (id: string): Promise<Response> =>
  getDesignSystemRoute(new Request(`${TEST_SITE_URL}/api/design-systems/${id}`), { params: Promise.resolve({ id }) })

export const callRegistryRoute = (id: string, item: string): Promise<Response> =>
  getRegistryRoute(new Request(`${TEST_SITE_URL}/registry/${id}/${item}`), { params: Promise.resolve({ id, item }) })
