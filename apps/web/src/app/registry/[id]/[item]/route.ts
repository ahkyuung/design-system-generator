import { toErrorResponse } from '@/server/http/apiError'
import { PUBLIC_READ_HEADERS } from '@/server/http/cors'
import { assertDesignSystemId } from '@/server/http/request'
import { loadRegistryDocument } from '@/server/services/designSystemService'

interface IRegistryRouteContext {
  params: Promise<{ id: string; item: string }>
}

export async function GET(_request: Request, { params }: IRegistryRouteContext) {
  try {
    const { id, item } = await params
    assertDesignSystemId(id)
    const document = await loadRegistryDocument(id, item)
    return Response.json(document, { headers: PUBLIC_READ_HEADERS })
  } catch (error) {
    return toErrorResponse(error, PUBLIC_READ_HEADERS)
  }
}
