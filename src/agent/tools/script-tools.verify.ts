import { CURRENT_PROJECT_VERSION } from '../../../shared/project-version';
import assert from 'node:assert/strict';
import type { AgentContext } from '../context';
import { makeDraft } from '../../editor/store';
import { trackAlias, type ProjectDoc, type Timeline } from '../../editor/types';
import { applyScript } from '../../script/apply';
import { serializeTimeline } from '../../script/serialize';
import { execScriptTool, SCRIPT_TOOL_SCHEMAS } from './script-tools';

const timeline: Timeline = {
  id: 'timeline_1',
  name: 'Timeline',
  order: 0,
  fps: 30,
  width: 1920,
  height: 1080,
  selectedId: null,
  trackOrder: ['track_v1', 'track_v2'],
  tracks: {
    track_v1: { kind: 'video' },
    track_v2: { kind: 'video' },
  },
  items: [
    {
      id: 'speech',
      track: 'track_v1',
      startFrame: 0,
      durationInFrames: 39,
      kind: 'video',
      name: 'Speech.mp4',
      src: '/media/speech.mp4',
      transcript: [
        { text: 'Hello', start: 0, end: 300 },
        { text: 'world.', start: 1000, end: 1300 },
      ],
    },
    {
      id: 'visual',
      track: 'track_v2',
      startFrame: 12,
      durationInFrames: 20,
      kind: 'video',
      name: 'Visual.mp4',
      src: '/media/visual.mp4',
    },
  ],
};

const doc: ProjectDoc = {
  version: CURRENT_PROJECT_VERSION,
  assets: [],
  mediaFolders: [],
  timelines: [timeline],
  activeTimelineId: timeline.id,
};
const speechAlias = trackAlias(timeline, 'track_v1');
const visualAlias = trackAlias(timeline, 'track_v2');

const defaultRead = serializeTimeline(timeline);
assert.match(defaultRead.md, new RegExp(`## ${speechAlias}`));
assert.match(defaultRead.md, new RegExp(`## ${visualAlias}`));
assert.doesNotMatch(defaultRead.md, /script-track:/);
assert.doesNotMatch(defaultRead.md, /\[silence=/);

const scopedRead = serializeTimeline(timeline, { trackId: 'track_v1', showSilence: true });
assert.match(scopedRead.md, /script-track:track_v1/);
assert.match(scopedRead.md, /script-silence:true/);
assert.match(scopedRead.md, /\[silence=0\.7s\]/);
assert.ok(
  scopedRead.md.indexOf('[silence=0.7s]') < scopedRead.md.indexOf('[s1] Hello world.'),
  'a silence marker must appear before the segment that starts after the pause',
);
assert.match(scopedRead.md, new RegExp(`## ${speechAlias}`));
assert.doesNotMatch(scopedRead.md, new RegExp(`## ${visualAlias}`));

const draft = makeDraft(doc);
const compressed = scopedRead.md.replace('[silence=0.7s]', '[silence=0.7s→0.2s]');
applyScript(draft.getState, draft.commands, compressed, { trackId: 'track_v1' });
// Fork: on video the capped pause is cut for real: 700ms gap → 200ms, clip 30f shorter... via a split.
const speechPieces = draft.getState().items.filter((item) => item.track === 'track_v1' && item.kind === 'video');
assert.equal(speechPieces.length, 2, 'pause compression splits the video clip');
assert.equal(speechPieces.reduce((sum, item) => sum + item.durationInFrames, 0), 39 - 15, '500ms of the pause is cut');
assert.deepEqual(
  draft.getState().items.find((item) => item.id === 'visual'),
  timeline.items.find((item) => item.id === 'visual'),
);

// Fork: once cut, a video clip is several same-name pieces, which Script v1
// does not model; strikes and pause caps therefore go in one apply on the
// uncut clip (the yt-rough-cut order). Strike + compress on a fresh draft:
const cutDraft = makeDraft(doc);
const strikeAndCompress = scopedRead.md
  .replace('[silence=0.7s]', '[silence=0.7s→0.2s]')
  .replace(/\bHello\b/, '~~Hello~~');
assert.notEqual(strikeAndCompress, scopedRead.md, 'the strike edit applies');
applyScript(cutDraft.getState, cutDraft.commands, strikeAndCompress, { trackId: 'track_v1' });
const speechAfterCut = cutDraft.getState().items.filter((item) => item.track === 'track_v1' && item.kind === 'video');
assert.ok(speechAfterCut.every((item) => !item.transcript?.some((word) => word.text === 'Hello')), 'struck word is cut away');
assert.ok(speechAfterCut.some((item) => item.transcript?.some((word) => word.text === 'world.')), 'kept word survives with its piece');
assert.ok(speechAfterCut.reduce((sum, item) => sum + item.durationInFrames, 0) < 39 - 15, 'struck word and capped pause are removed');
assert.equal(Math.min(...speechAfterCut.map((item) => item.startFrame)), 0, 'remaining pieces ripple to the start');
assert.equal(cutDraft.getState().items.find((item) => item.id === 'visual')?.startFrame, 12);
assert.equal(draft.getState().items.find((item) => item.id === 'visual')?.startFrame, 12);

const ctx: AgentContext = {
  commands: draft.commands,
  getState: draft.getState,
  getDoc: draft.getDoc,
  getCreativeMode: () => null,
  templates: [],
  audio: [],
};
assert.deepEqual(await execScriptTool('read_script', { track: 'missing' }, ctx), { error: '轨道「missing」不存在' });
const toolRead = await execScriptTool('read_script', { track: speechAlias, showSilence: true }, ctx) as { content: string; trackId: string };
assert.equal(toolRead.trackId, 'track_v1');
assert.match(toolRead.content, /script-silence:true/);

const readSchema = SCRIPT_TOOL_SCHEMAS.find((tool) => tool.name === 'read_script')!;
const applySchema = SCRIPT_TOOL_SCHEMAS.find((tool) => tool.name === 'apply_script')!;
assert('track' in (readSchema.input_schema.properties ?? {}));
assert('showSilence' in (readSchema.input_schema.properties ?? {}));
assert('track' in (applySchema.input_schema.properties ?? {}));

console.log('script tools check passed');
