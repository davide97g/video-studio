import type { Dispatch } from "react";
import { formatTime, type Action, type TranscriptSegment } from "../state";

type Props = {
  segments: TranscriptSegment[];
  seek: (time: number) => void;
  dispatch: Dispatch<Action>;
};

export function TranscriptPanel({ segments, seek, dispatch }: Props) {
  return (
    <section className="panel">
      <h2>Transcript</h2>
      {segments.length === 0 ? (
        <p className="muted">Nessuna trascrizione. Avvia Whisper locale dopo aver aperto un video.</p>
      ) : (
        <div className="segment-list">
          {segments.map((segment) => (
            <article key={segment.id} className="segment">
              <button className="segment-time" onClick={() => seek(segment.start)}>
                {formatTime(segment.start)}
              </button>
              <p>{segment.text}</p>
              <div className="row">
                <button onClick={() => dispatch({ type: "addMarker", time: segment.start, label: shortLabel(segment.text) })}>Marker</button>
                <button onClick={() => dispatch({ type: "addClip", start: segment.start, end: segment.end, name: shortLabel(segment.text) })}>Clip</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function shortLabel(text: string): string {
  return text.trim().slice(0, 42) || "Sezione";
}
