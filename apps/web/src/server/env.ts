import 'server-only'

import { z } from 'zod'

import { normalizeSiteUrl } from '@/lib/api/registryUrl'

const ORIGIN_PROTOCOLS = ['http:', 'https:']

const isUrl = (value: string) => URL.canParse(value)

// file:·data: 주소의 origin은 'null'이라 그대로 두면 Origin: null 요청(샌드박스 iframe 등)이 허용됨
const isHttpOrigin = (value: string) => isUrl(value) && ORIGIN_PROTOCOLS.includes(new URL(value).protocol)

const toOrigin = (value: string) => new URL(value).origin

const serverEnvSchema = z.object({
  DATABASE_URL: z.string({ error: 'DATABASE_URL이 없습니다' }).refine(isUrl, 'DATABASE_URL이 URL 형식이 아닙니다'),
  ALLOWED_ORIGINS: z
    .string({ error: 'ALLOWED_ORIGINS가 없습니다' })
    .transform(value =>
      value
        .split(',')
        .map(origin => origin.trim())
        .filter(origin => origin.length > 0)
    )
    .pipe(
      z
        .array(
          z
            .string()
            .refine(isUrl, 'ALLOWED_ORIGINS의 항목이 URL 형식이 아닙니다')
            .refine(isHttpOrigin, 'ALLOWED_ORIGINS의 항목은 http(s) 출처여야 합니다')
            .transform(toOrigin)
        )
        .min(1, 'ALLOWED_ORIGINS가 비어 있습니다')
    ),
  NEXT_PUBLIC_SITE_URL: z
    .string({ error: 'NEXT_PUBLIC_SITE_URL이 없습니다' })
    .refine(isUrl, 'NEXT_PUBLIC_SITE_URL이 URL 형식이 아닙니다')
    .transform((value, context) => {
      const normalized = normalizeSiteUrl(value)
      if (normalized !== null) return normalized
      context.addIssue({ code: 'custom', message: 'NEXT_PUBLIC_SITE_URL은 쿼리·해시·사용자 정보가 없는 http(s) 주소여야 합니다' })
      return z.NEVER
    }),
  DATABASE_CA_CERT: z.string().optional(),
})

export type TServerEnv = z.output<typeof serverEnvSchema>

type TEnvSource = Readonly<Record<string, string | undefined>>

/** Preview 주소는 배포마다 달라 Vercel이 채우는 값(프로토콜 없는 도메인)으로 만듦 @see https://vercel.com/docs/environment-variables/system-environment-variables */
const toPreviewOrigins = (source: TEnvSource): string[] => {
  if (source.VERCEL_ENV !== 'preview') return []
  return [source.VERCEL_BRANCH_URL, source.VERCEL_URL]
    .filter((host): host is string => host !== undefined && host.trim().length > 0)
    .map(host => `https://${host.trim()}`)
}

export const toServerEnvInput = (source: TEnvSource) => {
  const previewOrigins = toPreviewOrigins(source)
  const originParts = [source.ALLOWED_ORIGINS, ...previewOrigins].filter((part): part is string => part !== undefined)
  return {
    DATABASE_URL: source.DATABASE_URL,
    ALLOWED_ORIGINS: originParts.length > 0 ? originParts.join(',') : undefined,
    NEXT_PUBLIC_SITE_URL: source.NEXT_PUBLIC_SITE_URL ?? previewOrigins[0],
    DATABASE_CA_CERT: source.DATABASE_CA_CERT,
  }
}

/** `next build`는 환경변수 없이 라우트 모듈을 불러오므로 호출 시점에 검증 */
export const getServerEnv = (): TServerEnv =>
  serverEnvSchema.parse(
    toServerEnvInput({
      DATABASE_URL: process.env.DATABASE_URL,
      ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
      // 이름을 그대로 적어야 Next.js가 빌드 때 값을 넣음(`process.env[name]`은 제외)
      NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
      VERCEL_ENV: process.env.VERCEL_ENV,
      VERCEL_URL: process.env.VERCEL_URL,
      VERCEL_BRANCH_URL: process.env.VERCEL_BRANCH_URL,
      DATABASE_CA_CERT: process.env.DATABASE_CA_CERT,
    })
  )
