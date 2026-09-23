// Parallel test runner: `npm test` executes every leaf command of the
// `test:pre`, `test:serial` and `test:post` scripts in one bounded pool (one
// child process per leaf — verifies are isolated by their own HOME/temp dirs,
// so processes never share state).
//
// `npm run <group>` segments are expanded recursively into their leaves, and a
// leaf named by two groups runs once. `tsx <file>` leaves run as
// `node --import tsx <file>`: the tsx CLI boots a second Node process per file,
// the loader does not. Usage: npm test.
import { exec } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Concurrency budget: many verifies are heavyweight (model loads, vite
// builds, ffmpeg, rendering) and a full parallel suite can exhaust RAM on
// smaller machines (measured: 8 workers × heavy suites filled swap on a
// 32 GB Mac and froze the system). Default 4 is safe; raise explicitly with
// TEST_CONCURRENCY=8 on machines with headroom (and a page file).

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
export const TEST_GROUPS = ['test:pre', 'test:serial', 'test:post'];
const CONCURRENCY = Math.max(1, Math.min(8, Math.floor(Number(process.env.TEST_CONCURRENCY)) || 4));

/** Leaf commands of `script`, with `npm run <name>` segments expanded. */
export function expandLeaves(scripts, script, seen = new Set()) {
  return script.split('&&').map((s) => s.trim()).filter(Boolean).flatMap((segment) => {
    const group = /^npm run(?: -s)? ([\w:.-]+)$/.exec(segment)?.[1];
    if (!group) return [segment];
    if (seen.has(group)) throw new Error(`npm script cycle through "${group}"`);
    if (typeof scripts[group] !== 'string') throw new Error(`package.json is missing the ${group} script`);
    return expandLeaves(scripts, scripts[group], new Set([...seen, group]));
  });
}

/** `[npx] tsx [--tsconfig <file>] <rest>` → `node --import tsx <rest>`; anything else unchanged. */
export function loaderCommand(command) {
  const match = /^(?:npx )?tsx(?: --tsconfig(?:=| )(\S+))? (.+)$/.exec(command);
  if (!match) return { command, env: {} };
  const [, tsconfig, rest] = match;
  return { command: `node --import tsx ${rest}`, env: tsconfig ? { TSX_TSCONFIG_PATH: tsconfig } : {} };
}

const run = ({ command, env }) => new Promise((resolve) => {
  exec(command, { maxBuffer: 8 * 1024 * 1024, env: { ...process.env, ...env } }, (error, stdout, stderr) => {
    resolve({ command, error, output: [stdout.slice(-1200), stderr.slice(-1200)].filter(Boolean).join('\n') });
  });
});

async function main() {
  const started = Date.now();
  if (typeof pkg.scripts['test:serial'] !== 'string' || !pkg.scripts['test:serial'].trim()) {
    throw new Error('package.json is missing a test:serial script');
  }
  // test:pre / test:post are optional (fixture packages only define test:serial).
  const leaves = [...new Set(TEST_GROUPS.flatMap((group) => (
    pkg.scripts[group] ? expandLeaves(pkg.scripts, pkg.scripts[group]) : []
  )))].map(loaderCommand);
  const results = [];
  let cursor = 0;
  const workers = Array.from({ length: CONCURRENCY }, async () => {
    while (cursor < leaves.length) {
      const leaf = leaves[cursor];
      cursor += 1;
      const result = await run(leaf);
      process.stdout.write(`${result.error ? '❌' : '✅'} ${result.command.slice(0, 90)}\n`);
      results.push(result);
    }
  });
  await Promise.all(workers);
  const failed = results.filter((r) => r.error);
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  if (failed.length === 0) {
    console.log(`\n✓ ${results.length} test segments passed in ${elapsed}s (${CONCURRENCY} parallel)`);
    process.exit(0);
  }
  console.log(`\n✗ ${failed.length}/${results.length} segments FAILED in ${elapsed}s:`);
  for (const f of failed) {
    console.log(`\n--- ${f.command} ---`);
    console.log(f.output);
  }
  process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await main();
