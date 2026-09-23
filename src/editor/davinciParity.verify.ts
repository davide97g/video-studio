// Stable regression for the fork's DaVinci edit-page toggles: linked selection,
// position lock, track solo, clip colour flags, timecode readout, slash binding.
// npx tsx src/editor/davinciParity.verify.ts
import assert from 'node:assert/strict';
import { reduce } from './reduce';
import { linkedItemIds, moveLockedItemIds, setLinkGroup } from './linkGroups';
import { isTrackAudible, type TimelineItem, type TimelineState } from './types';
import { fmtTimecode } from '../components/timeline/timelineUtil';
import { parseBindingAlts } from '../shortcuts/match';

const clip = (id: string, track: string, startFrame: number, kind: 'video' | 'audio' = 'video'): TimelineItem => ({
  id, track, startFrame, durationInFrames: 100, name: id, kind, src: `/media/${id}.mov`, srcInFrame: 0,
});

const base = (): TimelineState => setLinkGroup({
  fps: 30,
  width: 1920,
  height: 1080,
  items: [clip('v1', 'v', 0), clip('a1', 'a', 0, 'audio'), clip('v2', 'v', 200)],
  trackOrder: ['v', 'a'],
  tracks: { v: { kind: 'video' }, a: { kind: 'audio' } },
  selectedId: null,
  selectedIds: [],
}, { id: 'link', itemIds: ['v1', 'a1'], mode: 'linked' });

const startOf = (s: TimelineState, id: string) => s.items.find((it) => it.id === id)!.startFrame;

// Linked selection on (default): moving the video drags its linked audio along.
{
  const s = base();
  assert.deepEqual(linkedItemIds(s, ['v1']).sort(), ['a1', 'v1']);
  const moved = reduce(s, { type: 'move', id: 'v1', startFrame: 50 });
  assert.equal(startOf(moved, 'a1'), 50);
}

// Linked selection off: the group survives but edits stay on the clicked clip.
{
  const s = reduce(base(), { type: 'setTimelineLocks', linkedSelection: false });
  assert.equal(s.linkedSelection, false);
  assert.equal(s.linkGroups?.length, 1, 'link group is kept');
  assert.deepEqual(linkedItemIds(s, ['v1']), ['v1']);
  assert.deepEqual(moveLockedItemIds(s, ['v1']), ['v1']);
  const moved = reduce(s, { type: 'move', id: 'v1', startFrame: 50 });
  assert.equal(startOf(moved, 'v1'), 50);
  assert.equal(startOf(moved, 'a1'), 0, 'audio stays put');
}

// Position lock: move, retime, slip and ripple delete are all no-ops; colour still applies.
{
  const s = reduce(base(), { type: 'setTimelineLocks', positionLocked: true });
  assert.equal(reduce(s, { type: 'move', id: 'v2', startFrame: 300 }), s);
  assert.equal(reduce(s, { type: 'retime', id: 'v2', durationInFrames: 50 }), s);
  assert.equal(reduce(s, { type: 'slip', id: 'v2', deltaInFrames: 5 }), s);
  assert.equal(reduce(s, { type: 'remove', id: 'v1', ripple: true }), s);
  const plainDelete = reduce(s, { type: 'remove', id: 'v2' });
  assert.equal(plainDelete.items.some((it) => it.id === 'v2'), false, 'non-ripple delete is still allowed');
  const coloured = reduce(s, { type: 'setItemColor', ids: ['v2'], color: 'red' });
  assert.equal(coloured.items.find((it) => it.id === 'v2')?.clipColor, 'red');
  const unlocked = reduce(s, { type: 'setTimelineLocks', positionLocked: false });
  assert.equal(startOf(reduce(unlocked, { type: 'move', id: 'v2', startFrame: 300 }), 'v2'), 300);
}

// Unchanged lock values return the same state (no empty undo step).
{
  const s = base();
  assert.equal(reduce(s, { type: 'setTimelineLocks', linkedSelection: undefined }), s);
}

// Clip colour: set on several clips, clear removes the field entirely.
{
  const s = reduce(base(), { type: 'setItemColor', ids: ['v1', 'v2'], color: 'green' });
  assert.deepEqual(s.items.filter((it) => it.clipColor === 'green').map((it) => it.id), ['v1', 'v2']);
  const cleared = reduce(s, { type: 'setItemColor', ids: ['v1'], color: null });
  assert.equal('clipColor' in cleared.items.find((it) => it.id === 'v1')!, false);
  assert.equal(reduce(cleared, { type: 'setItemColor', ids: ['v1'], color: null }), cleared, 'no-op when already clear');
}

// Solo: once any track is soloed, only soloed tracks are audible; mute still wins.
{
  let s = base();
  assert.equal(isTrackAudible(s.tracks, 'a'), true);
  s = reduce(s, { type: 'toggleTrack', track: 'v', flag: 'solo' });
  assert.equal(isTrackAudible(s.tracks, 'v'), true);
  assert.equal(isTrackAudible(s.tracks, 'a'), false);
  s = reduce(s, { type: 'toggleTrack', track: 'v', flag: 'muted' });
  assert.equal(isTrackAudible(s.tracks, 'v'), false, 'muted beats solo');
}

// SMPTE readout: HH:MM:SS:FF, frames wrap at fps.
assert.equal(fmtTimecode(0, 30), '00:00:00:00');
assert.equal(fmtTimecode(29, 30), '00:00:00:29');
assert.equal(fmtTimecode(30, 30), '00:00:01:00');
assert.equal(fmtTimecode(30 * 3661 + 16, 30), '01:01:01:16');

// "/" is the alternatives separator, so the slash key binds as "Slash".
{
  const [chord] = parseBindingAlts('Mod + Slash');
  assert.equal(chord?.key, '/');
  assert.equal(chord?.mod, true);
  assert.equal(parseBindingAlts('Slash')[0]?.key, '/');
}

console.log('davinciParity.verify ok');
