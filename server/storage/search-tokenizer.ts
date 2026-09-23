// Text segmentation for the FTS5 search index (phase C-2).
//
// Intl.Segmenter (ICU, built into Node) splits indexed/query text into
// space-separated word tokens, so the plain unicode61 FTS5 tokenizer matches
// whole words in Italian and English, and ICU's dictionary still segments CJK
// runs. Tokens keep letters and digits only, which keeps them valid FTS5
// barewords in MATCH queries.
const segmenter = new Intl.Segmenter('it', { granularity: 'word' });

/**
 * Segment a text into index tokens. Returns word tokens joined with spaces,
 * ready for FTS5 unicode61 indexing or MATCH queries.
 */
export function segmentForIndex(text: string): string {
  if (!text) return '';
  const tokens: string[] = [];
  for (const { segment, isWordLike } of segmenter.segment(text)) {
    if (!isWordLike) continue;
    for (const part of segment.split(/[^\p{L}\p{N}]+/u)) {
      if (part) tokens.push(part);
    }
  }
  return tokens.join(' ');
}
