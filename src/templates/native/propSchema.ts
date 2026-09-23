// zod object schema → the editor's PropSpec rows, so native templates get the
// same inspector controls and update_item_props validation as code templates.
import { z } from 'zod';
import type { PropSpec } from '../../types';
import type { NativeFieldType } from './types';

function unwrap(field: z.ZodType): z.ZodType {
  let current = field;
  while (current instanceof z.ZodOptional || current instanceof z.ZodDefault || current instanceof z.ZodNullable) {
    current = current.unwrap() as z.ZodType;
  }
  return current;
}

export function zodToPropSpec(
  schema: z.ZodObject,
  defaults: Record<string, unknown>,
  fieldTypes: Readonly<Record<string, NativeFieldType>> = {},
): PropSpec[] {
  return Object.entries(schema.shape).map(([key, raw]) => {
    const field = unwrap(raw as z.ZodType);
    const label = (raw as z.ZodType).description ?? field.description;
    const base = { key, defaultValue: defaults[key], ...(label ? { label } : {}) };
    if (field instanceof z.ZodEnum) return { ...base, type: 'select', options: field.options.map(String) };
    if (field instanceof z.ZodNumber) return { ...base, type: 'number' };
    if (field instanceof z.ZodBoolean) return { ...base, type: 'boolean' };
    return { ...base, type: fieldTypes[key] ?? 'text' };
  });
}
