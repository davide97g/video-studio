#!/usr/bin/env node
// Claude Code `headersHelper` for the OpenChatCut MCP server (.mcp.json).
// Prints the request headers as JSON. The bearer token is resolved per run, so
// it follows whichever profile the running editor uses:
//   1. OPENCHATCUT_MCP_TOKEN (pinned token, shared with the server)
//   2. this checkout's dev profile (npm run dev / desktop:dev)
//   3. the default library (~/.openchatcut, packaged desktop app)
// The server creates the token file lazily; if none exists yet the header is
// omitted, the first call gets 401, and Claude Code re-runs this helper.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const library = join(homedir(), '.openchatcut');

function readTrimmed(path) {
  try {
    return readFileSync(path, 'utf8').trim() || null;
  } catch {
    return null;
  }
}

function devProfileToken() {
  try {
    const gitDir = execFileSync('git', ['rev-parse', '--git-dir'], { cwd: repoRoot, encoding: 'utf8' }).trim();
    const metadata = JSON.parse(readFileSync(join(isAbsolute(gitDir) ? gitDir : join(repoRoot, gitDir), 'openchatcut-dev-profile.json'), 'utf8'));
    return typeof metadata.profileId === 'string'
      ? readTrimmed(join(library, 'dev-profiles', metadata.profileId, 'mcp-token'))
      : null;
  } catch {
    return null;
  }
}

const token = process.env.OPENCHATCUT_MCP_TOKEN?.trim()
  || devProfileToken()
  || readTrimmed(join(library, 'mcp-token'));

process.stdout.write(JSON.stringify({
  'x-openchatcut-mcp-client': 'claude-code',
  'x-openchatcut-mcp-surface': 'external',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
}));
