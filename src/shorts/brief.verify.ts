// Runnable check: `npx tsx src/shorts/brief.verify.ts`.
// Fork: the "Crea short/reel" brief — defaults, source pick, the chat message
// round trip, drift against the yt-shorts skill reference, the Claude Code
// skill link, and the chat seed auto-send gate.
import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ProjectDoc, TimelineItem } from '../editor/types';
import { shouldAutoSendSeed } from '../components/chat/chatSeed';
import {
  briefToAgentMessage, defaultShortsSource, normalizeShortsBrief, parseShortsBrief, shortsSourceOptions,
  SHORTS_BRIEF_DEFAULTS, SHORTS_CTAS, SHORTS_DURATIONS, SHORTS_EFFECTS, SHORTS_FORMATS, SHORTS_LABELS,
  SHORTS_SUBTITLES, SHORTS_TONES, YT_SHORTS_SKILL_ID, type ShortsBrief,
} from './brief';
import { CREATIVE_SKILL_METADATA } from '../agent/skills/skills-catalog';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const t = (text: string, params?: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, key: string) => (params && key in params ? String(params[key]) : m));

// ── defaults are valid ids and survive normalization unchanged ──────────────
const source = { kind: 'timeline' as const, id: 'tl_a', name: 'Montaggio' };
assert.deepEqual(normalizeShortsBrief({ ...SHORTS_BRIEF_DEFAULTS, source }), { ...SHORTS_BRIEF_DEFAULTS, source });
const clamped = normalizeShortsBrief({
  ...SHORTS_BRIEF_DEFAULTS, source, count: 99, tone: 'nope' as never,
  effects: ['sfx', 'sfx', 'lasers' as never], topic: '  prezzi  ',
});
assert.equal(clamped.count, 5, 'count clamps to 1–5');
assert.equal(clamped.tone, 'informativo', 'unknown tone falls back to the default');
assert.deepEqual(clamped.effects, ['sfx'], 'unknown and repeated effects are dropped');
assert.equal(clamped.topic, 'prezzi');
for (const id of [...SHORTS_FORMATS, ...SHORTS_TONES, ...SHORTS_SUBTITLES, ...SHORTS_EFFECTS, ...SHORTS_CTAS]) {
  assert.ok(SHORTS_LABELS[id], `${id} has a UI label`);
}

// ── source pick: rough cut > active transcribed timeline > longest pool video ──
const words = [{ text: 'ciao', start: 0, end: 400 }];
const video = (id: string, src: string, extra: Partial<TimelineItem> = {}): TimelineItem => ({
  id, track: 'V1', startFrame: 0, durationInFrames: 90, name: id, kind: 'video', src, transcript: words, ...extra,
});
const timeline = (id: string, items: TimelineItem[], extra: Record<string, unknown> = {}) => ({
  id, name: id, order: 0, fps: 30, width: 1920, height: 1080, selectedId: null, items, ...extra,
});
const asset = (id: string, durationInFrames: number) => ({ id, name: id, kind: 'video', src: `/${id}.mp4`, durationInFrames });
type Doc = Pick<ProjectDoc, 'timelines' | 'assets' | 'activeTimelineId'>;
const doc = (d: { timelines: unknown[]; assets: unknown[]; activeTimelineId: string }) => d as unknown as Doc;

const rough = doc({
  activeTimelineId: 'raw',
  timelines: [
    timeline('raw', [video('r', '/a.mp4')]),
    timeline('cut', [video('c1', '/a.mp4'), video('c2', '/a.mp4', { startFrame: 90 })]),
    timeline('vertical', [video('v', '/a.mp4')], { width: 1080, height: 1920 }),
  ],
  assets: [asset('short', 100), asset('long', 900)],
});
assert.deepEqual(defaultShortsSource(rough), { kind: 'timeline', id: 'cut', name: 'cut' }, 'rough cut wins');
assert.deepEqual(shortsSourceOptions(rough).map((s) => `${s.kind}:${s.id}`), [
  'timeline:cut', 'timeline:raw', 'asset:long', 'asset:short',
], '9:16 timelines are not offered; pool videos longest first');
const chapters = doc({
  activeTimelineId: 'b',
  timelines: [
    timeline('a', [video('a1', '/a.mp4'), { id: 'card', track: 'V2', startFrame: 0, durationInFrames: 60, name: 'card', kind: 'motion-graphic', code: 'native:chapter-card' }]),
    timeline('b', [video('b1', '/b.mp4')]),
  ],
  assets: [],
});
assert.equal(defaultShortsSource(chapters)?.id, 'a', 'chapter cards mark a rough cut');
const active = doc({ activeTimelineId: 'b', timelines: [timeline('a', [video('a1', '/a.mp4')]), timeline('b', [video('b1', '/b.mp4')])], assets: [] });
assert.equal(defaultShortsSource(active)?.id, 'b', 'no rough cut → the active timeline');
const untranscribed = doc({ activeTimelineId: 'a', timelines: [timeline('a', [video('a1', '/a.mp4', { transcript: undefined })])], assets: [asset('raw', 500)] });
assert.deepEqual(defaultShortsSource(untranscribed), { kind: 'asset', id: 'raw', name: 'raw' }, 'untranscribed → pool video');
assert.equal(defaultShortsSource(doc({ activeTimelineId: 'a', timelines: [timeline('a', [])], assets: [] })), null);

// ── chat message round trip ─────────────────────────────────────────────────
const brief: ShortsBrief = { ...SHORTS_BRIEF_DEFAULTS, source, count: 2, effects: ['hook-title', 'music'], cta: 'iscriviti' };
const message = briefToAgentMessage(brief, t);
assert.ok(message.includes('Montaggio'), 'readable summary names the source');
assert.ok(message.includes('yt-shorts'), 'message points at the skill');
assert.deepEqual(parseShortsBrief(message), brief, '<shorts_brief> parses back to the same brief');
assert.equal(parseShortsBrief('nessun brief'), null);
assert.equal(parseShortsBrief('<shorts_brief>{rotto</shorts_brief>'), null);

// ── the skill reference lists every option id (dialog ↔ skill drift guard) ──
const reference = readFileSync(join(root, 'src/agent/skills/yt-shorts/references/brief.md'), 'utf8');
for (const id of [...SHORTS_FORMATS, ...SHORTS_DURATIONS, ...SHORTS_TONES, ...SHORTS_SUBTITLES, ...SHORTS_EFFECTS, ...SHORTS_CTAS]) {
  assert.ok(reference.includes(`\`${id}\``), `references/brief.md documents \`${id}\``);
}
assert.equal(
  CREATIVE_SKILL_METADATA.find((s) => s.slug === 'yt-shorts')?.id,
  YT_SHORTS_SKILL_ID,
  'the dialog selects the catalog entry of the yt-shorts skill',
);

// ── Claude Code reads the same skill through the .claude link ───────────────
assert.equal(
  realpathSync(join(root, '.claude/skills/yt-shorts')),
  realpathSync(join(root, 'src/agent/skills/yt-shorts')),
  '.claude/skills/yt-shorts links the in-app skill',
);

// ── chat seed auto-send gate ────────────────────────────────────────────────
const seed = { text: message, nonce: 7, autoSend: true };
assert.equal(shouldAutoSendSeed(seed, false, true, new Set()), true);
assert.equal(shouldAutoSendSeed(seed, true, true, new Set()), false, 'never while a run is going');
assert.equal(shouldAutoSendSeed(seed, false, false, new Set()), false, 'never without a ready model');
assert.equal(shouldAutoSendSeed(seed, false, true, new Set([7])), false, 'once per nonce');
assert.equal(shouldAutoSendSeed({ ...seed, autoSend: undefined }, false, true, new Set()), false, 'plain seeds only fill the composer');
assert.equal(shouldAutoSendSeed(null, false, true, new Set()), false);

console.log('shorts brief.verify: ok');
