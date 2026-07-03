import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from faster_whisper import WhisperModel


MODEL_NAME = os.getenv("WHISPER_MODEL", "base")
DEVICE = os.getenv("WHISPER_DEVICE", "cpu")
COMPUTE_TYPE = os.getenv("WHISPER_COMPUTE_TYPE", "int8")

app = FastAPI(title="Video Studio Local Transcribe")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5175", "http://127.0.0.1:5175"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

model: WhisperModel | None = None


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "model": MODEL_NAME}


@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)) -> JSONResponse:
    global model
    if model is None:
        model = WhisperModel(MODEL_NAME, device=DEVICE, compute_type=COMPUTE_TYPE)

    suffix = Path(file.filename or "video").suffix or ".mp4"
    with tempfile.TemporaryDirectory() as tmp:
        input_path = Path(tmp) / f"input{suffix}"
        audio_path = Path(tmp) / "audio.wav"

        with input_path.open("wb") as out:
            shutil.copyfileobj(file.file, out)

        try:
            subprocess.run(
                ["ffmpeg", "-y", "-i", str(input_path), "-vn", "-ac", "1", "-ar", "16000", str(audio_path)],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
            )
        except FileNotFoundError as exc:
            raise HTTPException(status_code=500, detail="ffmpeg non trovato nel sidecar.") from exc
        except subprocess.CalledProcessError as exc:
            detail = exc.stderr.decode("utf-8", errors="ignore")[-1000:]
            raise HTTPException(status_code=400, detail=f"Estrazione audio fallita: {detail}") from exc

        segments, _info = model.transcribe(str(audio_path), word_timestamps=True, vad_filter=True)
        payload = []
        for segment in segments:
            payload.append(
                {
                    "start": segment.start,
                    "end": segment.end,
                    "text": segment.text,
                    "words": [
                        {"text": word.word, "start": word.start, "end": word.end}
                        for word in (segment.words or [])
                        if word.start is not None and word.end is not None
                    ],
                }
            )

    return JSONResponse({"segments": payload})


@app.post("/render")
async def render_clip(file: UploadFile = File(...), clip_json: str = Form(...)) -> Response:
    clip = parse_clip(clip_json)
    suffix = Path(file.filename or "video").suffix or ".mp4"
    with tempfile.TemporaryDirectory() as tmp:
        input_path = Path(tmp) / f"input{suffix}"
        output_path = Path(tmp) / "render.mp4"

        with input_path.open("wb") as out:
            shutil.copyfileobj(file.file, out)

        width, height = probe_video_size(input_path)
        has_audio = probe_has_audio(input_path)
        duration = max(0.1, clip["out"] - clip["in"])
        filter_complex = build_filter_complex(clip, width, height, duration, has_audio)
        command = [
            "ffmpeg",
            "-y",
            "-i",
            str(input_path),
            "-filter_complex",
            filter_complex,
            "-map",
            "[vout]",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
        ]
        if has_audio:
            command.extend(["-map", "[aout]", "-c:a", "aac"])
        else:
            command.append("-an")
        command.extend(["-movflags", "+faststart", str(output_path)])

        try:
            subprocess.run(command, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=500, detail="ffmpeg non trovato nel sidecar.") from exc
        except subprocess.CalledProcessError as exc:
            detail = exc.stderr.decode("utf-8", errors="ignore")[-1200:]
            raise HTTPException(status_code=400, detail=f"Render MP4 fallito: {detail}") from exc

        return Response(output_path.read_bytes(), media_type="video/mp4")


def parse_clip(raw: str) -> dict:
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="Clip JSON non valido.") from exc

    start = safe_float(parsed.get("in"), 0)
    end = safe_float(parsed.get("out"), start + 0.1)
    if end <= start:
        end = start + 0.1

    return {
        "name": str(parsed.get("name") or "Clip"),
        "in": start,
        "out": end,
        "animation": normalize_animation(parsed.get("animation")),
    }


def normalize_animation(value: object) -> dict:
    candidate = value if isinstance(value, dict) else {}
    return {
        "in": normalize_animation_side(candidate.get("in") if isinstance(candidate, dict) else None),
        "out": normalize_animation_side(candidate.get("out") if isinstance(candidate, dict) else None),
    }


def normalize_animation_side(value: object) -> dict:
    candidate = value if isinstance(value, dict) else {}
    preset = candidate.get("preset") if candidate.get("preset") in {
        "none",
        "fade",
        "slide",
        "zoom-pop",
        "zoom-drift",
        "blur-reveal",
        "whip-pan",
        "spin",
        "wipe",
        "glitch",
        "light-flash",
    } else "none"
    return {
        "preset": preset,
        "duration": clamp(safe_float(candidate.get("duration"), 0.7), 0.1, 4),
        "intensity": clamp(safe_float(candidate.get("intensity"), 1), 0, 2),
        "blur": clamp(safe_float(candidate.get("blur"), 0), 0, 40),
        "direction": candidate.get("direction") if candidate.get("direction") in {"left", "right", "up", "down"} else "left",
        "color": str(candidate.get("color") or "#ffffff"),
    }


def probe_video_size(input_path: Path) -> tuple[int, int]:
    try:
        result = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_entries",
                "stream=width,height",
                "-of",
                "csv=s=x:p=0",
                str(input_path),
            ],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail="ffprobe non trovato nel sidecar.") from exc
    except subprocess.CalledProcessError as exc:
        detail = exc.stderr[-1000:]
        raise HTTPException(status_code=400, detail=f"Lettura metadata video fallita: {detail}") from exc

    raw_width, raw_height = result.stdout.strip().split("x", maxsplit=1)
    width = max(2, int(raw_width) // 2 * 2)
    height = max(2, int(raw_height) // 2 * 2)
    return width, height


def probe_has_audio(input_path: Path) -> bool:
    try:
        result = subprocess.run(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "a:0",
                "-show_entries",
                "stream=index",
                "-of",
                "csv=p=0",
                str(input_path),
            ],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
    except (FileNotFoundError, subprocess.CalledProcessError):
        return False
    return bool(result.stdout.strip())


def build_filter_complex(clip: dict, width: int, height: int, duration: float, has_audio: bool) -> str:
    start = clip["in"]
    end = clip["out"]
    video_filters = [
        f"[0:v]trim=start={start:.3f}:end={end:.3f}",
        "setpts=PTS-STARTPTS",
        f"scale={width}:{height}",
        "setsar=1",
        "format=yuv420p",
    ]
    video_filters.extend(animation_filters(clip["animation"]["in"], True, duration))
    video_filters.extend(animation_filters(clip["animation"]["out"], False, duration))
    video_chain = ",".join(video_filters) + "[vout]"
    if not has_audio:
        return video_chain
    audio_chain = f"[0:a]atrim=start={start:.3f}:end={end:.3f},asetpts=PTS-STARTPTS[aout]"
    return f"{video_chain};{audio_chain}"


def animation_filters(side: dict, entering: bool, clip_duration: float) -> list[str]:
    preset = side["preset"]
    if preset == "none":
        return []

    duration = min(side["duration"], clip_duration)
    start = 0 if entering else max(0, clip_duration - duration)
    enable = f"between(t\\,{start:.3f}\\,{(start + duration):.3f})"
    fade_type = "in" if entering else "out"

    if preset in {"fade", "slide", "wipe"}:
        return [f"fade=t={fade_type}:st={start:.3f}:d={duration:.3f}"]
    if preset in {"blur-reveal", "whip-pan"}:
        blur = max(side["blur"], 8 * side["intensity"])
        return [
            f"gblur=sigma={blur:.3f}:enable='{enable}'",
            f"fade=t={fade_type}:st={start:.3f}:d={duration:.3f}:alpha=0",
        ]
    if preset in {"zoom-pop", "zoom-drift"}:
        zoom = 1 + 0.08 * side["intensity"]
        expression = f"if({ 'lte' if entering else 'gte' }(t\\,{duration if entering else start:.3f})\\,{zoom:.3f}\\,1)"
        return [f"scale=iw*{zoom:.3f}:ih*{zoom:.3f},crop=iw/{zoom:.3f}:ih/{zoom:.3f},scale=trunc(iw/2)*2:trunc(ih/2)*2", f"fade=t={fade_type}:st={start:.3f}:d={duration:.3f}"]
    if preset == "spin":
        angle = 0.22 * side["intensity"]
        if entering:
            expr = f"{angle:.3f}*(1-t/{duration:.3f})"
        else:
            expr = f"{angle:.3f}*((t-{start:.3f})/{duration:.3f})"
        return [f"rotate=a='{expr}':fillcolor=black:enable='{enable}'", f"fade=t={fade_type}:st={start:.3f}:d={duration:.3f}"]
    if preset == "glitch":
        strength = int(18 * side["intensity"])
        return [f"noise=alls={strength}:allf=t+u:enable='{enable}'", f"fade=t={fade_type}:st={start:.3f}:d={duration:.3f}"]
    if preset == "light-flash":
        brightness = 0.42 * side["intensity"]
        return [f"eq=brightness={brightness:.3f}:enable='{enable}'", f"fade=t={fade_type}:st={start:.3f}:d={duration:.3f}"]
    return []


def safe_float(value: object, fallback: float) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return fallback
    return number if number >= 0 else fallback


def clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(maximum, value))
