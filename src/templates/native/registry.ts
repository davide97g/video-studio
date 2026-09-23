// Native template catalog (pure). Add a template by writing its meta.ts +
// component, then listing it here and in components.tsx.
import type { Tpl } from '../../types';
import { CHAPTER_CARD } from './chapter-card/meta';
import { zodToPropSpec } from './propSchema';
import { nativeCode, nativeIdOf, type NativeTemplateMeta } from './types';

export const NATIVE_TEMPLATE_META: readonly NativeTemplateMeta[] = [
  CHAPTER_CARD as unknown as NativeTemplateMeta,
];

const BY_ID = new Map(NATIVE_TEMPLATE_META.map((meta) => [meta.id, meta]));

export function nativeTemplateMeta(code: string | undefined): NativeTemplateMeta | null {
  const id = nativeIdOf(code);
  return id ? BY_ID.get(id) ?? null : null;
}

/** Defaults filled in, then validated against the template schema. */
export function nativeProps(meta: NativeTemplateMeta, props: Record<string, unknown> | undefined): Record<string, unknown> {
  const merged = { ...meta.defaultProps, ...props };
  const parsed = meta.schema.safeParse(merged);
  return parsed.success ? parsed.data : { ...meta.defaultProps };
}

/** Prop-driven clip length, or null for code templates / fixed-length natives. */
export function nativeDurationFor(code: string | undefined, props: Record<string, unknown> | undefined): number | null {
  const meta = nativeTemplateMeta(code);
  if (!meta?.durationFor) return null;
  return Math.max(1, Math.round(meta.durationFor(nativeProps(meta, props) as never)));
}

/** Library/catalog records, shaped like the JSON code templates. */
export function nativeTemplateRecords(): Tpl[] {
  return NATIVE_TEMPLATE_META.map((meta) => ({
    id: `native-${meta.id}`,
    name: meta.name,
    category: meta.category,
    description: meta.description,
    width: meta.width,
    height: meta.height,
    fps: meta.fps,
    durationInFrames: nativeDurationFor(nativeCode(meta.id), meta.defaultProps) ?? meta.durationInFrames ?? 150,
    props: { ...meta.defaultProps },
    propSchema: zodToPropSpec(meta.schema, meta.defaultProps, meta.fieldTypes),
    thumb: null,
    code: nativeCode(meta.id),
  }));
}
