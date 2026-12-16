export default function GeneratorPage() {
  return (
    <section aria-labelledby='intro-title' className='flex flex-col gap-2 rounded-lg border border-dashed border-border p-6'>
      <h2 id='intro-title' className='text-xl font-semibold'>
        결과
      </h2>
      <p className='text-sm text-muted-foreground'>
        브랜드 색과 옵션을 고르고 생성하기를 누르면 미리보기, 팔레트, 대비 리포트, 결과물 파일이 여기에 나온다.
      </p>
    </section>
  )
}
