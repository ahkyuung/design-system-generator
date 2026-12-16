import { SHADCN_REGISTRY_ITEM_SCHEMA, SHADCN_REGISTRY_SCHEMA, SHADCN_SCHEMA_REFS } from '../../apps/web/src/test/__fixtures__/shadcnSchemas'
import { validateJsonSchema } from '../../apps/web/src/test/jsonSchema'

export const validateRegistryItem = (value: unknown): string[] => validateJsonSchema(SHADCN_REGISTRY_ITEM_SCHEMA, value, SHADCN_SCHEMA_REFS)

export const validateRegistryIndex = (value: unknown): string[] => validateJsonSchema(SHADCN_REGISTRY_SCHEMA, value, SHADCN_SCHEMA_REFS)
