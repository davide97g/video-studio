// Stable regression: struck words on a video clip become real cuts (split +
// ripple remove) instead of marks that leave the picture playing.
// npx tsx src/editor/videoWordCuts.verify.ts
import assert from 'node:assert/strict';
import { reduce } from './reduce';
import type { TimelineItem, TimelineState } from './types';
import { planVideoWordCuts, struckWordSpans } from './videoWordCuts';

const fps = 30;
// 20 words, one per second: word i spans [i*1000, i*1000+600] ms.
const words = Array.from({ length: 20 }, (_, i) => ({ text: `w${i}`, start: i * 1000, end: i * 1000 + 600 }));
const talk: TimelineItem = {
  id: 'talk', track: 'V1', kind: 'video', name: 'talk', src: '/talk.mp4',
  startFrame: 0, durationInFrames: 600, srcInFrame: 0, transcript: words,
};
const after: TimelineItem = { id: 'card', track: 'V1', kind: 'solid', name: 'card', startFrame: 600, durationInFrames: 90, props: {} };
const state: TimelineState = {
  fps, width: 1920, height: 1080, selectedId: null, selectedIds: [],
  trackOrder: ['V1'], tracks: { V1: { kind: 'video' } }, items: [talk, after],
};

// Runs of consecutive struck words become one span, from the run to the next kept word.
{
  const spans = struckWordSpans(talk, [5, 6, 12]);
  assert.deepEqual(spans, [
    { startMs: 4940, endMs: 6940 },
    { startMs: 11940, endMs: 12940 },
  ]);
}

// Cutting w5+w6 removes ~2s from the middle; everything after ripples left.
{
  let n = 0;
  const actions = planVideoWordCuts(talk, [5, 6], fps, () => `cut_${n++}`);
  assert.ok(actions && actions.length > 0, 'video strikes plan split/remove actions');
  let next = state;
  for (const action of actions) next = reduce(next, action);
  const pieces = next.items.filter((it) => it.kind === 'video').sort((a, b) => a.startFrame - b.startFrame);
  assert.equal(pieces.length, 2, 'one clip before the cut, one after');
  const [head, tail] = pieces as [TimelineItem, TimelineItem];
  assert.equal(head.startFrame, 0);
  assert.equal(head.srcInFrame ?? 0, 0);
  assert.equal(tail.startFrame, head.durationInFrames, 'no gap at the cut');
  assert.ok(Math.abs((tail.srcInFrame ?? 0) - Math.round(6.94 * fps)) <= 1, 'tail resumes at the next kept word');
  const removed = 600 - head.durationInFrames - tail.durationInFrames;
  assert.ok(Math.abs(removed - 60) <= 2, `about 2s removed (got ${removed} frames)`);
  assert.equal(next.items.find((it) => it.id === 'card')?.startFrame, 600 - removed, 'following clips ripple left');
  assert.ok(!head.transcript!.some((w) => w.text === 'w5' || w.text === 'w6'), 'struck words leave the head transcript');
  assert.ok(!tail.transcript!.some((w) => w.text === 'w5' || w.text === 'w6'), 'struck words leave the tail transcript');
}

// Not applicable: audio clips (word-driven already), retimed or untranscribed video.
{
  assert.equal(planVideoWordCuts({ ...talk, kind: 'audio' }, [5], fps, () => 'x'), null);
  assert.equal(planVideoWordCuts({ ...talk, playbackRate: 1.5 }, [5], fps, () => 'x'), null);
  assert.equal(planVideoWordCuts({ ...talk, transcript: undefined }, [5], fps, () => 'x'), null);
  assert.equal(planVideoWordCuts(undefined, [5], fps, () => 'x'), null);
}

console.log('videoWordCuts.verify ok');
