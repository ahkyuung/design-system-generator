import { getServerEnv } from '@/server/env'
import { toErrorResponse } from '@/server/http/apiError'
import { PUBLIC_READ_HEADERS } from '@/server/http/cors'
import { toDesignSystemResponse } from '@/server/http/designSystemResponse'
import { assertDesignSystemId } from '@/server/http/request'
import { loadDesignSystem } from '@/server/services/designSystemService'

interface IDesignSystemRouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, { params }: IDesignSystemRouteContext) {
  try {
    const { id } = await params
    assertDesignSystemId(id)
    const designSystem = await loadDesignSystem(id)
    return Response.json(toDesignSystemResponse(designSystem, getServerEnv().NEXT_PUBLIC_SITE_URL), { headers: PUBLIC_READ_HEADERS })
  } catch (error) {
    return toErrorResponse(error, PUBLIC_READ_HEADERS)
  }
}
