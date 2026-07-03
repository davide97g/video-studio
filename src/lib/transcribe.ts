import type { TranscriptSegment, TranscriptWord } from "../state";

const TRANSCRIBE_URL = import.meta.env.VITE_TRANSCRIBE_URL ?? "http://localhost:8010";

export type TranscriptResult = {
  segments: TranscriptSegment[];
  words: TranscriptWord[];
};

export async function transcribeVideo(file: File): Promise<TranscriptResult> {
  const body = new FormData();
  body.set("file", file);

  const res = await fetch(`${TRANSCRIBE_URL}/transcribe`, {
    method: "POST",
    body,
  });

  if (!res.ok) {
    const message = await res.text().catch(() => "");
    throw new Error(message || `Trascrizione fallita (${res.status}).`);
  }

  const parsed = (await res.json()) as {
    segments?: Array<{ start: number; end: number; text: string; words?: TranscriptWord[] }>;
  };

  const words: TranscriptWord[] = [];
  const segments =
    parsed.segments?.map((segment) => {
      if (segment.words) words.push(...segment.words);
      return {
        id: crypto.randomUUID(),
        start: segment.start,
        end: segment.end,
        text: segment.text.trim(),
      };
    }) ?? [];

  return { segments, words };
}
