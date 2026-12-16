# Security context: design-system-generator

<!--
security-audit 스킬이 읽는 조직 맥락 파일이다(.claude/skills/security-audit/ORG-CONTEXT-TEMPLATE.md 형식).
각 `## ` 절이 한 주제이고, `Signals:` 줄의 단어가 코드에 많이 나오는 검토 묶음에 그 주제가 붙는다(묶음당 최대 2KB).
코드만 읽어서는 알 수 없는 사실과 확인할 질문만 적는다. 위협 전체 목록은 agents/guides/security-audit.md.
-->

## Public API without authentication
Signals: route, request, origin, cors, post, allowed_origins, headers
- There is no login. `POST /api/design-systems` is limited only by `ALLOWED_ORIGINS` (exact-match list from env; on Vercel Preview only, `apps/web/src/server/env.ts` also adds the deployment's own `https://$VERCEL_BRANCH_URL` and `https://$VERCEL_URL`); every `GET` under `/api/design-systems/:id` and `/registry/**` is public with `Access-Control-Allow-Origin: *` by design (API-08). Does any non-GET handler skip the origin check, or does any GET return data other than files regenerated from the stored input?
- No rate limiting exists in v0.1 (accepted risk SEC-03, mitigated later at the Vercel firewall). Report missing rate limits as known, not as new findings.

## Input that flows into generated files
Signals: name, hex, input, schema, zod, template, generate, theme, css, registry
- User input is only `hex`, `name` (`^[a-z][a-z0-9-]{1,31}$`), `domain`, `priceConvention`, `radius` (spec INPUT-01..04). `name` is embedded into CSS comments, Markdown titles, JSON and a generated Node script. Does every path from the request body to a generated file go through the strict zod schema first, on the server?
- Request bodies are capped at 2 KB (API-09). Is the limit enforced before parsing?

## Database access
Signals: drizzle, sql, db, repository, insert, select, database_url
- Postgres on Supabase via Drizzle; queries live only in `apps/web/src/server/repositories`. The only table stores the normalized input, generator major version and timestamp — no personal data. Is there any `sql.raw` or string-built query, or a DB call outside repositories?
- Agents and tests use local Postgres only; production credentials exist only in Vercel env. A finding that needs production access to verify goes to the owner.

## Generated checker script run by users
Signals: checker, check_design_rules, script, child_process, fs, readdir
- `check-design-rules.mjs` is shipped to users who run it in their own projects. It must use Node builtins only, read files, never write, never spawn processes or use the network (CHK-07). Any spawn, network call, eval, or write is a high-severity finding.

## Secrets
Signals: env, secret, key, token, next_public, jev_api_key
- Secrets: `DATABASE_URL`, `JEV_API_KEY` (harness only). They come from Vercel env or GitHub Secrets, never from the repo. `NEXT_PUBLIC_*` values are public by definition. Does any server-only value reach a client component, a log line, or an error response?
