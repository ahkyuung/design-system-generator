// 모르는 키워드는 넘기지 않고 던짐(검증이 빠진 채 통과 방지). https://json-schema.org/draft-07/json-schema-validation

export type TJsonSchema = boolean | IJsonSchemaObject

export interface IJsonSchemaObject {
  $schema?: string
  $ref?: string
  title?: string
  description?: string
  default?: unknown
  type?: string | string[]
  enum?: unknown[]
  const?: unknown
  properties?: Record<string, TJsonSchema>
  required?: string[]
  additionalProperties?: TJsonSchema
  items?: TJsonSchema
  if?: TJsonSchema
  then?: TJsonSchema
  else?: TJsonSchema
  allOf?: TJsonSchema[]
  anyOf?: TJsonSchema[]
  oneOf?: TJsonSchema[]
  not?: TJsonSchema
  definitions?: Record<string, TJsonSchema>
}

const SUPPORTED_KEYWORDS = new Set([
  '$schema',
  '$ref',
  'title',
  'description',
  'default',
  'type',
  'enum',
  'const',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'if',
  'then',
  'else',
  'allOf',
  'anyOf',
  'oneOf',
  'not',
  'definitions',
])

const LOCAL_REF_PREFIX = '#/definitions/'

interface IValidationContext {
  root: TJsonSchema
  refs: Readonly<Record<string, TJsonSchema>>
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const matchesType = (value: unknown, type: string): boolean => {
  switch (type) {
    case 'object':
      return isPlainObject(value)
    case 'array':
      return Array.isArray(value)
    case 'string':
      return typeof value === 'string'
    case 'number':
      return typeof value === 'number' && Number.isFinite(value)
    case 'integer':
      return Number.isInteger(value)
    case 'boolean':
      return typeof value === 'boolean'
    case 'null':
      return value === null
    default:
      throw new Error(`지원하지 않는 type: ${type}`)
  }
}

const isJsonEqual = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => isJsonEqual(item, b[index]))
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a)
    return keys.length === Object.keys(b).length && keys.every(key => key in b && isJsonEqual(a[key], b[key]))
  }
  return a === b
}

const resolveRef = (ref: string, context: IValidationContext): IValidationContext & { schema: TJsonSchema } => {
  if (ref.startsWith(LOCAL_REF_PREFIX)) {
    const name = ref.slice(LOCAL_REF_PREFIX.length)
    const definitions = typeof context.root === 'object' ? context.root.definitions : undefined
    const schema = definitions?.[name]
    if (schema === undefined) throw new Error(`찾을 수 없는 $ref: ${ref}`)
    return { ...context, schema }
  }
  const external = context.refs[ref]
  if (external === undefined) throw new Error(`저장하지 않은 외부 $ref: ${ref}`)
  return { ...context, root: external, schema: external }
}

const validateAt = (schema: TJsonSchema, value: unknown, path: string, context: IValidationContext): string[] => {
  if (schema === true) return []
  if (schema === false) return [`${path}: 허용되지 않는 값`]
  const unsupported = Object.keys(schema).filter(keyword => !SUPPORTED_KEYWORDS.has(keyword))
  if (unsupported.length > 0) throw new Error(`지원하지 않는 키워드: ${unsupported.join(', ')}`)

  if (schema.$ref !== undefined) {
    const resolved = resolveRef(schema.$ref, context)
    return validateAt(resolved.schema, value, path, resolved)
  }

  const errors: string[] = []
  const types = schema.type === undefined ? [] : [schema.type].flat()
  if (types.length > 0 && !types.some(type => matchesType(value, type))) {
    return [`${path}: ${types.join(' | ')} 타입이어야 합니다`]
  }
  if (schema.enum !== undefined && !schema.enum.some(candidate => isJsonEqual(candidate, value))) {
    errors.push(`${path}: ${JSON.stringify(schema.enum)} 중 하나여야 합니다 (받은 값 ${JSON.stringify(value)})`)
  }
  if (schema.const !== undefined && !isJsonEqual(schema.const, value)) {
    errors.push(`${path}: ${JSON.stringify(schema.const)}이어야 합니다`)
  }

  if (isPlainObject(value)) {
    for (const key of schema.required ?? []) {
      if (!(key in value)) errors.push(`${path}: 필수 키 ${key}가 없습니다`)
    }
    const properties = schema.properties ?? {}
    for (const [key, item] of Object.entries(value)) {
      const propertySchema = properties[key]
      if (propertySchema !== undefined) {
        errors.push(...validateAt(propertySchema, item, `${path}.${key}`, context))
      } else if (schema.additionalProperties !== undefined) {
        errors.push(...validateAt(schema.additionalProperties, item, `${path}.${key}`, context))
      }
    }
  }

  if (Array.isArray(value) && schema.items !== undefined) {
    const itemSchema = schema.items
    value.forEach((item, index) => {
      errors.push(...validateAt(itemSchema, item, `${path}[${index}]`, context))
    })
  }

  const isValid = (subschema: TJsonSchema) => validateAt(subschema, value, path, context).length === 0
  if (schema.if !== undefined) {
    const branch = isValid(schema.if) ? schema.then : schema.else
    if (branch !== undefined) errors.push(...validateAt(branch, value, path, context))
  }
  for (const subschema of schema.allOf ?? []) {
    errors.push(...validateAt(subschema, value, path, context))
  }
  if (schema.anyOf !== undefined && !schema.anyOf.some(isValid)) {
    errors.push(`${path}: anyOf 중 어느 것에도 맞지 않습니다`)
  }
  if (schema.oneOf !== undefined && schema.oneOf.filter(isValid).length !== 1) {
    errors.push(`${path}: oneOf 중 정확히 하나에 맞아야 합니다`)
  }
  if (schema.not !== undefined && isValid(schema.not)) {
    errors.push(`${path}: not 스키마에 맞으면 안 됩니다`)
  }
  return errors
}

export const validateJsonSchema = (schema: TJsonSchema, value: unknown, refs: Readonly<Record<string, TJsonSchema>> = {}): string[] =>
  validateAt(schema, value, '$', { root: schema, refs })
