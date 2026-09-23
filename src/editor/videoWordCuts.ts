// Fork: "delete text = delete video" for real. A video clip plays its media
// window continuously (only audio clips render word-driven), so marking words
// deleted on a video left the picture and sound untouched and just shortened
// the clip's tail. Struck words on video are instead turned into cuts with the
// same split/remove(ripple) planner remove_silence uses: one undo step, and each
// kept piece keeps its own slice of the transcript.
import type { Action } from './reduce';
import type { TimelineItem } from './types';
import type { SilenceSpan } from '../audio/silence';
import { hasOperationalTranscript } from '../transcript/types';
import { planSilenceRemoval, spansToLocalCuts } from './silenceRebuild';

/** Whisper word timestamps are coarse: keep this much of the neighbours' edges. */
const EDGE_GUARD_MS = 60;

/** Source-ms spans covering each run of consecutive struck words. */
export function struckWordSpans(item: TimelineItem, idxs: readonly number[]): SilenceSpan[] {
  const words = item.transcript ?? [];
  const struck = [...new Set(idxs)].filter((i) => i >= 0 && i < words.length).sort((a, b) => a - b);
  const spans: SilenceSpan[] = [];
  for (let k = 0; k < struck.length; k += 1) {
    const first = struck[k]!;
    let last = first;
    while (struck[k + 1] === last + 1) last = struck[++k]!;
    const prev = words[first - 1];
    const next = words[last + 1];
    // Cut from the struck run's start to the next kept word, so the pause
    // before the run stays and the following word lands where the run began.
    const startMs = prev ? Math.max(prev.end, words[first]!.start - EDGE_GUARD_MS) : words[first]!.start;
    const endMs = next ? Math.max(words[last]!.end, next.start - EDGE_GUARD_MS) : words[last]!.end;
    if (endMs > startMs) spans.push({ startMs, endMs });
  }
  return spans;
}

/** Source-ms spans a pause cap removes: the part of each capped gap beyond the
 * cap (key = index of the word after the gap, as in TimelineItem.gapCapsMs). */
export function cappedGapSpans(item: TimelineItem, gapCapsMs: Readonly<Record<string, number>>): SilenceSpan[] {
  const words = item.transcript ?? [];
  const spans: SilenceSpan[] = [];
  for (const [key, capMs] of Object.entries(gapCapsMs)) {
    const next = words[Number(key)];
    const prev = words[Number(key) - 1];
    if (!next || !prev || !Number.isFinite(capMs)) continue;
    const startMs = prev.end + Math.max(0, capMs);
    if (next.start > startMs) spans.push({ startMs, endMs: next.start });
  }
  return spans.sort((a, b) => a.startMs - b.startMs);
}

/**
 * Split/remove actions that cut struck words (and optionally capped pauses) out
 * of a video clip, or null when
 * the clip cannot be cut this way (not video, no transcript, retimed, zoomed)
 * and callers should fall back to marking the words.
 */
export function planVideoWordCuts(
  item: TimelineItem | undefined,
  idxs: readonly number[],
  fps: number,
  makeId: () => string,
  gapCapsMs: Readonly<Record<string, number>> = {},
): Action[] | null {
  if (!item || item.kind !== 'video' || !hasOperationalTranscript(item)) return null;
  if ((item.playbackRate ?? 1) !== 1 || item.zoom) return null;
  const spans = [...struckWordSpans(item, idxs), ...cappedGapSpans(item, gapCapsMs)]
    .sort((a, b) => a.startMs - b.startMs);
  const cuts = spansToLocalCuts(item, spans, fps);
  return planSilenceRemoval(item, cuts, makeId).actions;
}
