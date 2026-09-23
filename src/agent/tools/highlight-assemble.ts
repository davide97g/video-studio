// Fork: split out of highlight-tool.ts — one short timeline per frame span:
// duplicate + retarget the source timeline, trim every clip to the span,
// move the markers that fall inside it.
import type { AgentContext } from '../context';
import type { AspectPreset } from '../../editor/types';
import { sourceWindowForTimelineRange } from '../../editor/sourceLimit';
import { hasOperationalTranscript } from '../../transcript/types';
import type { Highlight } from './highlight-tool';

export interface Short {
  timelineId: string;
  title: string;
  startFrame: number;
  endFrame: number;
  ratio: string;
  reason?: string;
  /** Fork: motion graphics the range cuts into (chapter cards lose their intro / outro). */
  warnings?: string[];
}


/** One short to cut: an absolute frame span of the source timeline. */
export interface ShortSpan {
  title: string;
  reason?: string;
  startFrame: number;
  endFrame: number;
}


export interface WordTrim {
  transcribedId: string;
  wordCount: number;
  wordRange: (spanIndex: number) => Highlight;
}

/**
 * Fork: one short per absolute frame span of the source timeline. With `words`
 * (LLM path) the transcribed non-video clip is word-trimmed; without it every
 * clip is frame-trimmed, which is what cut / rough-cut timelines need.
 */
export function assembleShortsFromSpans(
  ctx: AgentContext,
  srcTimelineId: string,
  spans: ShortSpan[],
  preset: AspectPreset,
  words?: WordTrim,
): Short[] {
  const shorts: Short[] = [];
  spans.forEach((span, index) => {
    const copyId = ctx.commands.duplicateTimeline(srcTimelineId, {
      name: span.title,
      retarget: { width: preset.width, height: preset.height, fit: 'cover' },
      activate: false,
    });
    ctx.commands.switchTimeline(copyId); // The clip-by-clip command only works on the active sequence → cut to the copy first
    const cutGraphics = trimCopyToHighlight(
      ctx,
      words ? { id: words.transcribedId, wordCount: words.wordCount, hl: words.wordRange(index) } : null,
      span.startFrame,
      span.endFrame,
    );
    shiftMarkersToSpan(ctx, span.startFrame, span.endFrame);
    shorts.push({
      timelineId: copyId,
      title: span.title,
      startFrame: span.startFrame,
      endFrame: span.endFrame,
      ratio: preset.label,
      ...(span.reason ? { reason: span.reason } : {}),
      ...(cutGraphics.length ? { warnings: cutGraphics.map((name) => `motion graphic "${name}" is cut by the range`) } : {}),
    });
  });
  return shorts;
}

/** Project markers inside the span move with it; the rest would point at the wrong moment, so they go. */
function shiftMarkersToSpan(ctx: AgentContext, spanStart: number, spanEnd: number): void {
  for (const m of ctx.getState().markers ?? []) {
    if (m.scope !== 'project') continue;
    if (m.fromFrame < spanStart || m.fromFrame >= spanEnd) ctx.commands.removeMarker(m.id);
    else ctx.commands.updateMarker(m.id, { fromFrame: m.fromFrame - spanStart });
  }
}

/** On the current active copy, cut out all content except [spanStart,spanEnd) and translate the interval to 0.
 *  Returns the names of motion graphics whose head or tail the span cuts off. */
function trimCopyToHighlight(
  ctx: AgentContext,
  transcribed: { id: string; wordCount: number; hl: Highlight } | null,
  spanStart: number,
  spanEnd: number,
): string[] {
  const snapshot = [...ctx.getState().items]; // Snapshot first: subsequent editing does not change the absolute frame bits of other clips
  const cutGraphics: string[] = [];

  // 1) Transcribe clip: delete words other than highlights ("delete text = delete video", word ↔ frame consistency is guaranteed by this mechanism),
  //    The reserved words are played in order, and then the whole pan is moved to frame 0 so that the short video starts from the highlight.
  // Fork: a video clip plays its media window, so it is trimmed like any other
  // media clip in step 2 (srcInFrame advances to the highlight); word marks
  // would have left it showing the source from frame 0.
  const transcribedId = transcribed?.id ?? null;
  const transcribedIsVideo = snapshot.find((it) => it.id === transcribedId)?.kind === 'video';
  const wordTrimmed = transcribed != null && !transcribedIsVideo;
  if (wordTrimmed) {
    const { hl, wordCount } = transcribed;
    const outside: number[] = [];
    for (let i = 0; i < wordCount; i++) if (i < hl.startWordIndex || i > hl.endWordIndex) outside.push(i);
    if (outside.length) ctx.commands.deleteWords(transcribed.id, outside);
    ctx.commands.moveItem(transcribed.id, { startFrame: 0 });
  }

  // 2) The rest of the clips: intersect with [spanStart,spanEnd) - delete without overlap, crop and translate with -spanStart.
  for (const it of snapshot) {
    if (wordTrimmed && it.id === transcribedId) continue;
    const itemEnd = it.startFrame + it.durationInFrames;
    const oStart = Math.max(it.startFrame, spanStart);
    const oEnd = Math.min(itemEnd, spanEnd);
    if (oEnd <= oStart) {
      ctx.commands.removeItem(it.id);
      continue;
    }
    if (it.kind === 'motion-graphic' && (oStart > it.startFrame || oEnd < itemEnd)) cutGraphics.push(it.name);
    const leftTrim = oStart - it.startFrame;
    // Active media (video/audio) left clipping needs to be advanced srcInFrame simultaneously; MG/text is passive, and the timeline animation follows the starting point.
    // ponytail: MG will lose the opening animation if its head is cropped, so short video scenes are acceptable.
    ctx.commands.setItemTiming(it.id, {
      startFrame: oStart - spanStart,
      durationInFrames: oEnd - oStart,
      srcInFrame: it.src
        ? sourceWindowForTimelineRange(
            it.kind === 'audio' && hasOperationalTranscript(it) ? { ...it, playbackRate: 1 } : it,
            leftTrim,
            oEnd - oStart,
          ).startFrame
        : undefined,
    });
  }
  return cutGraphics;
}

