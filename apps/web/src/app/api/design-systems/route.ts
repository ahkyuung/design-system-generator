import { getServerEnv } from '@/server/env'
import { toErrorResponse } from '@/server/http/apiError'
import { toCreateCorsHeaders } from '@/server/http/cors'
import { toDesignSystemResponse } from '@/server/http/designSystemResponse'
import { assertAllowedOrigin, MAX_BODY_BYTES, parseDesignSystemInput, readJsonBody } from '@/server/http/request'
import { createDesignSystem } from '@/server/services/designSystemService'

export async function POST(request: Request) {
  let corsHeaders: Headers | undefined
  try {
    const { ALLOWED_ORIGINS, NEXT_PUBLIC_SITE_URL } = getServerEnv()
    corsHeaders = toCreateCorsHeaders(request, ALLOWED_ORIGINS)
    assertAllowedOrigin(request, ALLOWED_ORIGINS)
    const body = await readJsonBody(request, MAX_BODY_BYTES)
    const input = parseDesignSystemInput(body)
    const { isCreated, designSystem } = await createDesignSystem(input)
    return Response.json(toDesignSystemResponse(designSystem, NEXT_PUBLIC_SITE_URL), { status: isCreated ? 201 : 200, headers: corsHeaders })
  } catch (error) {
    return toErrorResponse(error, corsHeaders)
  }
}

export async function OPTIONS(request: Request) {
  try {
    const { ALLOWED_ORIGINS } = getServerEnv()
    assertAllowedOrigin(request, ALLOWED_ORIGINS)
    return new Response(null, { status: 204, headers: toCreateCorsHeaders(request, ALLOWED_ORIGINS) })
  } catch (error) {
    return toErrorResponse(error)
  }
}
