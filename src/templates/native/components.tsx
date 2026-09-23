// Native template components, keyed by meta id. Kept apart from registry.ts so
// pure code (reducers, server tools) never imports React components.
import type { FC } from 'react';
import type { MgComponent } from '../../template-host';
import { NativeBoxContext } from './box';
import { ChapterCard } from './chapter-card/ChapterCard';
import { nativeProps, nativeTemplateMeta } from './registry';

// Props are validated against each template's schema before they reach here.
const COMPONENTS: Record<string, FC<Record<string, unknown>>> = {
  'chapter-card': ChapterCard as unknown as FC<Record<string, unknown>>,
};

/** MgComponent adapter for a `native:<id>` code string, or null if unknown. */
export function nativeTemplateComponent(code: string): MgComponent | null {
  const meta = nativeTemplateMeta(code);
  const Component = meta ? COMPONENTS[meta.id] : undefined;
  if (!meta || !Component) return null;
  const Native: MgComponent = ({ item }) => (
    <NativeBoxContext.Provider value={{ width: item.width, height: item.height }}>
      <Component {...nativeProps(meta, item.props)} />
    </NativeBoxContext.Provider>
  );
  Native.displayName = `Native(${meta.id})`;
  return Native;
}
