const RULES: readonly (readonly [RegExp, string])[] = [
  [/-----BEGIN [A-Z0-9 ]+-----[\s\S]*?(?:-----END [A-Z0-9 ]+-----|$)/g, '[가림:PEM]'],
  [/\b([A-Za-z_][A-Za-z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD)[A-Za-z0-9_]*[ \t]*=[ \t]*)("[^"\n]*"|'[^'\n]*'|[^\s"']+)/gi, '$1[가림:값]'],
  [/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1[가림:접속정보]@'],
  [/\bBearer[ \t]+[A-Za-z0-9\-._~+/]+=*/g, 'Bearer [가림:토큰]'],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, '[가림:JWT]'],
  [/\bsk-[A-Za-z0-9_-]{16,}/g, '[가림:토큰]'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, '[가림:토큰]'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, '[가림:토큰]'],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, '[가림:AWS키]'],
]

export const redactSecrets = (text: string): string => RULES.reduce((current, [pattern, replacement]) => current.replace(pattern, replacement), text)
