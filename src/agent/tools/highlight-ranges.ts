// Fork: find_highlights with caller-picked `ranges` (yt-shorts skill). No LLM,
// no transcript needed; every clip is frame-trimmed, so rough-cut timelines
// with many windowed pieces work too.
import type { AgentContext } from '../context';
import type { AspectPreset, TimelineItem } from '../../editor/types';
import { sourceFramesToTimelineFrames } from '../../editor/sourceLimit';
import { hasOperationalTranscript } from '../../transcript/types';
import { assembleShortsFromSpans, type ShortSpan } from './highlight-assemble';

type Args = Record<string, unknown>;

const MIN_RANGE_SECONDS = 1;
const MAX_RANGE_SECONDS = 180;
const MAX_RANGES = 10;
const SNAP_SECONDS = 0.4;

/**
 * Fork: validate caller-picked ranges (absolute timeline frames or seconds of
 * the source timeline). Throws with a readable reason on the first bad entry
 * instead of silently dropping it — the caller chose these on purpose.
 * Overlaps are allowed (the same moment may feed two shorts).
 */
export function validateExplicitRanges(
  raw: unknown,
  opts: { fps: number; durationInFrames: number },
): ShortSpan[] {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('ranges must be a non-empty array');
  if (raw.length > MAX_RANGES) throw new Error(`at most ${MAX_RANGES} ranges per call`);
  return raw.map((entry, index) => {
    const o = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const frameOf = (frameKey: string, secondsKey: string): number => {
      const frame = o[frameKey];
      const seconds = o[secondsKey];
      if (typeof frame === 'number' && Number.isFinite(frame)) return Math.round(frame);
      if (typeof seconds === 'number' && Number.isFinite(seconds)) return Math.round(seconds * opts.fps);
      throw new Error(`ranges[${index}]: ${secondsKey} or ${frameKey} is required`);
    };
    const startFrame = frameOf('startFrame', 'startSeconds');
    const endFrame = frameOf('endFrame', 'endSeconds');
    if (startFrame < 0 || endFrame > opts.durationInFrames) {
      throw new Error(`ranges[${index}]: outside the timeline (0–${(opts.durationInFrames / opts.fps).toFixed(2)}s)`);
    }
    if (endFrame <= startFrame) throw new Error(`ranges[${index}]: end must be after start`);
    const seconds = (endFrame - startFrame) / opts.fps;
    if (seconds < MIN_RANGE_SECONDS || seconds > MAX_RANGE_SECONDS) {
      throw new Error(`ranges[${index}]: ${seconds.toFixed(2)}s is outside ${MIN_RANGE_SECONDS}–${MAX_RANGE_SECONDS}s`);
    }
    const title = typeof o.title === 'string' && o.title.trim() ? o.title.trim() : `Short ${index + 1}`;
    return { title, reason: typeof o.reason === 'string' && o.reason.trim() ? o.reason.trim() : undefined, startFrame, endFrame };
  });
}

/** Word start/end boundaries in timeline frames, from every transcribed media clip (windowed pieces included). */
function wordBoundaries(items: readonly TimelineItem[], fps: number): { starts: number[]; ends: number[] } {
  const starts: number[] = [];
  const ends: number[] = [];
  for (const it of items) {
    if ((it.kind !== 'video' && it.kind !== 'audio') || !hasOperationalTranscript(it)) continue;
    const deleted = new Set(it.deletedWordIdx ?? []);
    const toTimeline = (ms: number) =>
      it.startFrame + sourceFramesToTimelineFrames(it, (ms / 1000) * fps - (it.srcInFrame ?? 0));
    it.transcript.forEach((w, i) => {
      if (deleted.has(i)) return;
      const s = toTimeline(w.start);
      const e = toTimeline(w.end);
      if (s >= it.startFrame && s < it.startFrame + it.durationInFrames) starts.push(Math.round(s));
      if (e > it.startFrame && e <= it.startFrame + it.durationInFrames) ends.push(Math.round(e));
    });
  }
  return { starts, ends };
}

function snapTo(frame: number, candidates: readonly number[], maxDelta: number): number {
  let best = frame;
  let bestDelta = maxDelta + 1;
  for (const c of candidates) {
    const d = Math.abs(c - frame);
    if (d < bestDelta) {
      best = c;
      bestDelta = d;
    }
  }
  return bestDelta <= maxDelta ? best : frame;
}

/** Fork: find_highlights with caller-picked `ranges` — no LLM, frame trims, works on rough-cut timelines. */
export function execExplicitRanges(args: Args, ctx: AgentContext, preset: AspectPreset): unknown {
  const doc = ctx.getDoc();
  const originalActiveId = doc.activeTimelineId;
  const wanted = typeof args.timelineId === 'string' && args.timelineId ? args.timelineId : originalActiveId;
  const source = doc.timelines.find((t) => t.id === wanted || t.id.startsWith(wanted));
  if (!source) return { error: `unknown timelineId ${wanted}; use manage_timelines list` };
  if (source.id !== originalActiveId) ctx.commands.switchTimeline(source.id);
  const state = ctx.getState();
  const durationInFrames = state.items.reduce((max, it) => Math.max(max, it.startFrame + it.durationInFrames), 0);
  let spans: ShortSpan[];
  try {
    spans = validateExplicitRanges(args.ranges, { fps: state.fps, durationInFrames });
  } catch (err) {
    ctx.commands.switchTimeline(originalActiveId);
    return { error: `find_highlights ranges: ${(err as Error).message}` };
  }
  if (args.snapToWords !== false) {
    const { starts, ends } = wordBoundaries(state.items, state.fps);
    const maxDelta = Math.round(SNAP_SECONDS * state.fps);
    spans = spans.map((span) => {
      const startFrame = snapTo(span.startFrame, starts, maxDelta);
      const endFrame = snapTo(span.endFrame, ends, maxDelta);
      return endFrame > startFrame ? { ...span, startFrame, endFrame } : span;
    });
  }
  const shorts = assembleShortsFromSpans(ctx, source.id, spans, preset);
  ctx.commands.switchTimeline(originalActiveId);
  return {
    ok: true,
    sourceTimelineId: source.id,
    count: shorts.length,
    shorts: shorts.map((s) => ({
      ...s,
      startSeconds: +(s.startFrame / state.fps).toFixed(3),
      endSeconds: +(s.endFrame / state.fps).toFixed(3),
    })),
    selector: 'explicit',
  };
}

