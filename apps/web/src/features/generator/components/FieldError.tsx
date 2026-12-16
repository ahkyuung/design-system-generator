interface IFieldErrorProps {
  id: string
  message: string | undefined
}

export default function FieldError({ id, message }: IFieldErrorProps) {
  if (message === undefined) return null

  return (
    <p id={id} className='text-sm text-destructive'>
      {message}
    </p>
  )
}
