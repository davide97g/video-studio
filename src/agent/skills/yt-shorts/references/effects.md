# Effects recipes (per short, on the active short timeline)

Apply only what the brief lists, in this order. Frame numbers below are frames of the
**short** timeline (it starts at 0). Tone tweaks are in `brief.md`.

## auto-reframe

The copy is already 9:16 `fit:"cover"` (centered crop). Keep the face in frame:

- `read_timeline` → every `video` item on V1 (a rough-cut short has several pieces).
- `auto_reframe {itemId, maxSamples:20}` per piece. Screen-recording pieces with no
  face: skip them and keep the centered crop, or pick the region that matters with
  `edit_item {updates:[{itemId, transform:{…}}]}`.
- Needs the browser renderer. If it errors with "需要浏览器环境", report it and move on.

## punch-in-zoom

2–4 zooms per 30 s on emphasis words (numbers, "attenzione", the punchline), never in
the first 10 frames or over a cut. Zoom is **track-bound only**:

```
edit_item {adds:[{type:"effect", assetId:"builtin:zoom", mode:"track-bound",
  trackId:"<V1 trackId>", trackBoundFrom:<frame>, trackBoundDurationInFrames:45,
  propertyOverrides:{magnification:1.25, shape:"punch"}}]}
```

- `informativo` / `emozionale`: `magnification:1.12–1.18`, `shape:"hold"`, 60–90 frames.
- `energico` / `hook-forte`: `1.25–1.35`, `shape:"punch"`, 30–45 frames.

## Subtitles

Skip when `subtitles:"off"`.

```
edit_captions {action:"enable", preset:"<subtitles id>"}
edit_captions {action:"source_set", json:{mode:"timeline"}}
edit_captions {action:"layout", json:{preset:"center", offsetYRatio:0.18}}
```

- Placement: lower third of the upper half keeps clear of the face and the platform UI. Reel / both: never in the bottom 20 %.
- `wordHighlight:true`: `bold-outline` has no highlight colour of its own →
  `edit_captions {action:"style", json:{highlightColor:"#FFD84A"}}`; `tiktok`,
  `submagic` and `story` already highlight. `false` → set `highlightColor` to the text
  colour and `highlightBackground:"transparent"`.
- Motion: `edit_captions {action:"animation", motionPreset:"word-pop"}` for
  `energico` / `hook-forte`, `fade-up` otherwise.
- Check the words with `read_captions`; fix ASR slips with `manage_transcript fix`.

## hook-title

A short Italian line (≤ 7 words) on screen for the first ~2 s (`fps × 2.2` frames), top
third, big and bold. It sells the payoff; it must be true to the clip.

```
edit_item {adds:[{type:"text", text:"<hook>", name:"Hook", track:"V3", fromFrame:0,
  durationInFrames:66, fontSize:84, color:"#FFFFFF", fontWeight:800, align:"center"}]}
place_graphics_in_safe_zone {itemId:<hook id>}
```

`hook-forte`: uppercase, one accent word. Richer templates exist
(`search_templates {query:"title"}` → `add_motion_graphic`), use them only if they
read well at 9:16 — check the frames.

## CTA

`cta` ≠ `none`: text over the last ~2.5 s, same style as the hook, smaller (`fontSize:60`),
then `place_graphics_in_safe_zone`. Texts: `iscriviti` "Iscriviti per altri video",
`video-completo` "Video completo sul canale", `commenta` "Dimmi la tua nei commenti".

## sfx

`browse_library {category:"sound-effects", query:"whoosh"}` (also "pop", "click",
"ding"). One whoosh on the hook title entry, one pop per punch-in at most; `emozionale`
gets none.

```
edit_item {adds:[{type:"audio", assetId:"library:sound:<id>", fromFrame:<frame>}]}
```

Keep them under the voice: `update_item_props` volume ≈ 0.35.

## transitions

Only between V1 pieces of the same short, 6–8 frames, subtle (`browse_library
{category:"transitions"}` → a crossfade/"dissolve" or short zoom). Jump cuts on a talking
head usually look better than a transition: add them only when the brief asked.

```
edit_item {adds:[{type:"transition", assetId:"<id>", incomingItemId:"<piece>", durationInFrames:6}]}
```

## music

Load the `music` skill. Library or pool track on A2 across the whole short, volume low
enough that the voice stays clear (≈ −20 dB under it); fade out over the last second
with `set_item_timing {itemId, fadeOutSeconds:1}`. Then `normalize_loudness {target:-14}`.
