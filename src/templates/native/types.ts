// Native templates: bundled React/Remotion components that render as
// motion-graphic clips. Unlike code templates they are not sandbox-evaluated;
// a clip references one through its `code` field as `native:<id>`.
//
// Metadata (this file's NativeTemplateMeta) is pure data + zod so reducers and
// server-side tools can import it without pulling React into their bundle.
import type { z } from 'zod';

export const NATIVE_CODE_PREFIX = 'native:';

export type NativeFieldType = 'color' | 'font' | 'image' | 'video';

export interface NativeTemplateMeta<Schema extends z.ZodObject = z.ZodObject> {
  /** Stable id; clips store `native:<id>` as their code. */
  id: string;
  name: string;
  category: string;
  description: string;
  /** Design box the component is laid out in (scaled to the canvas). */
  width: number;
  height: number;
  fps: number;
  schema: Schema;
  defaultProps: z.infer<Schema>;
  /** Clip length for these props; omitted = fixed `durationInFrames`. */
  durationFor?: (props: z.infer<Schema>) => number;
  durationInFrames?: number;
  /** Inspector control for string props that are not plain text. */
  fieldTypes?: Readonly<Record<string, NativeFieldType>>;
}

export function nativeCode(id: string): string {
  return `${NATIVE_CODE_PREFIX}${id}`;
}

export function nativeIdOf(code: string | undefined): string | null {
  return code?.startsWith(NATIVE_CODE_PREFIX) ? code.slice(NATIVE_CODE_PREFIX.length) : null;
}
