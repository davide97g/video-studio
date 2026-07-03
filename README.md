# Video Studio Local

Editor video locale isolato. I file video restano sul filesystem dell'utente: l'app salva solo riferimenti leggeri, transcript, marker e clip.

## App

```bash
bun install
bun run dev
```

Apri `http://localhost:5175`.

## Sidecar trascrizione

Il sidecar usa `ffmpeg` e `faster-whisper` in locale.

```bash
cd transcribe
docker build -t video-studio-transcribe .
docker run --rm -p 8010:8010 video-studio-transcribe
```

Variabili utili:

```bash
WHISPER_MODEL=base
WHISPER_DEVICE=cpu
WHISPER_COMPUTE_TYPE=int8
```

Nel frontend l'endpoint predefinito è `http://localhost:8010`. Puoi cambiarlo con `VITE_TRANSCRIBE_URL`.

## MCP locale

MVP MCP per far lavorare un agente sul progetto video salvato: transcript, marker, clip e riferimenti sorgente. Il video non viene copiato: il server legge e scrive solo un JSON leggero.

```bash
bun run mcp
```

Quando il server MCP è avviato apre anche un bridge locale su `http://127.0.0.1:8787`. La SPA lo usa per sincronizzare il documento corrente con `.video-studio/workspace.json`; se il bridge non è attivo l'app continua a usare solo `localStorage`.

Variabili utili:

```bash
VIDEO_STUDIO_WORKSPACE=.video-studio/workspace.json
VIDEO_STUDIO_MCP_BRIDGE_PORT=8787
VITE_MCP_BRIDGE_URL=http://127.0.0.1:8787
```

Tool MCP disponibili nell'MVP:

- `get_workspace`: legge tutto il workspace salvato.
- `replace_workspace_doc`: sostituisce il `VideoDoc` leggero.
- `add_marker`, `update_marker`, `remove_marker`: gestiscono marker.
- `add_clip`, `update_clip`, `remove_clip`: gestiscono clip.
- `update_transcript_segment`: modifica un segmento transcript.
- `add_source_ref`, `merge_source_refs`: registrano e fondono riferimenti sorgente senza toccare i file video.

Esempio di configurazione MCP per Cursor:

```json
{
  "mcpServers": {
    "video-studio-local": {
      "command": "bash",
      "args": ["-lc", "cd /percorso/al/repo/video-studio && bun run mcp"],
      "env": {
        "VIDEO_STUDIO_WORKSPACE": ".video-studio/workspace.json"
      }
    }
  }
}
```

Smoke test:

```bash
bun run mcp:smoke
```

### Inspector con mcp-use

Per test visuale locale dei tool MCP usa `mcp-use`, che espone un inspector web:

```bash
MCP_USE_PORT=8790 VIDEO_STUDIO_WORKSPACE=.video-studio/workspace.json bun run mcp:use
```

Apri:

- Inspector: `http://localhost:8790/inspector`
- Endpoint MCP HTTP: `http://localhost:8790/mcp`

Questa modalità è pensata per debug e demo locale. Per gli agenti Cursor via stdio resta `bun run mcp`.

## Dati salvati

- Video: mai copiato in JSON, IndexedDB o cloud.
- Progetto leggero: `localStorage` e, se l'MCP bridge è attivo, `.video-studio/workspace.json`, con metadata sorgente, transcript, marker e clip.
- Marker/clip: esportabili e importabili come JSON portabile.
- File System Access API: quando disponibile salva un handle locale; altrimenti l'app chiede di ricollegare il video al riavvio.
