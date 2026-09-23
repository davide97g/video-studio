// Phase C-2 verify: FTS5 full-text search with Intl.Segmenter word tokens.
// Real SQLite + FTS5: chat/caption/transcript indexing, Italian words,
// deletion sync, post-migration rebuild, bm25 ranking.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function main(): Promise<void> {
  const root = mkdtempSync(join(tmpdir(), 'occ-fts-verify-'));
  const previousHome = process.env.HOME;
  process.env.HOME = root;
  process.env.OPENCHATCUT_SQLITE_STORE = '1';

  try {
    const { initializeSqliteProjectStore, SQLITE_STORE_ENV } = await import('./sqlite-store.ts');
    process.env[SQLITE_STORE_ENV] = '1';
    await initializeSqliteProjectStore();
    const {
      indexStoreKey,
      removeStoreKey,
      rebuildSearchIndex,
      resetSearchForTests,
      searchContent,
    } = await import('./fulltext-search.ts');
    const { segmentForIndex } = await import('./search-tokenizer.ts');

    // ── tokenizer: Italian words, elisions, mixed text ──
    assert.equal(segmentForIndex('sottotitoli'), 'sottotitoli', 'a word must stay whole');
    assert.equal(segmentForIndex("abbassa l'audio, perché?"), 'abbassa l audio perché', 'elisions split, punctuation drops, accents stay');
    assert.ok(segmentForIndex('esporta video 4K').split(' ').includes('4K'), 'alphanumeric runs must stay intact');

    // ── chat indexing: per-message rows ──
    indexStoreKey('chat:project-a', {
      messages: [
        { role: 'user', text: 'abbassa un po il volume della musica di sottofondo' },
        { role: 'assistant', text: 'ok, cambio anche lo stile dei sottotitoli in oro', thinking: 'regolo lo stile' },
        { role: 'tool', text: '', tool: { name: 'set_item_volume' } },
      ],
    });
    const chatHits = searchContent('musica volume');
    assert.ok(chatHits.some((hit) => hit.kind === 'chat' && hit.ref.startsWith('chat:project-a:')),
      'chat text must be searchable by segmented words');
    const assistantHits = searchContent('stile sottotitoli');
    assert.ok(assistantHits.some((hit) => hit.ref.endsWith(':1')), 'assistant message must match');

    // ── project indexing: captions (cue text) + transcript words ──
    indexStoreKey('project:project-a', {
      timelines: [{
        tracks: {
          C1: {
            captions: {
              enabled: true,
              cues: [{ startFrame: 0, text: 'tramonto sul mare' }],
            },
          },
        },
      }],
      assets: [{
        id: 'asset-1',
        transcript: { words: [{ text: 'transizione' }, { text: 'sottotitoli' }] },
      }],
    });
    const captionHits = searchContent('tramonto');
    assert.ok(captionHits.some((hit) => hit.kind === 'caption' && hit.projectId === 'project-a'),
      'caption cue text must be searchable');
    const transcriptHits = searchContent('transizione');
    assert.ok(transcriptHits.some((hit) => hit.kind === 'transcript'),
      'transcript words must be searchable');

    // ── project scoping ──
    const scoped = searchContent('sottotitoli', { projectId: 'project-b' });
    assert.equal(scoped.length, 0, 'another project must not see the hits');

    // ── bm25 ranking: exact multi-token match ranks above partial ──
    indexStoreKey('chat:project-b', {
      messages: [
        { role: 'user', text: 'musica di sottofondo volume ancora più basso' },
        { role: 'user', text: 'discussione su un argomento del tutto diverso' },
      ],
    });
    const ranked = searchContent('musica volume');
    assert.ok(ranked.length > 0);
    assert.ok(ranked[0]!.score >= ranked[ranked.length - 1]!.score, 'scores must descend');

    // ── hash-gated refresh: same content does not duplicate rows ──
    indexStoreKey('chat:project-b', {
      messages: [{ role: 'user', text: 'musica di sottofondo volume ancora più basso' }],
    });
    const afterRefresh = searchContent('musica volume', { projectId: 'project-b' });
    assert.equal(afterRefresh.length, 1, 'unchanged content must not re-index');

    // ── deletion sync ──
    removeStoreKey('chat:project-b');
    assert.equal(searchContent('musica volume', { projectId: 'project-b' }).length, 0,
      'deleted key must drop its rows');

    // ── rebuild (post-migration backfill) ──
    // Seed a kv row first: rebuild scans the kv table (created by store writes).
    const { sqliteWriteEntry } = await import('./sqlite-store.ts');
    await sqliteWriteEntry('chat:rebuild-src', {
      messages: [{ role: 'user', text: 'testo di prova per ricostruire l indice' }],
    });
    const rebuilt = rebuildSearchIndex();
    assert.ok(rebuilt.indexed >= 1, 'rebuild must scan chat/project keys');
    assert.ok(searchContent('ricostruire indice').some((hit) => hit.ref.startsWith('chat:rebuild-src:')),
      'rebuild must restore hits');

    // ── search unavailable without SQLite enabled ──
    process.env[SQLITE_STORE_ENV] = '0';
    resetSearchForTests();
    assert.equal(searchContent('sottotitoli').length, 0, 'search must be a no-op without the SQLite store');

    console.log('✓ fulltext-search verify: tokenizer/index/search/ranking/scoping/delete-sync/rebuild all passed');
  } finally {
    if (previousHome === undefined) delete process.env.HOME;
    else process.env.HOME = previousHome;
    rmSync(root, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
