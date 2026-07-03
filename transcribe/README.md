# Transcribe Sidecar

Servizio locale FastAPI per trascrivere video con `faster-whisper`.

## Avvio Docker

```bash
docker build -t video-studio-transcribe .
docker run --rm -p 8010:8010 video-studio-transcribe
```

## Avvio senza Docker

Serve `ffmpeg` installato.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8010
```

## Endpoint

- `GET /health`
- `POST /transcribe` con `multipart/form-data`, campo `file`

Output:

```json
{
  "segments": [
    {
      "start": 0.0,
      "end": 3.2,
      "text": "Testo trascritto",
      "words": [{ "text": "Testo", "start": 0.0, "end": 0.4 }]
    }
  ]
}
```
