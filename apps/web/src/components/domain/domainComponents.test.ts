import type { ComponentType } from 'react'
import * as React from 'react'
import * as jsxRuntime from 'react/jsx-runtime'

import { generate, STATUSES } from '@dsg/core'

import { readFileSync } from 'node:fs'
import * as classVarianceAuthority from 'class-variance-authority'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { cn } from '@/lib/utils'

import { PriceText } from './price-text'
import { StatusBadge } from './status-badge'

// 템플릿 문자열을 TypeScript로 옮겨 실제로 렌더링하고, 같은 props에서 두 구현의 클래스 목록과 마크업을 비교함

const FINANCE_RESULT = generate({ brandColor: '#2563eb', name: 'acme-bank', domain: 'finance', priceConvention: 'kr' })

const STATUS_BADGE_PATH = 'src/components/domain/status-badge.tsx'
const PRICE_TEXT_PATH = 'src/components/domain/price-text.tsx'

const findTemplate = (path: string): string => {
  const file = FINANCE_RESULT.files.find(candidate => candidate.path === path)
  if (!file) throw new Error(`생성 결과에 ${path}가 없습니다`)
  return file.content
}

/** 대상 프로젝트의 유틸 `cn`은 앱의 `cn`과 같은 구현임(clsx + tailwind-merge) */
const TEMPLATE_MODULES: Readonly<Record<string, unknown>> = {
  react: React,
  'react/jsx-runtime': jsxRuntime,
  'class-variance-authority': classVarianceAuthority,
  '@/lib/utils': { cn },
}

const loadTemplate = (source: string): Record<string, unknown> => {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  })
  const requireTemplateModule = (name: string) => {
    if (!(name in TEMPLATE_MODULES)) throw new Error(`템플릿이 알 수 없는 모듈을 import한다: ${name}`)
    return TEMPLATE_MODULES[name]
  }
  const templateModule = { exports: {} as Record<string, unknown> }
  new Function('require', 'module', 'exports', outputText)(requireTemplateModule, templateModule, templateModule.exports)
  return templateModule.exports
}

const getTemplateComponent = (source: string, name: string) => {
  const component = loadTemplate(source)[name]
  if (typeof component !== 'function') throw new Error(`템플릿에 ${name} 컴포넌트가 없습니다`)
  // 템플릿은 문자열이라 타입이 없다. 같은 props로 렌더링해 결과를 비교하는 것이 이 테스트의 목적이다
  return component as ComponentType<Record<string, unknown>>
}

const render = (component: ComponentType<Record<string, unknown>>, props: Record<string, unknown>) =>
  renderToStaticMarkup(React.createElement(component, props))

const toClassLists = (markup: string): string[][] => [...markup.matchAll(/class="([^"]*)"/g)].map(match => (match[1] ?? '').split(/\s+/))

const toPropsSignature = (source: string, interfacePattern: RegExp): string[] => {
  const match = interfacePattern.exec(source)
  if (!match) throw new Error(`props interface를 찾지 못했습니다: ${interfacePattern}`)
  const extendsClause = (match[1] ?? '').replace(/"/g, "'")
  const members = [...(match[2] ?? '').matchAll(/^\s+(\w+)(\??):/gm)].map(member => `${member[1]}${member[2]}`)
  return [extendsClause, ...members]
}

const readAppSource = (fileName: string) => readFileSync(new URL(`./${fileName}`, import.meta.url), 'utf8')

const formatWon = (value: number) => `${value.toLocaleString('ko-KR')}원`

describe('StatusBadge 앱 구현 = 생성 템플릿 (WEB-03, OUT-06)', () => {
  const template = findTemplate(STATUS_BADGE_PATH)
  const TemplateStatusBadge = getTemplateComponent(template, 'StatusBadge')
  // 템플릿 컴포넌트와 같은 props 객체로 렌더링하려고 props 타입을 지운다
  const AppStatusBadge = StatusBadge as unknown as ComponentType<Record<string, unknown>>

  it.each(STATUSES)('status가 %s이면 클래스 목록과 마크업이 같다', status => {
    const props = { status, children: '출금 가능' }

    const appMarkup = render(AppStatusBadge, props)

    expect(toClassLists(appMarkup)).toEqual(toClassLists(render(TemplateStatusBadge, props)))
    expect(appMarkup).toBe(render(TemplateStatusBadge, props))
  })

  it('status를 생략하면 두 구현 모두 neutral이고, className은 마지막에 합쳐진다', () => {
    const props = { children: '대기 중', className: 'px-3' }

    const appMarkup = render(AppStatusBadge, props)

    expect(appMarkup).toBe(render(TemplateStatusBadge, props))
    expect(appMarkup).toContain('data-status="neutral"')
    expect(toClassLists(appMarkup)[0]).toContain('px-3')
    expect(toClassLists(appMarkup)[0]).not.toContain('px-2')
  })

  it('props 시그니처(상속 타입, 속성 이름, 선택 여부)가 같다', () => {
    const appSignature = toPropsSignature(readAppSource('status-badge.tsx'), /interface IStatusBadgeProps (extends [^{]+)\{([\s\S]*?)\n\}/)

    expect(appSignature).toEqual(toPropsSignature(template, /interface StatusBadgeProps (extends [^{]+)\{([\s\S]*?)\n\}/))
  })
})

describe('PriceText 앱 구현 = 생성 템플릿 (WEB-03, OUT-06)', () => {
  const template = findTemplate(PRICE_TEXT_PATH)
  const TemplatePriceText = getTemplateComponent(template, 'PriceText')
  // 템플릿 컴포넌트와 같은 props 객체로 렌더링하려고 props 타입을 지운다
  const AppPriceText = PriceText as unknown as ComponentType<Record<string, unknown>>

  it.each([
    [1200, true],
    [-1200, true],
    [0, true],
    [1200, false],
    [-1200, false],
    [0, false],
  ])('value %s, showSign %s이면 클래스 목록과 마크업이 같다', (value, showSign) => {
    const props = { value, showSign, format: formatWon }

    const appMarkup = render(AppPriceText, props)

    expect(toClassLists(appMarkup)).toEqual(toClassLists(render(TemplatePriceText, props)))
    expect(appMarkup).toBe(render(TemplatePriceText, props))
  })

  it.each([
    [1200, 'text-price-up'],
    [-1200, 'text-price-down'],
    [0, 'text-price-flat'],
  ])('value %s이면 %s와 tabular-nums를 쓴다 (OUT-06)', (value, expectedClass) => {
    const appMarkup = render(AppPriceText, { value })

    expect(toClassLists(appMarkup)[0]).toEqual(['tabular-nums', expectedClass])
  })

  it('format을 생략해도 두 구현의 마크업이 같다', () => {
    const appMarkup = render(AppPriceText, { value: -3.5 })

    expect(appMarkup).toBe(render(TemplatePriceText, { value: -3.5 }))
  })

  it('props 시그니처(상속 타입, 속성 이름, 선택 여부)가 같다', () => {
    const appSignature = toPropsSignature(readAppSource('price-text.tsx'), /interface IPriceTextProps (extends [^{]+)\{([\s\S]*?)\n\}/)

    expect(appSignature).toEqual(toPropsSignature(template, /interface PriceTextProps (extends [^{]+)\{([\s\S]*?)\n\}/))
  })
})
