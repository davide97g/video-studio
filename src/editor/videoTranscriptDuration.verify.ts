// Stable regression: transcribing an already split/trimmed VIDEO clip attaches
// only the words inside its media window (as split_item does), so later word
// ops (clean_script fillers, restore) never stretch it past its source end.
// npx tsx src/editor/videoTranscriptDuration.verify.ts
import assert from 'node:assert/strict';
import { reduce } from './reduce';
import type { TimelineState } from './types';

const words = Array.from({ length: 400 }, (_, i) => ({ text: i % 50 === 0 ? 'ehm' : `w${i}`, start: i * 490, end: i * 490 + 400 }));
const base: TimelineState = {
  fps: 30, width: 1920, height: 1080, selectedId: null, selectedIds: [],
  trackOrder: ['V1', 'A1'], tracks: { V1: { kind: 'video' }, A1: { kind: 'audio' } },
  items: [
    { id: 'head', track: 'V1', kind: 'video', name: 'head', src: '/m.mp4', startFrame: 0, durationInFrames: 1800, srcInFrame: 0 },
    { id: 'tail', track: 'V1', kind: 'video', name: 'tail', src: '/m.mp4', startFrame: 1800, durationInFrames: 2407, srcInFrame: 3600 },
    { id: 'vo', track: 'A1', kind: 'audio', name: 'vo', src: '/vo.wav', startFrame: 0, durationInFrames: 5880, srcInFrame: 0 },
  ],
};

let state = base;
for (const id of ['head', 'tail', 'vo']) state = reduce(state, { type: 'setItemTranscript', id, words });
for (const id of ['head', 'tail', 'vo']) state = reduce(state, { type: 'cleanScript', id, removeFillers: true });
const byId = (s: TimelineState, id: string) => s.items.find((it) => it.id === id)!;

const tail = byId(state, 'tail');
assert.ok(tail.transcript!.every((word) => word.end > 120_000), 'tail owns only words after its 120s in-point');
assert.ok(byId(state, 'head').transcript!.every((word) => word.start < 60_000), 'head owns only its first 60s');
assert.ok(byId(state, 'head').durationInFrames <= 1800, 'video head never grows past its window');
assert.ok(tail.durationInFrames <= 2407, 'split video tail never grows past its source end');
assert.equal(byId(state, 'tail').srcInFrame, 3600);
assert.ok(byId(state, 'tail').deletedWordIdx?.length, 'fillers are still marked on video transcripts');
assert.ok(byId(state, 'vo').durationInFrames < 5880, 'audio voiceover still shortens word-driven');

const restored = reduce(state, { type: 'clearEdits', id: 'tail' });
assert.ok(byId(restored, 'tail').durationInFrames <= 2407, 'restoring words stays inside the source window');

console.log('videoTranscriptDuration.verify ok');
