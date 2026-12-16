const RESULT_SECTIONS = [
  { id: 'preview', label: '미리보기' },
  { id: 'palette', label: '팔레트' },
  { id: 'report', label: '대비 리포트' },
  { id: 'files', label: '결과물 파일' },
] as const

export default function ResultNav() {
  return (
    <nav aria-label='결과 구역'>
      <ul className='flex flex-wrap gap-x-4 gap-y-2 text-sm'>
        {RESULT_SECTIONS.map(section => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className='rounded-sm text-foreground underline underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-3 focus-visible:ring-ring/50'
            >
              {section.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
