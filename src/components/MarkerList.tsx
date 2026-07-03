import type { Dispatch } from "react";
import { formatTime, type Action, type Marker } from "../state";

type Props = {
  markers: Marker[];
  selectedId: string | null;
  seek: (time: number) => void;
  dispatch: Dispatch<Action>;
};

export function MarkerList({ markers, selectedId, seek, dispatch }: Props) {
  return (
    <section className="panel">
      <h2>Marker</h2>
      {markers.length === 0 ? (
        <p className="muted">Aggiungi marker dal playhead o dal transcript.</p>
      ) : (
        <div className="item-list">
          {markers.map((marker) => (
            <article key={marker.id} className={marker.id === selectedId ? "item selected" : "item"}>
              <button className="time-button" onClick={() => seek(marker.time)}>{formatTime(marker.time)}</button>
              <input value={marker.label} onChange={(event) => dispatch({ type: "updateMarker", id: marker.id, patch: { label: event.target.value } })} />
              <input type="color" value={marker.color} onChange={(event) => dispatch({ type: "updateMarker", id: marker.id, patch: { color: event.target.value } })} aria-label="Colore marker" />
              <button onClick={() => dispatch({ type: "removeMarker", id: marker.id })}>Rimuovi</button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
