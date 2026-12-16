import 'server-only'

import { z } from 'zod'

const TRAILING_SLASHES = /\/+$/

const isUrl = (value: string) => URL.canParse(value)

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
      z.array(z.string().refine(isUrl, 'ALLOWED_ORIGINS의 항목이 URL 형식이 아닙니다').transform(toOrigin)).min(1, 'ALLOWED_ORIGINS가 비어 있습니다')
    ),
  NEXT_PUBLIC_SITE_URL: z
    .string({ error: 'NEXT_PUBLIC_SITE_URL이 없습니다' })
    .refine(isUrl, 'NEXT_PUBLIC_SITE_URL이 URL 형식이 아닙니다')
    .transform(value => value.replace(TRAILING_SLASHES, '')),
})

export type TServerEnv = z.output<typeof serverEnvSchema>

/** 불러올 때가 아니라 부를 때 검증함. `next build`는 환경변수 없이 라우트 모듈을 불러올 수 있음 */
export const getServerEnv = (): TServerEnv =>
  serverEnvSchema.parse({
    DATABASE_URL: process.env.DATABASE_URL,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  })
