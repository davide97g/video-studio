# Shorts brief

The in-app dialog sends these ids inside `<shorts_brief>`; Claude Code asks the same
questions with `AskUserQuestion`. Ids are stable — `src/shorts/brief.ts` is the source of
truth and `src/shorts/brief.verify.ts` fails when this file drifts from it.

```json
{"version":1,"format":"youtube-short","count":3,"duration":"30-45","tone":"informativo",
 "subtitles":"bold-outline","wordHighlight":true,
 "effects":["auto-reframe","punch-in-zoom","hook-title"],
 "source":{"kind":"timeline","id":"tl_…","name":"Montaggio"},"topic":"","cta":"none"}
```

## Questions (defaults marked *)

Call 1 — shape:

1. **format** — Formato
   - `youtube-short`* — YouTube Short, 9:16, keep under 60 s unless asked otherwise.
   - `instagram-reel` — Instagram Reel, 9:16, keep the bottom 20% free of text (caption bar, buttons).
   - `both` — one 9:16 timeline per clip, text kept inside the safe zone both share.
2. **count** — Quanti short: 1–5, default `3`.
3. **duration** — Durata per clip: `15-30`, `30-45`*, `45-60`, `60-90` (seconds).
4. **source** — Da dove tagliare: a timeline (`{kind:"timeline", id}`) or a pool video
   (`{kind:"asset", id}`). Default: the rough-cut timeline if there is one, else the raw clip.

Call 2 — look:

5. **tone** — Tono (steers which moments win, then the packaging):
   - `informativo`* — clear claims, numbers, how-tos; calm zooms, clean captions.
   - `energico` — fast lines, strong opinions; more punch-ins, SFX welcome.
   - `ironico` — jokes, contrasts, self-irony; timing on the punchline, light SFX.
   - `emozionale` — personal stories, turns; few effects, slow zoom, no SFX.
   - `hook-forte` — the most provocative / contrarian claim first; bold hook title.
6. **subtitles** — Sottotitoli (caption preset id):
   `bold-outline`*, `tiktok`, `submagic`, `story`, `off`.
   **wordHighlight** (true* / false) — highlight the spoken word.
7. **effects** — Effetti (multi-select): `auto-reframe`*, `punch-in-zoom`*,
   `hook-title`*, `sfx`, `transitions`, `music`.
8. **cta** — Chiusura: `none`*, `iscriviti` ("Iscriviti per altri video"),
   `video-completo` ("Video completo sul canale"), `commenta` ("Dimmi la tua nei commenti").

Free text: **topic** — Argomento o focus (optional; empty = best moments overall).

With `AskUserQuestion` the count and duration questions take their options as labels
(`1`, `2`, `3`, `5`; the four ranges) and the topic goes through "Other".
