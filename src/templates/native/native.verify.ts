// Stable regression for bundled native templates: catalog records, zod →
// PropSpec, prop-sized clip length, retime on prop edits, template-host lookup.
// npx tsx src/templates/native/native.verify.ts
import assert from 'node:assert/strict';
import { reduce } from '../../editor/reduce';
import type { TimelineItem, TimelineState } from '../../editor/types';
import { getCompiledTemplate, prepareTemplate, registerNativeTemplates, type MgComponent } from '../../template-host';
import { CHAPTER_CARD, chapterDuration } from './chapter-card/meta';
import { nativeDurationFor, nativeProps, nativeTemplateRecords } from './registry';
import { nativeCode, nativeIdOf } from './types';

const CODE = nativeCode('chapter-card');
assert.equal(CODE, 'native:chapter-card');
assert.equal(nativeIdOf(CODE), 'chapter-card');
assert.equal(nativeIdOf('const X = () => null;'), null);

// Catalog record mirrors the JSON templates and derives its inspector schema.
{
  const record = nativeTemplateRecords().find((tpl) => tpl.code === CODE);
  assert.ok(record, 'chapter card is listed');
  assert.equal(record.name, 'Hand-written Chapter Card');
  assert.equal(record.durationInFrames, chapterDuration(CHAPTER_CARD.defaultProps));
  const spec = Object.fromEntries(record.propSchema.map((row) => [row.key, row]));
  assert.equal(spec.variant?.type, 'select');
  assert.deepEqual(spec.variant?.options, ['paper', 'dark']);
  assert.equal(spec.accent?.type, 'color');
  assert.equal(spec.footage?.type, 'video');
  assert.equal(spec.sound?.type, 'boolean');
  assert.equal(spec.size?.type, 'number');
  assert.equal(spec.title?.type, 'text');
  assert.ok(spec.title?.label, 'zod descriptions become labels');
}

// Props: defaults fill gaps, invalid values fall back to defaults.
{
  assert.equal(nativeProps(CHAPTER_CARD as never, { title: 'ciao' }).title, 'ciao');
  assert.equal(nativeProps(CHAPTER_CARD as never, { variant: 'neon' }).variant, CHAPTER_CARD.defaultProps.variant);
  const short = nativeDurationFor(CODE, { title: 'uno' })!;
  const long = nativeDurationFor(CODE, { title: 'uno due tre quattro cinque sei sette otto nove dieci' })!;
  assert.ok(long > short, 'longer titles make longer cards');
  assert.equal(nativeDurationFor('const X = () => null;', {}), null);
}

// Editing props re-times a clip that still has its automatic length, but a
// hand-trimmed clip keeps the length the user chose.
{
  const auto = chapterDuration(CHAPTER_CARD.defaultProps);
  const card = (id: string, durationInFrames: number, startFrame: number): TimelineItem => ({
    id, track: 'V1', startFrame, durationInFrames, name: 'Hand-written Chapter Card', kind: 'motion-graphic',
    code: CODE, props: { ...CHAPTER_CARD.defaultProps }, width: 1920, height: 1080,
  });
  const state: TimelineState = {
    fps: 30, width: 1920, height: 1080,
    items: [card('auto', auto, 0), card('trimmed', auto + 40, 2000)],
    trackOrder: ['V1'], tracks: { V1: { kind: 'video' } },
    selectedId: null, selectedIds: [],
  };
  const longTitle = 'progettazione: brainstorming su carta con l\'AI e tanto altro';
  const expected = nativeDurationFor(CODE, { ...CHAPTER_CARD.defaultProps, title: longTitle })!;
  assert.notEqual(expected, auto);
  const retimed = reduce(state, { type: 'updateProps', id: 'auto', patch: { title: longTitle } });
  assert.equal(retimed.items.find((it) => it.id === 'auto')?.durationInFrames, expected);
  const kept = reduce(state, { type: 'updateProps', id: 'trimmed', patch: { title: longTitle } });
  assert.equal(kept.items.find((it) => it.id === 'trimmed')?.durationInFrames, auto + 40);
  assert.equal(kept.items.find((it) => it.id === 'trimmed')?.props?.title, longTitle);
}

// template-host resolves native codes through the registered resolver only.
{
  await assert.rejects(prepareTemplate('native:not-registered-yet'), /unknown native template/);
  const Fake: MgComponent = () => null;
  registerNativeTemplates((code) => (code === 'native:fake' ? Fake : null));
  assert.equal(getCompiledTemplate('native:fake'), Fake, 'sync render path needs no prepare step');
  assert.equal(await prepareTemplate('native:fake'), Fake);
  assert.throws(() => getCompiledTemplate('native:missing'), /unknown native template/);
}

console.log('native.verify ok');
