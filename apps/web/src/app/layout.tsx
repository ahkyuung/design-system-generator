import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import './globals.css'

interface IRootLayoutProps {
  children: ReactNode
}

export const metadata: Metadata = {
  title: 'design-system-generator',
  description: '브랜드 색 하나로 AI 코딩 에이전트가 따라 만들 수 있는 디자인 시스템 묶음을 생성한다',
}

export default function RootLayout({ children }: IRootLayoutProps) {
  return (
    <html lang='ko'>
      <body className='min-h-screen bg-background font-sans text-foreground antialiased'>{children}</body>
    </html>
  )
}
