// Pure helpers shared between the native-ASR worker and its verification.
import type { DesktopAsrChunk } from '../shared/desktop-inference.ts';
import { ASR_INFERENCE_CONTRACT } from '../shared/asr-inference-contract.ts';
import { ASR_MODELS } from '../shared/asr-models.ts';

export const NATIVE_ASR_SAMPLE_RATE = ASR_INFERENCE_CONTRACT.sampleRate;

// Preserve the desktop-native filenames supported before GGML companions were
// recorded in the shared catalog. New companions should come from the catalog.
const LEGACY_GGML_MODEL_FILES: Readonly<Record<string, string>> = {
  'Xenova/whisper-small': 'ggml-small-q5_1.bin',
  'Xenova/whisper-medium': 'ggml-medium-q5_1.bin',
};

export function nativeGgmlFileName(modelId: string): string | undefined {
  return ASR_MODELS.find((model) => model.modelId === modelId)?.ggmlFile?.fileName
    ?? LEGACY_GGML_MODEL_FILES[modelId];
}

export interface WhisperWordToken {
  readonly text?: string;
  readonly offsets?: { from: number; to: number };
}

export interface WhisperJsonSegment {
  readonly text?: string;
  readonly tokens?: readonly WhisperWordToken[];
}

export interface WhisperJson {
  readonly transcription?: readonly WhisperJsonSegment[];
}

export function whisperLanguage(language: string | undefined): string {
  const value = (language ?? '').trim().toLowerCase();
  if (!value || value === 'auto' || value === 'autodetect') return 'auto';
  if (value.startsWith('zh') || value === 'cmn' || value === 'yue') return 'zh';
  if (value.startsWith('en')) return 'en';
  return value.slice(0, 3);
}

// whisper.cpp tokens are BPE pieces; the word boundary is the leading space.
// A piece without one ("azzi" after " rag") continues the previous word for
// space-delimited scripts. CJK pieces stay one chunk each, as before.
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const WORD_CHAR = /[\p{L}\p{N}'’]/u;

type WordChunk = { text: string; start: number; end: number };

function continuesWord(raw: string, piece: string, previous: WordChunk | undefined): boolean {
  if (!previous || /^\s/.test(raw)) return false;
  const last = previous.text.slice(-1);
  if (CJK.test(piece) || CJK.test(last)) return false;
  return WORD_CHAR.test(piece[0] ?? '') && WORD_CHAR.test(last);
}

/** Merge pieces (ms offsets) into words. Segments can break mid-word ("v" +
 * "ederlo"), so merging runs across them; the leading space still decides. */
function piecesToWords(pieces: readonly { raw: string; start: number; end: number }[]): DesktopAsrChunk[] {
  const chunks: WordChunk[] = [];
  let previous: WordChunk | undefined;
  // A "." or "," glued to a number is only kept when a digit follows ("4.8").
  let pendingSeparator: string | null = null;
  for (const { raw, start, end } of pieces) {
    const piece = raw.trim();
    if (!piece) continue;
    const glued = !/^\s/.test(raw);
    if (pendingSeparator && !(glued && /^\p{N}/u.test(piece))) pendingSeparator = null;
    if (/^[.,]$/.test(piece) && glued && previous && /\p{N}$/u.test(previous.text)) {
      pendingSeparator = piece;
      continue;
    }
    // Elisions ("l'" + "idea") keep the apostrophe inside the word.
    if (/^['’]$/.test(piece) && previous && glued) {
      previous.text += piece;
      previous.end = end;
      continue;
    }
    if (/[<>,_.!?。，、！？；：""''《》\s]+$/.test(piece)) continue;
    if (piece.startsWith('[') || piece.endsWith(']')) continue;
    if (previous && continuesWord(raw, piece, previous)) {
      previous.text += (pendingSeparator ?? '') + piece;
      previous.end = end;
      pendingSeparator = null;
      continue;
    }
    previous = { text: piece, start, end };
    chunks.push(previous);
  }
  return chunks;
}

/** Project whisper.cpp token output into the desktop ASR chunk contract. */
export function whisperTokensToChunks(
  transcription: readonly WhisperJsonSegment[] | undefined,
): { text: string; chunks: DesktopAsrChunk[] } {
  const pieces: { raw: string; start: number; end: number }[] = [];
  let text = '';
  for (const segment of transcription ?? []) {
    const segmentText = (segment.text ?? '').trim();
    if (segmentText) text = text ? `${text}\n${segmentText}` : segmentText;
    for (const token of segment.tokens ?? []) {
      const offsets = token.offsets;
      if (offsets && typeof offsets.from === 'number' && typeof offsets.to === 'number') {
        pieces.push({ raw: token.text ?? '', start: Math.round(offsets.from), end: Math.round(offsets.to) });
      }
    }
  }
  return { text, chunks: piecesToWords(pieces) };
}

/** Project whisper.cpp server verbose_json words (seconds) into the chunk
 * contract. The server reports BPE pieces here too, so they are merged. */
export function whisperWordsToChunks(
  words: readonly { word?: string; start?: number; end?: number }[] | undefined,
): DesktopAsrChunk[] {
  return piecesToWords((words ?? []).flatMap((word) => (
    typeof word.start === 'number' && typeof word.end === 'number'
      ? [{ raw: word.word ?? '', start: Math.round(word.start * 1000), end: Math.round(word.end * 1000) }]
      : []
  )));
}

export async function writeWav(samples: Float32Array, path: string): Promise<void> {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + samples.length * 2, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(NATIVE_ASR_SAMPLE_RATE, 24);
  header.writeUInt32LE(NATIVE_ASR_SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(samples.length * 2, 40);
  const pcm = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]!));
    pcm.writeInt16LE(Math.round(clamped * 32767), i * 2);
  }
  const { writeFile } = await import('node:fs/promises');
  await writeFile(path, Buffer.concat([header, pcm]));
}
