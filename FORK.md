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
- Transcription defaults (`src/transcript/types.ts` `DEFAULT_TRANSCRIPTION_*`): local provider, Italian, no diarization; desktop default tier large-v3-turbo (`src/transcript/deviceProfile.ts`).
- Italian hesitations in the mechanical filler set (`src/transcript/edit.ts` `FILLER`).
- Silence defaults 500ms min / 120ms pad (`src/audio/silence.ts`, `src/agent/tools/schemas/silence-tools.ts`).
- DaVinci edit-page parity: linked-selection + position-lock timeline flags (`setTimelineLocks`), track solo, clip count, clip colour flags (`setItemColor`), Home/End, stop, loop (`Mod + Slash`), HH:MM:SS:FF ruler timecode, playhead-anchored zoom. Regression: `src/editor/davinciParity.verify.ts`.
- Shortcut matcher: `Slash` token binds the `/` key (upstream `zone-clip` "/" never parsed).
- Claude Code wiring: `.mcp.json` authenticates through `scripts/mcp-auth-headers.mjs` (`headersHelper`; resolves the dev-profile or default-library MCP token per connection); `.claude/skills/openchatcut` links the upstream skill.
