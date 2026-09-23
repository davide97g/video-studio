# video-studio fork

Hard fork of [OpenChatCut](https://github.com/0xsline/OpenChatCut), tuned for local YouTube editing
(talking head + screen recording, Italian, 16:9 + Shorts) driven from Claude Code over MCP.

- Upstream: `0xsline/OpenChatCut`
- Imported at: `b49d5cff773570b732fe745e69ca0a0763974a87` (2026-09-21, v0.2.14), squash import, no upstream history
- License: AGPL-3.0, inherited (see `LICENSE`). Modifications in this repo stay under AGPL-3.0.
- Pre-fork state of this repo: git tag `pre-fork`
- Legacy Remotion comps waiting to be ported as native templates: `legacy/short/`

## Local changes vs upstream

Keep this list current so upstream fixes can be cherry-picked by hand.

- `.gitignore`: dropped upstream's private-workspace block (`.claude/`, `CLAUDE.md`, `docs/`) and the `/scripts/*` rule; ignore root-level raw footage.
