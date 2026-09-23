import assert from 'node:assert/strict';
import {
  nativeGgmlFileName,
  whisperTokensToChunks,
  whisperWordsToChunks,
} from './native-asr-utils';

assert.deepEqual(
  [
    'Xenova/whisper-tiny',
    'onnx-community/whisper-base_timestamped',
    'Xenova/whisper-small',
    'Xenova/whisper-medium',
    'onnx-community/whisper-large-v3-turbo_timestamped',
  ].map(nativeGgmlFileName),
  [
    'ggml-tiny-q5_1.bin',
    'ggml-base-q5_1.bin',
    'ggml-small-q5_1.bin',
    'ggml-medium-q5_1.bin',
    'ggml-large-v3-turbo-q5_0.bin',
  ],
  'desktop-native GGML resolution covers every supported tier',
);
assert.equal(nativeGgmlFileName('unknown/model'), undefined, 'unknown models stay unsupported');

// Language mapping and token->chunk projection are pure; the real whisper-cli
// invocation is exercised by the desktop smoke (native-asr-service).
const transcription = [
  {
    text: 'Hello world.',
    tokens: [
      { text: 'Hello', offsets: { from: 80, to: 350 } },
      { text: ' world', offsets: { from: 350, to: 550 } },
      { text: '.', offsets: { from: 550, to: 620 } },
    ],
  },
  {
    text: 'This is fine.',
    tokens: [
      { text: ' This', offsets: { from: 900, to: 1200 } },
      { text: ' is', offsets: { from: 1200, to: 1340 } },
      { text: ' fine', offsets: { from: 1340, to: 1700 } },
      { text: '.', offsets: { from: 1700, to: 1780 } },
    ],
  },
];
const projected = whisperTokensToChunks(transcription as never);
assert.equal(projected.text, 'Hello world.\nThis is fine.', 'segment text is joined');
assert.deepEqual(
  projected.chunks.map((chunk) => chunk.text),
  ['Hello', 'world', 'This', 'is', 'fine'],
  'punctuation-only tokens are dropped, word tokens are kept in order',
);
assert.deepEqual(
  projected.chunks.map((chunk) => [chunk.start, chunk.end]),
  [[80, 350], [350, 550], [900, 1200], [1200, 1340], [1340, 1700]],
  'millisecond offsets are preserved',
);

// BPE pieces without a leading space continue the previous word (Italian
// "rag"+"azzi"), elisions keep their apostrophe, CJK pieces stay separate.
{
  const merged = whisperTokensToChunks([
    {
      text: 'Ragazzi, l\'idea è 40 per cento.',
      tokens: [
        { text: ' Rag', offsets: { from: 0, to: 100 } },
        { text: 'azzi', offsets: { from: 100, to: 300 } },
        { text: ',', offsets: { from: 300, to: 320 } },
        { text: ' l', offsets: { from: 400, to: 450 } },
        { text: "'", offsets: { from: 450, to: 470 } },
        { text: 'idea', offsets: { from: 470, to: 700 } },
        { text: ' è', offsets: { from: 700, to: 800 } },
        { text: ' 4', offsets: { from: 800, to: 850 } },
        { text: '0', offsets: { from: 850, to: 900 } },
        { text: ' per', offsets: { from: 900, to: 1000 } },
        { text: ' c', offsets: { from: 1000, to: 1050 } },
        { text: 'ento', offsets: { from: 1050, to: 1300 } },
        { text: '.', offsets: { from: 1300, to: 1320 } },
      ],
    },
    {
      text: '你好世界',
      tokens: [
        { text: '你', offsets: { from: 2000, to: 2100 } },
        { text: '好', offsets: { from: 2100, to: 2200 } },
        { text: '世界', offsets: { from: 2200, to: 2400 } },
      ],
    },
  ] as never);
  assert.deepEqual(
    merged.chunks.map((chunk) => chunk.text),
    ['Ragazzi', "l'idea", 'è', '40', 'per', 'cento', '你', '好', '世界'],
    'sub-word pieces are merged into words',
  );
  assert.deepEqual(merged.chunks[0], { text: 'Ragazzi', start: 0, end: 300 }, 'merged word spans its pieces');
  assert.deepEqual(merged.chunks[1], { text: "l'idea", start: 400, end: 700 });
}

// Special tokens (BOS/EOS/silence) and empty entries are skipped.
const noisy = whisperTokensToChunks([
  { text: '', tokens: [{ text: '[BOS]', offsets: { from: 0, to: 1 } }] },
  { text: '', tokens: [{ text: '', offsets: { from: 1, to: 2 } }] },
] as never);
assert.equal(noisy.text, '', 'empty and special tokens produce no text');
assert.equal(noisy.chunks.length, 0, 'no chunks from special tokens');

console.log('native-asr-worker.verify: whisper token projection OK');

// whisper-server verbose_json words projection (seconds -> ms).
const serverWords = whisperWordsToChunks([
  { word: ' 大家好', start: 0.01, end: 0.73 },
  { word: ',', start: 1.13, end: 1.22 },
  { word: '歡迎', start: 1.22, end: 1.64 },
] as never);
assert.deepEqual(
  serverWords,
  [
    { text: '大家好', start: 10, end: 730 },
    { text: '歡迎', start: 1220, end: 1640 },
  ],
  'server words project to ms chunks with punctuation dropped',
);
assert.equal(whisperWordsToChunks(undefined).length, 0, 'missing words yield no chunks');

// The server reports BPE pieces as "words" too; they merge the same way.
assert.deepEqual(
  whisperWordsToChunks([
    { word: ' ve', start: 0, end: 0.1 },
    { word: 'lo', start: 0.1, end: 0.2 },
    { word: 'ci', start: 0.2, end: 0.4 },
    { word: ' rag', start: 0.5, end: 0.6 },
    { word: 'azzi', start: 0.6, end: 0.9 },
  ] as never),
  [
    { text: 'veloci', start: 0, end: 400 },
    { text: 'ragazzi', start: 500, end: 900 },
  ],
  'server BPE pieces merge into words',
);

// Segments can break mid-word, and decimals keep their separator.
assert.deepEqual(
  whisperTokensToChunks([
    { text: 'andiamo a v', tokens: [
      { text: ' a', offsets: { from: 0, to: 100 } },
      { text: ' v', offsets: { from: 100, to: 200 } },
    ] },
    { text: 'ederlo opus 4.8.', tokens: [
      { text: 'ederlo', offsets: { from: 200, to: 500 } },
      { text: ' opus', offsets: { from: 500, to: 700 } },
      { text: ' 4', offsets: { from: 700, to: 750 } },
      { text: '.', offsets: { from: 750, to: 760 } },
      { text: '8', offsets: { from: 760, to: 800 } },
      { text: '.', offsets: { from: 800, to: 820 } },
      { text: ' ok', offsets: { from: 900, to: 1000 } },
    ] },
  ] as never).chunks.map((chunk) => chunk.text),
  ['a', 'vederlo', 'opus', '4.8', 'ok'],
  'words merge across segments; a separator is kept only between digits',
);

console.log('native-asr-worker.verify: whisper server words projection OK');
