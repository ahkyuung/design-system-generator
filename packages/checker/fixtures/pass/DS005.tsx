// DS005 통과: style에는 색이 아닌 속성과 CSS 변수 주입만 사용
export function Bar({ width, brand }: { width: number; brand: string }) {
  return (
    <div style={{ width, height: 8, '--primary': brand }} className='bg-primary'>
      <span style={{ transform: `translateX(${width}px)`, opacity: 0.5 }}>막대</span>
    </div>
  )
}
