// Runnable contract check: `npx tsx src/agent/highlight-tool.check.ts`.
// 覆盖智能切片(长转短)的确定性内核:N 段高光→N 条竖屏序列、裁到高光帧区间、
// 校验词帧一致、切点落在词边界且不改任何词的文本/时间,以及对不可信 LLM
// 输出(越界/重叠)的校验。LLM 用 stub 喂 canned JSON,绝不联网。
import assert from 'node:assert';
import { makeDraft } from '../../editor/store';
import type { TimelineState } from '../../editor/types';
import type { TranscriptWord } from '../../transcript/types';
import { docFromTimeline } from '../../persist/projectStore';
import type { AgentContext } from '../context';
import { execHighlightTool, validateHighlights, validateExplicitRanges, setHighlightSelector } from './highlight-tool';

// fps 30 → msToFrame(ms)=round(ms/1000*30):0→0,500→15,1000→30,1400→42,1700→51,2000→60,2600→78,3000→90,3500→105
const words: TranscriptWord[] = [
  { text: 'hello', start: 0, end: 500, speaker: 'A' },
  { text: 'world', start: 500, end: 1000, speaker: 'A' },
  { text: 'this', start: 1000, end: 1400, speaker: 'A' },
  { text: 'is', start: 1400, end: 1700, speaker: 'A' },
  { text: 'the', start: 1700, end: 2000, speaker: 'A' },
  { text: 'best', start: 2000, end: 2600, speaker: 'A' },
  { text: 'part', start: 2600, end: 3000, speaker: 'A' },
  { text: 'ever', start: 3000, end: 3500, speaker: 'A' },
];

const state: TimelineState = {
  fps: 30, width: 1920, height: 1080, selectedId: null,
  items: [
    { id: 'talk', track: 'V1', startFrame: 0, durationInFrames: 105, name: '口播', kind: 'video', src: '/talk.mp4', transcript: words },
    { id: 'ov', track: 'V2', startFrame: 60, durationInFrames: 30, name: '覆盖MG', kind: 'motion-graphic', code: '' },
    { id: 'far', track: 'V2', startFrame: 200, durationInFrames: 30, name: '远处MG', kind: 'motion-graphic', code: '' },
  ],
};

const draft = makeDraft(docFromTimeline(state));
const ctx: AgentContext = { commands: draft.commands, getState: draft.getState, getDoc: draft.getDoc, getCreativeMode: () => null, templates: [], audio: [] };
const originalActiveId = draft.getDoc().activeTimelineId;

// ── 1) validateHighlights 直测:越界/start>end/重叠都拒绝 ────────────────────
assert.strictEqual(validateHighlights({ nope: true }, 8, 5).length, 0, '非数组 → 空');
assert.strictEqual(
  validateHighlights([{ startWordIndex: -1, endWordIndex: 2 }, { startWordIndex: 5, endWordIndex: 99 }, { startWordIndex: 3, endWordIndex: 1 }], 8, 5).length,
  0, '越界与 start>end 全被丢弃',
);
const overlap = validateHighlights([{ startWordIndex: 0, endWordIndex: 3, title: 'a' }, { startWordIndex: 2, endWordIndex: 5, title: 'b' }], 8, 5);
assert.strictEqual(overlap.length, 1, '重叠段去重后只剩一条');
assert.deepStrictEqual([overlap[0].startWordIndex, overlap[0].endWordIndex], [0, 3], '保留先出现的区间');
assert.strictEqual(
  validateHighlights([{ startWordIndex: 0, endWordIndex: 0 }, { startWordIndex: 1, endWordIndex: 1 }, { startWordIndex: 2, endWordIndex: 2 }], 8, 2).length,
  2, 'max 上限生效',
);

// ── 2) 端到端(stub LLM):canned JSON 含一条越界项,应被拒绝而非崩溃 ──────────
setHighlightSelector(async () => [
  { startWordIndex: 0, endWordIndex: 1, title: '开场' },
  { startWordIndex: 0, endWordIndex: 99, title: '越界', reason: 'bad' }, // out-of-range → dropped, not a crash
  { startWordIndex: 2, endWordIndex: 6, title: '最精彩', reason: '高信息密度' },
]);

const res = await execHighlightTool('find_highlights', { count: 5, ratio: '9:16' }, ctx) as {
  ok: boolean; count: number; shorts: { timelineId: string; title: string; startFrame: number; endFrame: number; ratio: string }[];
};
assert.strictEqual(res.ok, true, '工具成功返回');
assert.strictEqual(res.shorts.length, 2, '3 条候选里越界的被剔除 → 2 条短视频');
assert.strictEqual(res.count, 2);

// 排序后:[0,1]=开场,[2,6]=最精彩
assert.deepStrictEqual(res.shorts.map((s) => s.title), ['开场', '最精彩']);
const hot = res.shorts[1];
assert.deepStrictEqual([hot.startFrame, hot.endFrame, hot.ratio], [30, 90, '9:16'], '高光帧区间来自词边界 ms×fps');

const doc = draft.getDoc();
assert.strictEqual(doc.activeTimelineId, originalActiveId, 'activate:false → 结束后视图回到原序列');
assert.strictEqual(doc.timelines.length, 3, '原序列 + 2 条短视频');

// 每条短视频都是 9:16 重定位后的画布(cover)
for (const s of res.shorts) {
  const tl = doc.timelines.find((t) => t.id === s.timelineId)!;
  assert.deepStrictEqual([tl.width, tl.height, tl.fit], [1080, 1920, 'cover'], `${s.title} 是竖屏 9:16 cover`);
}

// ── 3) 富样本(最精彩 [2,6]):裁剪只留高光段并保持词帧一致 ────────────────
const short = doc.timelines.find((t) => t.id === hot.timelineId)!;
const talk = short.items.find((it) => it.id === 'talk')!;

// 切点落在词边界,保留词的文本/时间戳一字未改;外侧词由 deletedWordIdx 标记。
assert.strictEqual(talk.transcript!.length, 8, '转写词一条不删(仅标记删除),词↔帧仍成对');
// Fork: a video clip is trimmed to its media window instead of word-marked, so
// the picture really starts at the highlight (source frame 30).
assert.deepStrictEqual(talk.deletedWordIdx ?? [], [], 'video highlight is a media trim, not word marks');
assert.strictEqual(talk.srcInFrame, 30, 'video resumes at the highlight start in the source');
assert.strictEqual(talk.transcript![2].text, 'this', '保留词文本未改');
assert.strictEqual(talk.transcript![2].start, 1000, '保留词起点 ms 未改');
assert.strictEqual(talk.transcript![6].end, 3000, '保留词终点 ms 未改');
assert.deepStrictEqual(talk.transcript!.map((w) => w.text), words.map((w) => w.text), '任何词的文本都没被改写');
// 高光段被平移到 0,时长 = 帧区间跨度
assert.strictEqual(talk.startFrame, 0, '高光段起播帧对齐到 0');
assert.strictEqual(talk.durationInFrames, 60, 'clip 时长 = spanEnd-spanStart = 90-30');

// 其余 clip:交叠的 MG 被裁并平移;完全在区间外的 MG 被删
const ov = short.items.find((it) => it.id === 'ov')!;
assert.deepStrictEqual([ov.startFrame, ov.durationInFrames], [30, 30], '交叠 MG 裁到区间内并平移 -spanStart');
assert.strictEqual(short.items.find((it) => it.id === 'far'), undefined, '区间外 MG 被删除');
assert.strictEqual(short.items.length, 2, '短视频只剩高光跨度内的 clip');

// [0,1] 那条短视频:两条 MG 都在区间外 → 只剩口播
const opening = doc.timelines.find((t) => t.id === res.shorts[0].timelineId)!;
assert.strictEqual(opening.items.length, 1, '开场短视频只剩口播 clip');
assert.strictEqual(opening.items[0].durationInFrames, 30, '开场时长 = 前两词跨度');

// ── 4) 无转写 → 明确报错,不崩溃、不建序列 ──────────────────────────────────
const bareState: TimelineState = { fps: 30, width: 1920, height: 1080, selectedId: null, items: [{ id: 'v', track: 'V1', startFrame: 0, durationInFrames: 90, name: 'v', kind: 'video', src: '/v.mp4' }] };
const bare = makeDraft(docFromTimeline(bareState));
const bareCtx: AgentContext = { commands: bare.commands, getState: bare.getState, getDoc: bare.getDoc, getCreativeMode: () => null, templates: [], audio: [] };
const err = await execHighlightTool('find_highlights', { count: 3 }, bareCtx) as { error?: string };
assert.ok(err.error && /转写/.test(err.error), '无转写返回清晰错误');
assert.strictEqual(bare.getDoc().timelines.length, 1, '错误路径不新建任何序列');


// ── 5) Fork: explicit ranges on a rough-cut timeline (two windowed pieces of one source) ──
// Piece a plays source 0–60 at timeline 0; piece b plays source 120–210 at timeline 60.
// Word timeline starts: a 0/15/30/45, b 60/78/96/120; ends: a 15/30/45/60, b 78/96/120/150.
const cutWords: TranscriptWord[] = [
  { text: 'uno', start: 0, end: 500 }, { text: 'due', start: 500, end: 1000 },
  { text: 'tre', start: 1000, end: 1500 }, { text: 'quattro', start: 1500, end: 2000 },
  { text: 'cinque', start: 4000, end: 4600 }, { text: 'sei', start: 4600, end: 5200 },
  { text: 'sette', start: 5200, end: 6000 }, { text: 'otto', start: 6000, end: 7000 },
];
const roughState: TimelineState = {
  fps: 30, width: 1920, height: 1080, selectedId: null,
  items: [
    { id: 'a', track: 'V1', startFrame: 0, durationInFrames: 60, srcInFrame: 0, name: 'talk', kind: 'video', src: '/talk.mp4', transcript: cutWords },
    { id: 'b', track: 'V1', startFrame: 60, durationInFrames: 90, srcInFrame: 120, name: 'talk', kind: 'video', src: '/talk.mp4', transcript: cutWords },
    { id: 'card', track: 'V2', startFrame: 40, durationInFrames: 30, name: 'Chapter card', kind: 'motion-graphic', code: '' },
  ],
  markers: [
    { id: 'm-in', scope: 'project', fromFrame: 60, durationFrames: 0, note: 'dentro', color: 'yellow' },
    { id: 'm-out', scope: 'project', fromFrame: 130, durationFrames: 0, note: 'fuori', color: 'yellow' },
  ],
};
const rough = makeDraft(docFromTimeline(roughState));
const roughCtx: AgentContext = { commands: rough.commands, getState: rough.getState, getDoc: rough.getDoc, getCreativeMode: () => null, templates: [], audio: [] };
const roughActive = rough.getDoc().activeTimelineId;
setHighlightSelector(async () => { throw new Error('explicit ranges must not call the LLM'); });

const explicit = await execHighlightTool('find_highlights', {
  ratio: '9:16',
  ranges: [
    { startSeconds: 1.6, endSeconds: 3.3, title: 'Il punto', reason: 'hook' }, // 48→45, 99→96 after snapping
    { startFrame: 0, endFrame: 150, title: 'Tutto', }, // overlaps the first one: allowed
  ],
}, roughCtx) as {
  ok: boolean; selector: string; shorts: { timelineId: string; title: string; startFrame: number; endFrame: number; reason?: string; warnings?: string[] }[];
};
assert.strictEqual(explicit.ok, true, 'explicit ranges succeed');
assert.strictEqual(explicit.selector, 'explicit');
assert.deepStrictEqual(explicit.shorts.map((s) => [s.title, s.startFrame, s.endFrame]), [['Il punto', 45, 96], ['Tutto', 0, 150]], 'edges snap to word boundaries; overlaps kept');
assert.strictEqual(explicit.shorts[0].reason, 'hook');
assert.ok(explicit.shorts[0].warnings?.some((w) => w.includes('Chapter card')), 'cut chapter card is reported');
assert.strictEqual(explicit.shorts[1].warnings, undefined, 'a card fully inside the range is not reported');
const roughDoc = rough.getDoc();
assert.strictEqual(roughDoc.activeTimelineId, roughActive, 'view returns to the source timeline');
assert.strictEqual(roughDoc.timelines.length, 3);
const point = roughDoc.timelines.find((t) => t.id === explicit.shorts[0].timelineId)!;
assert.deepStrictEqual([point.width, point.height, point.fit], [1080, 1920, 'cover']);
const pa = point.items.find((it) => it.id === 'a')!;
const pb = point.items.find((it) => it.id === 'b')!;
assert.deepStrictEqual([pa.startFrame, pa.durationInFrames, pa.srcInFrame], [0, 15, 45], 'first piece keeps its tail');
assert.deepStrictEqual([pb.startFrame, pb.durationInFrames, pb.srcInFrame], [15, 36, 120], 'second piece keeps its head, still at source 120');
const card = point.items.find((it) => it.id === 'card')!;
assert.deepStrictEqual([card.startFrame, card.durationInFrames], [0, 25], 'card trimmed into the span');
assert.deepStrictEqual(point.markers?.map((m) => [m.id, m.fromFrame]), [['m-in', 15]], 'markers inside shift, outside go');
const source = roughDoc.timelines.find((t) => t.id === roughActive)!;
assert.strictEqual(source.items.length, 3, 'source timeline untouched');
assert.strictEqual(source.markers?.length, 2, 'source markers untouched');

// Bad ranges fail loudly and create nothing.
for (const [ranges, pattern] of [
  [[{ startSeconds: 1, endSeconds: 9, title: 'x' }], /outside the timeline/],
  [[{ startSeconds: 3, endSeconds: 2, title: 'x' }], /after start/],
  [[{ startSeconds: 1, endSeconds: 1.5, title: 'x' }], /outside 1–180s/],
  [[{ title: 'x' }], /required/],
  [[], /non-empty/],
] as const) {
  const bad = await execHighlightTool('find_highlights', { ranges }, roughCtx) as { error?: string };
  assert.ok(bad.error && pattern.test(bad.error), `rejects ${JSON.stringify(ranges)}: ${bad.error}`);
}
assert.strictEqual(rough.getDoc().timelines.length, 3, 'rejected ranges create no timeline');
assert.strictEqual(rough.getDoc().activeTimelineId, roughActive, 'rejected ranges restore the view');
assert.throws(() => validateExplicitRanges(new Array(11).fill({ startSeconds: 0, endSeconds: 2, title: 'x' }), { fps: 30, durationInFrames: 150 }), /at most 10/);

setHighlightSelector(null); // 还原真 LLM 路径
console.log('highlight-tool.check: ok');
