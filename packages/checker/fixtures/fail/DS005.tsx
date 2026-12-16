// DS005 실패: 인라인 style의 색 속성
export function Bar({ fill }: { fill: string }) {
  return (
    <div style={{ color: '#333', backgroundColor: 'white' }}>
      <span style={{ borderColor: 'red', background: 'linear-gradient(#fff, #000)' }}>막대</span>
      <svg style={{ fill, stroke: '#000' }} />
    </div>
  )
}
