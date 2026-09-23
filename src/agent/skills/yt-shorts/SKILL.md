---
name: yt-shorts
description: Turn one long Italian YouTube video (talking head / screen recording) into vertical YouTube Shorts or Instagram Reels in this editor — take a brief (format, count, length, tone, subtitles, effects), read the transcript, sample frames for visual context, pick self-contained clips, build one 9:16 timeline per clip with reframe, captions and effects, then hand the draft over for approval. Use when the user asks to "crea short", "fai dei reel", "clip verticali", "tagliami degli short da questo video", or for Shorts/Reels/TikToks from an existing video in the project.
---

# YouTube Shorts / Reels from one long video

One long source carries every short. Each short becomes its **own 9:16 timeline in the
same project**; the source timeline is never edited. Everything goes into one draft the
user approves in the editor. Works both inside the app chat and from Claude Code over
MCP (see the `openchatcut` skill for connection and session rules there).

## 1. Brief

Resolve the brief once, before touching the project:

1. The message contains `<shorts_brief>{…}</shorts_brief>` (sent by the in-app
   "Crea short/reel" dialog) → parse the JSON and ask nothing. Only ask if the source it
   names no longer exists.
2. Otherwise, when the `AskUserQuestion` tool is available (Claude Code), ask the
   questions from [references/brief.md](references/brief.md) in two calls of at most 4
   questions each. The optional topic goes through the free-text "Other" answer.
3. Otherwise ask them in one form with `ask_followup_questions` (load the
   `widget-forms` skill first).

Use the defaults in `references/brief.md` for anything the user skipped. Restate the
brief in one line before editing.

## 2. Source

- `manage_timelines {action:"list"}`. A brief with `source.kind:"timeline"` names the
  timeline id. Without a brief, prefer a rough-cut timeline (several pieces of the same
  source on V1, or chapter cards) over the raw clip: fillers and silences are already gone.
- `source.kind:"asset"` (raw clip): make a working 16:9 timeline
  `manage_timelines {action:"create", name:"<asset> · sorgente", ratio:"16:9", activate:true}`,
  place the clip `edit_item {adds:[{type:"video", assetId, track:"V1", fromFrame:0}]}`,
  apply that placement (a clip in a draft is invisible to transcription), then
  `transcribe_track {track:"V1", provider:"local", language:"it"}`.
  Transcription commits immediately: re-target the project before the next session.
- Never edit the source timeline itself.

## 3. Session

`begin_edit_session {approvalMode:"manual"}` unless the user asked for unattended
apply. Pass `editSessionId` on every call when the tool asks for it.

## 4. Understand the video

- **Transcript** — it reads the active timeline, so `manage_timelines {action:"switch",
  timelineId:<source>}` first, then `read_transcript {track:"V1"}` page by page (`offset`/`limit`) until
  the end. Phrases carry absolute timeline frames; keep a list of
  `{startSeconds, endSeconds, text}`. `find_transcript` jumps to a phrase you remember.
- **Frames, spread and random** — split the source duration into 8 equal bins and pick
  one random second inside each bin (never the exact bin edge), then
  `view_timeline_frames {timelineId:<source>, seconds:[…8 values]}`. For a raw asset
  without a timeline yet, `view_asset_frames {assetId, seconds:[…]}`. Note what the
  picture shows: face vs screen recording, slides, demos, B-roll, text on screen,
  whether the speaker is centered. This decides reframe and whether a moment reads
  without its screen content.
- For long sources (> 20 min) do a second random pass of 8 on the half you know least.

## 5. Pick the clips

Load the selection rubric: `load_skill {name:"long-video-to-shorts", file:"references/short-form-selection.md"}`.
Then, for the requested count and length:

- The first 2 seconds are the hook: a claim, a question, a number, a surprise. If the
  best line sits later, start there, or hook it with the title card (see effects).
- Each clip stands alone: no "come dicevo prima", no pronoun without its subject.
- Payoff inside the clip. End on a complete sentence, never mid-word.
- Match the tone (`references/brief.md`): it steers *which* moments win, not only the
  packaging.
- Honour `topic` when set. Do not pad to hit the count: fewer strong clips beat filler.
- Do not cross a chapter card; do not pick a moment whose meaning lives on a screen
  recording you cannot keep readable in 9:16 (check the frames).
- Show the plan before building: per clip title (Italian, ≤ 6 words), range
  `mm:ss–mm:ss`, hook line, why it stands alone, risks. In chat, go on unless the user
  asked to review first.

Hook + payoff that are far apart: take the covering range, then in the new timeline
`split_item` twice and `remove_item {ripple:true}` the middle.

## 6. Build

One call creates every timeline, on word boundaries, without an LLM:

```
find_highlights {timelineId:<source>, ratio:"9:16", ranges:[
  {startSeconds:83.2, endSeconds:121.9, title:"Il costo vero dei token", reason:"hook numerico"},
  …
]}
```

Ranges are absolute seconds of the source timeline (what `read_transcript` reports).
Read `warnings` (a chapter card cut in half → move the edge or delete the card in the
short). Then for **each** returned `timelineId`:

1. `manage_timelines {action:"switch", timelineId}` — edits act on the active timeline.
2. Apply the effects the brief asked for, in the order of
   [references/effects.md](references/effects.md) (reframe → zoom → captions → hook
   title → CTA → SFX / transitions → music).
3. `view_timeline_frames {timelineId, count:8}` and check: face in frame, captions not
   over the face or the platform UI, hook readable in the first 2 s, no black frames,
   no cut mid-word.

Switch back to the source timeline at the end.

## 7. Hand off

`review_edit_session`. Report per short: timeline name, duration, source range, why it
was picked, effects applied, anything to check first. Say that the draft waits for
approval in the editor. Offer export with `submit_render_job {format:"mp4", resolution:"1080p"}`
per timeline only after approval.

## Rules

- Never make the speaker say what they did not mean: no reordering sentences across
  the clip, no cutting a "non" or a condition.
- Italian on-screen text, sentence case, no clickbait the clip does not deliver.
- Fixed ASR errors ("cloud" → Claude, "antropi" → Anthropic): fix in each short with
  `manage_transcript {action:"fix", track:"V1", find, text}` so captions are right.
- If `auto_reframe` is not available (no browser renderer), say so and keep `fit:"cover"`.
