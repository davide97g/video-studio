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
- Native templates (`src/templates/native/`): bundled React/Remotion components rendered as motion-graphic clips via `native:<id>` code, zod schema → inspector `PropSpec`, prop-sized duration (`durationFor`, re-timed on prop edits). First one: Hand-written Chapter Card (ported from `legacy/short`), pen SFX in `assets/sfx/chapter-card/` (`npm run sfx:chapter-card` re-cuts them from `scripts/chapter-card-sfx/real/`).
- `add_motion_graphic`: optional initial `props`; template names resolve exact → prefix → substring.
- Transcription defaults shared by editor and server (`shared/transcription-defaults.ts`); settings sync no longer rewrites zh/AssemblyAI. `transcribe_track`/`retry_transcription` accept `language`. Local transcription counts as configured; local-VAD silence removal on by default (`config/vite.config.ts`).
- Upstream bug fixes: GGML model download path (`server/plugins/asr-models.ts`), whisper.cpp BPE pieces merged into words (`desktop/native-asr-utils.ts`), transcribing split video clips attaches only their window's words (`src/editor/reducerTranscriptActions.ts`).
- whisper.cpp BPE pieces merge into words across segments and keep decimals (`4.8`) on both the CLI and server paths (`desktop/native-asr-utils.ts`).
- Real cuts for word edits on video (`src/editor/videoWordCuts.ts`): striking words / capping pauses on a video clip splits it and ripples (one undo step) instead of marking words while the picture kept playing. Splits give each video piece the words inside its own media window (`src/editor/clipTranscriptWindow.ts`). The highlight tool trims video by media window.
- Claude Code skill `.claude/skills/yt-rough-cut` (Italian rough cut workflow).
- Shorts / Reels workflow: skill `src/agent/skills/yt-shorts` (in-app creative workflow, linked as `.claude/skills/yt-shorts` for Claude Code); "Crea short/reel" dialog (`src/shorts/`, brief ids in `brief.ts` ↔ `references/brief.md`) opened by the `open-shorts-wizard` action (TopBar scissors button, timeline "More" menu, the long-video chat starter). The dialog selects the skill and auto-sends a `<shorts_brief>` message through the chat seed (`autoSend`, `src/components/chat/chatSeed.ts`).
- `find_highlights`: optional `ranges` (caller-picked, absolute timeline seconds/frames, snapped to word boundaries) skip LLM selection and frame-trim every clip, so rough-cut timelines work (`src/agent/tools/highlight-ranges.ts`, assembly in `highlight-assemble.ts`); copies shift or drop project markers and warn about cut motion graphics. Exposed to external agents as a draft tool (`src/agent/external-tool-policy.ts`).
- Removed upstream features not used here: phone-to-desktop QR upload (`qrcode`, `heic-to`), Chinese and Russian UI locales (Chinese strings stay as dictionary keys and last-resort fallback; server messages default to English), nine Chinese display fonts (Noto Sans SC stays as the offline caption default), the `deyi-card` caption style, the koubo-scenes and social-shorts template packs (Chinese placeholder copy), JianYing/CapCut draft export (`export_jianying_draft`, `occ export`), README_ZH, the upstream CHANGELOG, issue templates and Windows-only CI.
- Search tokenizer: `Intl.Segmenter` replaces `jieba-wasm` (`server/storage/search-tokenizer.ts`).
- App icon: `assets/branding/video-studio-icon.svg` (play button split by the playhead) replaces the OpenChatCut logo; `npm run icon:build` regenerates the macOS `.icns`, the dev Dock PNG and `public/video-studio-icon.png` (Windows/Linux, favicon, in-app `BrandMark`). Dev launches set the Dock icon (`desktop/main.ts`). Product name, app id and the OpenChatCut wordmark are unchanged.
- Dev tooling: `npm test` runs the leaves of `test:pre` / `test:serial` / `test:post` (upstream's `pretest` / `posttest`) in one parallel pool and starts `tsx` leaves as `node --import tsx` (`scripts/run-tests.mjs`). `npm run typecheck` uses native TypeScript 7 (`typescript7` alias); `typescript@6` stays for the compiler API (`scripts/check-i18n.mjs`, coverage verifies), so the bare `tsc` bin may resolve to either. `.npmrc` sets `engine-strict`.
- App footprint (packaged .app 1.7 GB → 1.0 GB): UI-only and build-only packages moved to `devDependencies` so electron-builder stops shipping them (`@remotion/bundler` + rspack/webpack, `@remotion/player`/`media`/`web-renderer`/`google-fonts`, `pdfjs-dist`, `mammoth`, `react-markdown`, `remark-gfm`, `onnxruntime-web`); `remotion/serve-bundle.mjs` imports the bundler lazily and prebuilds without source maps; `config/electron-builder.config.mjs` excludes the bundled Copilot CLI (~260 MB, PATH install still detected) and the transitive `onnxruntime-web`; `scripts/sync-mediapipe.mjs` drops the nosimd wasm.
- `whisper-server` (warm ASR, ~700 MB resident) stops after 5 min without a transcription (`desktop/native-asr-worker.ts` `SERVER_IDLE_STOP_MS`). Editor-open RAM 1.17 GB → 0.48 GB once idle.

## Leftovers (as of 2026-09-23)

Rough cut / editing
- Script v1 (`src/script/apply.ts`) supports one transcribed clip per source per track. After cuts, `apply_script` refuses ("同轨有两个同名口播素材"). Teach serializer/apply about several windowed pieces of one source so Script edits keep working after cuts.
- Restoring a word that was cut on video is not possible (only undo). The UI transcript panel shows cut words as gone.
- `clean_script` pause rules are ignored on video (fillers only); pauses are handled by Script `[silence=…]` or `remove_silence`.
- End-to-end rough cut on real footage: verified import → transcribe (it) → Script strikes (apply) → frames; NOT yet re-verified after the real-cut change (needs rebuild + one full run: strikes, `remove_silence`, chapter cards, export, listen for sync).
- Italian ASR: "Claude" → "cloud", "Anthropic" → "antropi". Consider a whisper initial prompt / vocabulary.

Templates (Phase 3)
- Port `legacy/short` EndCard, Overlays (HookTitle, ProphetBadge, PlotTwist) as native templates with props; captions look as a caption preset. Then delete `legacy/`.
- Drop-in guide for new native templates (meta.ts + component + one line in `registry.ts` and `components.tsx`).

Export (Phase 4)
- Presets: YouTube 1080p30 (−14 LUFS pre-pass) and Shorts 1080×1920 in `src/export/`.
- `export_youtube_chapters` MCP tool (markers → `00:00 Title`, YouTube rules). The skill computes the list by hand for now.
- Loudness is a simplified BS.1770 (off by a few LUFS); consider ffmpeg loudnorm 2-pass at export.

App / infra
- Footprint follow-ups: silero VAD ships its own ORT wasm (`public/models/silero-vad/`, 11 MB) while Vite also emits an unused 14 MB copy; two onnxruntime-node versions (1.22 top-level, 1.24.3 under transformers, ~35 MB each); a second Chromium (`chrome-headless-shell`, 192 MB) for Remotion export.
- Projects created with MCP `create_project` don't appear in the desktop project list (renderer index); the editor can't open them by URL.
- Data storage: migrate the project store from JSON to SQLite (Settings → Data storage) — later.
- `npm run desktop:dev` serves the built `dist/`: run `npm run build` after UI changes.
- DaVinci parity v2: roll / dynamic trim, source viewer F9/F10 edits, audio meters.
- Hide or strip unused cloud-generation UI.

