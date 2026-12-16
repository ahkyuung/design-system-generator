// DS002 통과: 색은 토큰 유틸리티로, 임의 값 없음
export function Notice() {
  return (
    <div className='bg-background text-foreground hover:bg-accent hover:text-accent-foreground'>
      <p className='bg-muted text-muted-foreground border border-input'>안내</p>
    </div>
  )
}
