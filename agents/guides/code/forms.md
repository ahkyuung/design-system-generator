# 폼 (FORM)

React Hook Form + Zod로 폼을 만드는 방법. 생성기 입력 폼의 요구사항은 [domain/web.md](../domain/web.md) `WEB-01`, 입력 규칙은 [domain/input.md](../domain/input.md)가 정본이다.

## FORM-01. `useForm` 모양

폼 값 interface, `defaultValues`, `zodResolver`를 항상 함께 준다.

```tsx
// ✅
const form = useForm<IGeneratorFormValues>({
  defaultValues: GENERATOR_DEFAULT_VALUES,
  resolver: zodResolver(designSystemInputSchema),
})

// ❌ 기본값 없음 → 제어/비제어 전환 경고, 인라인 rules 검증
const form = useForm()
<Controller name='name' rules={{ required: true, maxLength: 32 }} />
```

- 폼 값 interface(`I<폼>FormValues`)는 스키마의 입력 타입과 같은 모양이어야 한다. 어긋나면 리졸버 타입 오류로 드러난다.
- 검증은 스키마에만 둔다. `register`·`Controller`의 `rules`를 쓰지 않는다.

검사: tsc, code-reviewer

## FORM-02. 기본값은 상수로

기본값은 `<기능>.constant.ts`의 상수로 두고 `satisfies`로 모양을 확인한다(`WEB-01` 기본값).

```ts
export const GENERATOR_DEFAULT_VALUES = {
  brandColor: '#2563eb',
  name: 'my-design-system',
  domain: 'finance',
  priceConvention: 'kr',
  radius: 'md',
} as const satisfies IGeneratorFormValues
```

검사: tsc, code-reviewer

## FORM-03. 스키마는 한 벌을 나눠 쓴다

- 서버와 화면이 같은 규칙을 써야 하면 같은 스키마를 import한다. 생성기 폼은 `@dsg/core`의 `designSystemInputSchema`를 그대로 쓴다(`WEB-01`). 웹에 규칙을 복사하지 않는다.
- 웹에만 있는 폼은 `<이름>.schema.ts`에 `<이름>Schema`로 두고 타입을 파생한다: `type TExportSettingsInput = z.infer<typeof exportSettingsSchema>`.
- API 경계를 넘는 객체 스키마는 `strict`로 모르는 필드를 거부한다(`INPUT` "모르는 필드는 거부").
- 열거 값은 상수를 넘긴다: `z.enum(RADII)` ([typescript.md](typescript.md) TS-02).

```ts
// ❌ 서버 스키마와 따로 노는 화면 규칙
const generatorFormSchema = z.object({ brandColor: z.string().regex(/^#[0-9a-f]{6}$/i), name: z.string().min(2) })
```

검사: code-reviewer

## FORM-04. 화면에서만 하는 정리는 입력 처리기에서

화면 편의를 위한 정리(붙여 넣은 값의 공백 제거, `#` 붙이기, `WEB-01`)는 입력 이벤트에서 값을 바꾼 뒤 `setValue`·`field.onChange`로 넣는다. 공유 스키마를 느슨하게 만들지 않는다(`INPUT-01`은 API에서 엄격해야 한다).

```tsx
// ✅
const handleHexPaste = (event: ClipboardEvent<HTMLInputElement>) => {
  event.preventDefault()
  field.onChange(toHexInputValue(event.clipboardData.getData('text')))
}

// ❌ 공유 스키마에 trim을 넣어 API까지 느슨해진다
brandColor: z.string().trim().regex(HEX_PATTERN)
```

검사: code-reviewer

## FORM-05. 네이티브 입력은 `register`, 그 밖은 `Controller`

- `<input>`·`<textarea>`처럼 DOM 입력이면 `register`.
- shadcn `RadioGroup`·`Select`, 색 선택기처럼 값을 props로 받는 컴포넌트는 `Controller`(또는 그것을 감싼 shadcn `FormField`).

```tsx
// ✅
<Input {...register('name')} />
<Controller control={control} name='radius' render={({ field }) => <RadioGroup value={field.value} onValueChange={field.onChange} />} />

// ❌ 제어 컴포넌트에 register — 값이 반영되지 않는다
<RadioGroup {...register('radius')} />
```

검사: code-reviewer

## FORM-06. 하위 필드 컴포넌트는 `useFormContext`

폼을 여러 컴포넌트로 나누면 루트에서 `<FormProvider {...form}>`로 감싸고, 하위에서 `useFormContext<IGeneratorFormValues>()`를 쓴다. `control`·`register`를 props로 내리지 않는다.

```tsx
// ✅
const { control } = useFormContext<IGeneratorFormValues>()
// ❌
<DomainField control={form.control} setValue={form.setValue} />
```

검사: code-reviewer

## FORM-07. 다른 필드에 따라 보이는 필드는 `useWatch`

렌더링에 쓰는 값은 `useWatch({ name })`로 구독한다. 렌더링 중 `watch()`나 `getValues()`로 읽지 않는다.

```tsx
// ✅ WEB-01: 금융일 때만 가격 관례
const domain = useWatch<IGeneratorFormValues, 'domain'>({ name: 'domain' })
const isFinance = domain === 'finance'
return isFinance ? <PriceConventionField /> : null
```

검사: code-reviewer

## FORM-08. 오류 표시

- 필드 오류 문구는 스키마가 정한 문구(`INPUT-01`, `INPUT-02`)를 그대로 보여준다. 컴포넌트에서 문구를 다시 쓰지 않는다.
- 문구는 필드 아래 글자로 보이고 `aria-describedby`로 입력과 연결한다. shadcn `FormMessage`를 쓰면 연결된다.
- 서버가 `INVALID_INPUT`의 `issues`를 돌려주면 `setError(issue.path, { message: issue.message })`로 해당 필드에 붙인다. 필드에 붙일 수 없는 오류는 폼 위 알림으로 보여주고 입력값을 유지한다(`WEB-02`, `E2E-GEN-13`).

검사: code-reviewer, E2E(`E2E-GEN-01`, `E2E-GEN-02`)

## FORM-09. 제출

- `form.handleSubmit(handleValidSubmit)`으로 제출한다. 검증된 값만 핸들러에 온다.
- 요청 중에는 제출 버튼을 `disabled={isPending}`으로 막고 "생성 중…"을 보여준다(`WEB-02`).
- 성공 후 이동은 `mutate`의 호출 콜백에서 한다([state.md](state.md) STATE-05).

```tsx
<form onSubmit={form.handleSubmit(handleValidSubmit)}>
  <Button type='submit' disabled={isPending}>{isPending ? '생성 중…' : '생성하기'}</Button>
</form>
```

검사: code-reviewer
