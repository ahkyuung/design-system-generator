// DS006 실패: 도메인 컴포넌트 폴더 밖에서 도메인 토큰 직접 사용
export function Row() {
  return (
    <div className='flex items-center gap-2'>
      <span className='text-price-up'>+1,200</span>
      <span className='bg-status-success text-status-success-foreground'>출금 가능</span>
    </div>
  )
}
