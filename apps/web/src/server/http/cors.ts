import 'server-only'

export const PUBLIC_READ_HEADERS = { 'Access-Control-Allow-Origin': '*' } as const

const CREATE_ALLOWED_METHODS = 'POST, OPTIONS'
const CREATE_ALLOWED_HEADERS = 'Content-Type'

export const toCreateCorsHeaders = (request: Request, allowedOrigins: readonly string[]): Headers => {
  const headers = new Headers({ Vary: 'Origin' })
  const origin = request.headers.get('origin')
  if (origin !== null && allowedOrigins.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Methods', CREATE_ALLOWED_METHODS)
    headers.set('Access-Control-Allow-Headers', CREATE_ALLOWED_HEADERS)
  }
  return headers
}
