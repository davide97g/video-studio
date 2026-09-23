---
name: yt-rough-cut
description: Rough-cut an Italian talking-head / screen-recording YouTube video in the local OpenChatCut editor over MCP — transcribe locally, cut silences, strike fillers and bad takes, add hand-written chapter cards and YouTube chapters, then hand the draft to the user for approval. Use when the user asks for a rough cut, "sgrossatura", "taglia silenzi e intercalari", "prepara il montaggio", chapters/capitoli, or to "clean up" a new recording in this repo.
---

# YouTube rough cut (Italian, local)

The user edits in the OpenChatCut desktop app (this repo). You do the rough cut; they
polish in the UI. Connection basics, session rules and error recovery are in the
`openchatcut` skill — read it first if the MCP server is not connected.

## Preconditions

- Desktop app running: `npm run desktop:dev` (native whisper.cpp; the browser build
  only has slow wasm ASR and cannot import local files).
- `openchatcut_status` → `list_projects` → `target_project` on the project the user
  named and open in the app (the editor must be open on it for the full tool set).
  If they only gave a file path, ask them to create the project in the app (**New
  Project**) — projects made with MCP `create_project` do not show up in the desktop
  list yet — then in an edit session `import_asset {path}` and
  `edit_item {adds:[{type:"video", assetId, track:"V1", fromFrame:0}]}`.
- `begin_edit_session {approvalMode:"manual"}` unless the user explicitly asked to
  apply unattended. Pass `editSessionId` on every call. Finish with
  `review_edit_session`; the user approves the whole draft in the editor.

## Order matters

- A clip placed in a draft is invisible to `transcribe_track`: after
  `import_asset` + `edit_item`, `review_edit_session` first (placement is harmless).
- `transcribe_track` / `retry_transcription` commit immediately, which makes the
  session stale → `target_project` again and begin a new session afterwards.
- Striking words on a video clip cuts it into pieces (real cuts, ripple). Script v1
  models only ONE transcribed clip per source per track, so do **all** Script edits
  in a single `apply_script` on the uncut clip, and only then cut silences.

1. **Transcribe** — `transcribe_track {track:"V1", provider:"local", language:"it"}`.
   Always pass `language`; Settings can hold a stale value.
2. **Fillers, false starts, bad takes, long pauses — one pass** — `read_script {track:"V1"}`
   (add `showSilence:true` to see `[silence=Ns]` markers), edit the text,
   `apply_script {timelineMd, preview:true}`, check the diff, then apply for real ONCE.
   - Strike with `~~word~~` (one word per pair); striking cuts that stretch of video.
     Never rewrite words, never write frame numbers, keep the `<!-- script-stamp -->` comment.
   - Always strike pure hesitations: `ehm`, `eh`, `ehh`, `mh`, `mmh`, `uhm`, `ah` used as a pause.
   - Strike only when they are padding, keep them when they carry meaning:
     `cioè`, `tipo`, `allora`, `praticamente`, `diciamo`, `niente`, `insomma`, `ecco`,
     `vabbè`, `ok quindi`, `boh`. ("Allora, vediamo" at a section start is padding;
     "allora il costo scende" is logic — keep.)
   - Repeated sentence / retake: keep the last complete, fluent take; strike the earlier ones.
     Keep deliberate repetition used for emphasis or as the intro hook.
   - Long pauses: `[silence=1.4s→0.4s]`.
   - `clean_script` on a video track only strikes the fixed hesitations; prefer Script.
3. **Silences** — `remove_silence {minSilenceMs:500, padMs:120}` (fork defaults). Run
   `dryRun:true` first on long videos. Tight recordings with background sound may
   show few or no cuts at the default −26 dB gate — report that, don't push the gate
   past −18 without asking.
4. **Obvious ASR mistakes** — `manage_transcript {action:"fix", track:"V1", find, text}` for
   misheard names only (Whisper writes "cloud" for Claude, "anthropi" for Anthropic).
   This fixes captions; it never changes audio.
5. **Chapters** — from the final script pick 3–7 chapters that follow the topic changes.
   YouTube rules: the first chapter starts at 0:00, at least 3 chapters, each ≥ 10 s.
   For each chapter, **from the last one to the first** (a ripple insert shifts everything
   after it, so later frames must be placed first):
   - Put the chapter start on a sentence boundary. If that frame falls inside a clip,
     `split_item {itemId, atFrame}` there first — a ripple insert does not split the clip
     under it.
   - `add_motion_graphic {templateName:"Hand-written Chapter Card", track:"V1",
     startFrame:<chapter start>, ripple:true, props:{…}}`
   - props: `chapter:"capitolo 0N"`, `title` (short Italian, ≤ 6 words), `variant`
     (`dark` for talking head / evening light, `paper` for desk / tutorial energy — pick
     one per video and keep it), `layout` rotating `left` / `bottom` / `right`,
     `seed: N`, `accent:"#e8892c"`. For dark cards with a `"lead: rest"` title you may
     underline the key word with `mark:<word index>`; use `mark:-1` otherwise.
   - Card length follows the title automatically; do not pass a duration.
   Then add one marker per chapter at the card's final start frame:
   `manage_markers {action:"create", markers:[{fromFrame, note:"<chapter title>", color:"yellow"}]}`.
6. **Check your work** — `view_timeline_frames` on each card (start + ~60 frames) and a
   `count:8` contact sheet of the whole cut. Look for black frames, cut mid-word, cards
   over the wrong section.
7. **Hand off** — `review_edit_session`. Tell the user what changed (minutes removed,
   fillers/takes struck, chapters) and that the draft waits for approval in the editor.
   Paste the YouTube chapter list, computed from the marker frames (fps from
   `read_timeline`), ready for the description:
   ```
   00:00 Intro
   01:42 La notizia
   ```

## Optional polish (ask first)

- Loudness: `normalize_loudness {target:-14}` once, no itemId.
- Noisy room: `isolate_voice {itemId, strength:50}`.
- Shorts: duplicate the timeline with `manage_timelines`, then `set_aspect_ratio {ratio:"9:16", fit:"cover"}`.

## Recovery

- `begin_edit_session` says a session is active → `list_edit_sessions`, then
  `recover_edit_session {editSessionId, action:"resume"|"discard"}` from `recoveryActions`.
- "binding is stale" / "project changed" after an apply → `target_project` again and
  begin a new session.
