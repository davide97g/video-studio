import { useEffect, useReducer, useRef, useState } from "react";
import { ClipList } from "./components/ClipList";
import { MarkerList } from "./components/MarkerList";
import { Timeline } from "./components/Timeline";
import { TranscriptPanel } from "./components/TranscriptPanel";
import { VideoPlayer } from "./components/VideoPlayer";
import { loadWorkingDoc, openLocalVideo, restoreLocalVideo, saveWorkingDoc, type OpenedVideo } from "./lib/localVideo";
import { downloadMarkerClipJson, loadQuickSet, pickMarkerClipJson, saveQuickSet, toMarkerClipSet } from "./lib/markerClipJson";
import { pullMcpWorkspaceDoc, pushMcpWorkspaceDoc } from "./lib/mcpBridge";
import { downloadMp4, renderClipToMp4 } from "./lib/render";
import { transcribeVideo } from "./lib/transcribe";
import { historyReducer, initHistory, initialState, type VideoDoc } from "./state";

export default function App() {
  const [hist, dispatch] = useReducer(historyReducer, initialState, initHistory);
  const [openedVideo, setOpenedVideo] = useState<OpenedVideo | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [zoom, setZoom] = useState(90);
  const [message, setMessage] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [rendering, setRendering] = useState(false);
  const hydratedRef = useRef(false);
  const docRef = useRef(hist.present.doc);
  const lastMcpUpdatedAtRef = useRef<string | null>(null);
  const doc = hist.present.doc;
  const selectedClip = doc.clips.find((clip) => clip.id === hist.present.selectedClipId) ?? null;

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  useEffect(() => {
    const saved = loadWorkingDoc();
    if (saved) {
      dispatch({ type: "loadDoc", doc: saved });
      if (saved.source) {
        void restoreLocalVideo(saved.source).then((video) => {
          if (video) setOpenedVideo(video);
          else setMessage("Video da ricollegare: il browser non ha accesso automatico al file locale.");
        });
      }
    }
    hydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    const t = setTimeout(() => {
      void saveWorkingDoc(doc);
      void pushMcpWorkspaceDoc(doc).then((workspace) => {
        if (workspace) lastMcpUpdatedAtRef.current = workspace.updatedAt;
      });
    }, 300);
    return () => clearTimeout(t);
  }, [doc]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!hydratedRef.current) return;
      void pullMcpWorkspaceDoc().then((workspace) => {
        if (!workspace || workspace.updatedAt === lastMcpUpdatedAtRef.current) return;
        if (JSON.stringify(workspace.doc) === JSON.stringify(docRef.current)) {
          lastMcpUpdatedAtRef.current = workspace.updatedAt;
          return;
        }
        lastMcpUpdatedAtRef.current = workspace.updatedAt;
        dispatch({ type: "loadDoc", doc: workspace.doc });
      });
    }, 2500);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      if (openedVideo) URL.revokeObjectURL(openedVideo.url);
    };
  }, [openedVideo]);

  async function openVideo() {
    try {
      const next = await openLocalVideo();
      if (!next) return;
      if (openedVideo) URL.revokeObjectURL(openedVideo.url);
      setOpenedVideo(next);
      setCurrentTime(0);
      setMessage(null);
      dispatch({ type: "setSource", source: next.ref });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Impossibile aprire il video.");
    }
  }

  async function runTranscription() {
    if (!openedVideo) {
      setMessage("Apri o ricollega un video locale prima di trascrivere.");
      return;
    }
    setTranscribing(true);
    setMessage("Trascrizione locale in corso...");
    try {
      const result = await transcribeVideo(openedVideo.file);
      dispatch({ type: "setTranscript", segments: result.segments, words: result.words });
      setMessage(`Trascrizione completata: ${result.segments.length} segmenti.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Trascrizione non riuscita.");
    } finally {
      setTranscribing(false);
    }
  }

  async function importJson() {
    try {
      const set = await pickMarkerClipJson();
      if (!set) return;
      dispatch({ type: "loadDoc", doc: { ...doc, markers: set.markers, clips: set.clips } satisfies VideoDoc });
      setMessage("Marker e clip importati.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Import JSON non riuscito.");
    }
  }

  function exportJson() {
    downloadMarkerClipJson(toMarkerClipSet(doc.source, doc.markers, doc.clips));
  }

  function saveQuick() {
    saveQuickSet(toMarkerClipSet(doc.source, doc.markers, doc.clips));
    setMessage("Marker e clip salvati in localStorage.");
  }

  function loadQuick() {
    const set = loadQuickSet();
    if (!set) {
      setMessage("Nessun set marker/clip in localStorage.");
      return;
    }
    dispatch({ type: "loadDoc", doc: { ...doc, markers: set.markers, clips: set.clips } satisfies VideoDoc });
    setMessage("Marker e clip caricati da localStorage.");
  }

  async function renderSelectedClip() {
    if (!openedVideo) {
      setMessage("Apri o ricollega un video locale prima di esportare.");
      return;
    }
    if (!selectedClip) {
      setMessage("Seleziona una clip da esportare.");
      return;
    }

    setRendering(true);
    setMessage("Render MP4 in corso...");
    try {
      const blob = await renderClipToMp4(openedVideo.file, selectedClip);
      downloadMp4(blob, selectedClip.name);
      setMessage(`MP4 esportato: ${selectedClip.name}.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Render MP4 non riuscito.");
    } finally {
      setRendering(false);
    }
  }

  function seek(time: number) {
    setCurrentTime(Math.max(0, Math.min(time, doc.source?.duration ?? time)));
  }

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <strong>Video Studio Local</strong>
          <span>Media locale · JSON leggero · Whisper sidecar</span>
        </div>
        <nav>
          <button type="button" onClick={openVideo}>{doc.source ? "Ricollega video" : "Apri video"}</button>
          <button type="button" onClick={runTranscription} disabled={!openedVideo || transcribing}>{transcribing ? "Trascrivo..." : "Trascrivi"}</button>
          <button type="button" onClick={() => dispatch({ type: "undo" })} disabled={hist.past.length === 0}>Annulla</button>
          <button type="button" onClick={() => dispatch({ type: "redo" })} disabled={hist.future.length === 0}>Ripristina</button>
        </nav>
      </header>

      {message && <div className="message">{message}</div>}

      <main className="layout">
        <aside className="left">
          <TranscriptPanel segments={doc.transcript} seek={seek} dispatch={dispatch} />
        </aside>

        <section className="center">
          <VideoPlayer doc={doc} videoUrl={openedVideo?.url ?? null} currentTime={currentTime} setCurrentTime={setCurrentTime} selectedClipId={hist.present.selectedClipId} />
          <Timeline doc={doc} currentTime={currentTime} zoom={zoom} setZoom={setZoom} seek={seek} dispatch={dispatch} />
          <div className="dock">
            <button type="button" onClick={() => dispatch({ type: "addMarker", time: currentTime, label: "Marker playhead" })}>Aggiungi marker</button>
            <button type="button" onClick={() => dispatch({ type: "addClip", start: currentTime, end: Math.min(currentTime + 15, doc.source?.duration ?? currentTime + 15), name: "Clip playhead" })}>Clip 15s</button>
            <button type="button" onClick={renderSelectedClip} disabled={!openedVideo || !selectedClip || rendering}>{rendering ? "Rendering..." : "Esporta clip MP4"}</button>
            <button type="button" onClick={exportJson}>Esporta JSON</button>
            <button type="button" onClick={importJson}>Importa JSON</button>
            <button type="button" onClick={saveQuick}>Salva rapido</button>
            <button type="button" onClick={loadQuick}>Carica rapido</button>
          </div>
        </section>

        <aside className="right">
          <section className="panel">
            <h2>Sorgente</h2>
            {doc.source ? (
              <dl>
                <dt>File</dt>
                <dd>{doc.source.name}</dd>
                <dt>Durata</dt>
                <dd>{doc.source.duration.toFixed(1)}s</dd>
                <dt>Accesso</dt>
                <dd>{doc.source.handleKey ? "Handle locale salvato" : "Ricollegamento manuale"}</dd>
              </dl>
            ) : (
              <p className="muted">Nessun riferimento video.</p>
            )}
          </section>
          <MarkerList markers={doc.markers} selectedId={hist.present.selectedMarkerId} seek={seek} dispatch={dispatch} />
          <ClipList clips={doc.clips} selectedId={hist.present.selectedClipId} seek={seek} dispatch={dispatch} />
        </aside>
      </main>
    </div>
  );
}
