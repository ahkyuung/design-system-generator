// DS002 실패: 임의 색 값. 임의 값이기도 하지만(DS004) DS002만 보고
export function Banner() {
  return (
    <div className='bg-[#ffffff] text-[rgb(0,0,0)] border-[oklch(0.5_0.1_200)]'>
      <p className='hover:bg-[#fff] dark:text-[hsl(210,40%,98%)] fill-[color:#333] [color:red]'>배너</p>
      <p className='border-[1px_solid_red] bg-[image:linear-gradient(red,blue)]'>합성 값 속 색 이름</p>
    </div>
  )
}
