import { describe, expect, it } from 'vitest'

import { formatCopyStatus, toInstallCommand, toInstallCommands } from './export.util'

describe('toInstallCommand (WEB-06, API-05)', () => {
  it('npx shadcn@latest add <항목 URL> 형식이다', () => {
    const command = toInstallCommand('http://localhost:3100/registry/0123456789abcdef/theme.json')

    expect(command).toBe('npx shadcn@latest add http://localhost:3100/registry/0123456789abcdef/theme.json')
  })
})

describe('toInstallCommands (WEB-06)', () => {
  it('레지스트리 항목 순서대로 항목마다 명령을 만든다', () => {
    const registry = {
      index: 'http://localhost:3100/registry/0123456789abcdef/registry.json',
      items: {
        theme: 'http://localhost:3100/registry/0123456789abcdef/theme.json',
        rules: 'http://localhost:3100/registry/0123456789abcdef/rules.json',
      },
    }

    const commands = toInstallCommands(registry)

    expect(commands).toEqual([
      { slug: 'theme', command: 'npx shadcn@latest add http://localhost:3100/registry/0123456789abcdef/theme.json' },
      { slug: 'rules', command: 'npx shadcn@latest add http://localhost:3100/registry/0123456789abcdef/rules.json' },
    ])
  })
})

describe('formatCopyStatus (WEB-06)', () => {
  it.each([
    [true, '복사됨: src/styles/theme.css'],
    [false, '복사하지 못했습니다: src/styles/theme.css'],
  ])('복사 성공이 %s이면 %j를 알린다', (isCopied, expected) => {
    const message = formatCopyStatus('src/styles/theme.css', isCopied)

    expect(message).toBe(expected)
  })
})
