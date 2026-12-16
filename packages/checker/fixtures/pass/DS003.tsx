// DS003 통과: tokens에 있는 색 이름만 사용
export function Alert() {
  return (
    <div className='bg-destructive text-destructive-foreground border-border ring-ring'>
      <p className='bg-secondary text-secondary-foreground bg-popover text-popover-foreground'>경고</p>
    </div>
  )
}
