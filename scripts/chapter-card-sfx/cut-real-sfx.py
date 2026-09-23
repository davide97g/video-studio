"""Cut single strokes from the CC0 marker recordings in scripts/chapter-card-sfx/real/
into short clips in assets/sfx/chapter-card/ for the chapter-card text animation.
Run from the repo root: npm run sfx:chapter-card

Times come from stroke detection on the source files (see git history).
Each cut gets a tiny pre-roll, soft fades, a gentle high-shelf cut to tame
the brightness, and is peak-normalized so clips sit at the same level.
"""
import re
import subprocess

SRC = "scripts/chapter-card-sfx/real"
OUT = "assets/sfx/chapter-card"
PEAK_DB = -12
SOFTEN = "highshelf=f=6500:g=-5,lowpass=f=12000"

# (output name, source file, start s, end s)
CUTS = [
    # Letter/word strokes: distinct permanent-marker strokes, 0.2-0.45s.
    *[
        (f"stroke-{i + 1}", "marker-indelible.ogg", a, b)
        for i, (a, b) in enumerate(
            [
                (3.33, 3.61), (4.13, 4.35), (4.93, 5.15), (6.05, 6.29),
                (6.90, 7.16), (8.25, 8.67), (12.72, 13.14), (22.88, 23.23),
                (30.67, 30.96), (31.42, 31.66), (32.21, 32.42),
            ]
        )
    ],
    # Quick felt-tip dabs for small handwritten labels.
    *[
        (f"dab-{i + 1}", "felt-marker-coloring.ogg", a, b)
        for i, (a, b) in enumerate(
            [
                (24.13, 24.23), (24.30, 24.39), (24.59, 24.70), (24.74, 24.83),
                (25.05, 25.14), (25.64, 25.73), (26.08, 26.18), (26.51, 26.60),
            ]
        )
    ],
    # One long drag for the underline.
    ("line", "marker-indelible.ogg", 0.10, 0.70),
]


def peak(path):
    err = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", path, "-af", "volumedetect", "-f", "null", "-"],
        capture_output=True, text=True,
    ).stderr
    return float(re.search(r"max_volume: (-?[\d.]+)", err).group(1))


for name, src, a, b in CUTS:
    start = max(0.0, a - 0.02)
    dur = b - start + 0.04
    out = f"{OUT}/{name}.wav"
    tmp = out + ".tmp.wav"
    af = f"{SOFTEN},afade=t=in:d=0.006,afade=t=out:st={dur - 0.05:.3f}:d=0.05"
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}",
         "-i", f"{SRC}/{src}", "-af", af, "-ac", "1", "-ar", "48000", tmp],
        check=True,
    )
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-i", tmp,
         "-af", f"volume={PEAK_DB - peak(tmp)}dB", out],
        check=True,
    )
    subprocess.run(["rm", tmp], check=True)
    print(f"{name:10s} {dur:.2f}s  <- {src} @ {a:.2f}s")
