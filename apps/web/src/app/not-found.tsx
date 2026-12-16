import Link from 'next/link'

export default function NotFound() {
  return (
    <main className='mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center gap-4 px-4'>
      <h1 className='text-2xl font-semibold'>찾을 수 없습니다</h1>
      <p className='text-sm text-muted-foreground'>주소가 틀렸거나 없는 디자인 시스템입니다. 새로 생성해 보세요.</p>
      <Link href='/' className='rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50'>
        생성기로 가기
      </Link>
    </main>
  )
}
