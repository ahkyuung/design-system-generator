import { describe, expect, it } from 'vitest'

import { formatCopyStatus, toInstallCommand, toInstallCommands, writeClipboardText } from './export.util'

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
    [true, 'file', '복사됨: src/styles/theme.css'],
    [false, 'file', '복사하지 못했습니다: src/styles/theme.css. 코드 영역을 선택해 직접 복사해 주세요'],
    [false, 'command', '복사하지 못했습니다: src/styles/theme.css. 명령 글자를 선택해 직접 복사해 주세요'],
  ] as const)('복사 성공이 %s이고 대상이 %s이면 %j를 알린다', (isCopied, target, expected) => {
    const message = formatCopyStatus('src/styles/theme.css', isCopied, target)

    expect(message).toBe(expected)
  })
})

describe('writeClipboardText (WEB-06)', () => {
  it('클립보드에 쓰면 true다', async () => {
    const written: string[] = []

    const isCopied = await writeClipboardText('theme', { writeText: async text => void written.push(text) })

    expect(isCopied).toBe(true)
    expect(written).toEqual(['theme'])
  })

  it('권한이 거부되면 던지지 않고 false다', async () => {
    const isCopied = await writeClipboardText('theme', { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) })

    expect(isCopied).toBe(false)
  })

  it('clipboard가 없으면(안전하지 않은 출처) false다', async () => {
    expect(await writeClipboardText('theme', undefined)).toBe(false)
  })
})
