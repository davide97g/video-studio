// run-tests.mjs expands npm script groups into leaves and runs tsx leaves
// through the loader. node scripts/run-tests.verify.mjs
import assert from 'node:assert/strict';
import { expandLeaves, loaderCommand, TEST_GROUPS } from './run-tests.mjs';

const scripts = {
  'test:pre': 'npm run group:a && tsx a.verify.ts',
  'group:a': 'npm run -s group:b && node b.verify.mjs',
  'group:b': 'tsx --tsconfig tsconfig.app.json c.verify.tsx',
  loop: 'npm run loop',
};
assert.deepEqual(expandLeaves(scripts, scripts['test:pre']), [
  'tsx --tsconfig tsconfig.app.json c.verify.tsx',
  'node b.verify.mjs',
  'tsx a.verify.ts',
]);
assert.throws(() => expandLeaves(scripts, 'npm run missing'), /missing the missing script/);
assert.throws(() => expandLeaves(scripts, scripts.loop), /cycle/);

assert.deepEqual(loaderCommand('tsx a.verify.ts'), { command: 'node --import tsx a.verify.ts', env: {} });
assert.deepEqual(loaderCommand('npx tsx a.verify.ts --flag'), { command: 'node --import tsx a.verify.ts --flag', env: {} });
assert.deepEqual(loaderCommand('tsx --tsconfig tsconfig.app.json c.verify.tsx'), {
  command: 'node --import tsx c.verify.tsx', env: { TSX_TSCONFIG_PATH: 'tsconfig.app.json' },
});
assert.deepEqual(loaderCommand('node b.verify.mjs'), { command: 'node b.verify.mjs', env: {} });
assert.deepEqual(TEST_GROUPS, ['test:pre', 'test:serial', 'test:post']);

console.log('run-tests.verify: group expansion and loader rewrite OK');
