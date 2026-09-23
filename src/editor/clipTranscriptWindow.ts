import type { TimelineItem } from './types';
import { sourceWindowForTimelineRange } from './sourceLimit';
import type { TranscriptWord } from '../transcript/types';

/** A video clip plays one media window of its source, so it only owns the words
 *  whose midpoint lies inside that window — a partition, so a split never puts a
 *  straddling word in both halves. Attaching the whole file's transcript to a
 *  trimmed/split clip made later word ops retime it to the full file. Audio
 *  keeps the full stream: its window is word-driven. */
export function clipOwnedWords(it: TimelineItem, words: TranscriptWord[], fps: number): TranscriptWord[] {
  if (it.kind === 'audio') return words;
  const window = sourceWindowForTimelineRange(it, 0, it.durationInFrames);
  const owned = words.filter((word) => {
    const mid = ((word.start + word.end) / 2 / 1000) * fps;
    return mid >= window.startFrame && mid < window.endFrame;
  });
  return owned.length === words.length ? words : owned;
}
