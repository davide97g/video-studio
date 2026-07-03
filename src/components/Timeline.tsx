import type { Dispatch, PointerEvent as ReactPointerEvent } from "react";
import { formatTime, type Action, type VideoDoc } from "../state";

type Props = {
  doc: VideoDoc;
  currentTime: number;
  zoom: number;
  setZoom: (zoom: number) => void;
  seek: (time: number) => void;
  dispatch: Dispatch<Action>;
};

export function Timeline({ doc, currentTime, zoom, setZoom, seek, dispatch }: Props) {
  const duration = Math.max(1, doc.source?.duration ?? 1);
  const width = duration * zoom;

  function timeFromEvent(event: ReactPointerEvent<HTMLElement>): number {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left + event.currentTarget.scrollLeft;
    return clamp(x / zoom, 0, duration);
  }

  function startMarkerDrag(event: ReactPointerEvent, id: string) {
    event.stopPropagation();
    const track = event.currentTarget.closest<HTMLElement>(".timeline-scroll");
    if (!track) return;
    const move = (ev: PointerEvent) => {
      const rect = track.getBoundingClientRect();
      const time = clamp((ev.clientX - rect.left + track.scrollLeft) / zoom, 0, duration);
      dispatch({ type: "updateMarker", id, patch: { time } });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function startClipDrag(event: ReactPointerEvent, id: string, edge: "in" | "out") {
    event.stopPropagation();
    const track = event.currentTarget.closest<HTMLElement>(".timeline-scroll");
    if (!track) return;
    const move = (ev: PointerEvent) => {
      const rect = track.getBoundingClientRect();
      const time = clamp((ev.clientX - rect.left + track.scrollLeft) / zoom, 0, duration);
      dispatch({ type: "updateClip", id, patch: edge === "in" ? { in: time } : { out: time } });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  return (
    <section className="timeline">
      <div className="timeline-head">
        <div>
          <strong>Timeline</strong>
          <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
        </div>
        <label>
          Zoom
          <input type="range" min={40} max={260} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} />
        </label>
      </div>
      <div className="timeline-scroll" onPointerDown={(event) => seek(timeFromEvent(event))}>
        <div className="timeline-track" style={{ width }}>
          <div className="timeline-playhead" style={{ left: currentTime * zoom }} />
          {doc.markers.map((marker) => (
            <button
              key={marker.id}
              className="timeline-marker"
              style={{ left: marker.time * zoom, background: marker.color }}
              title={`${marker.label} · ${formatTime(marker.time)}`}
              onPointerDown={(event) => startMarkerDrag(event, marker.id)}
              onClick={() => dispatch({ type: "selectMarker", id: marker.id })}
            />
          ))}
          {doc.clips.map((clip) => (
            <div key={clip.id} className="timeline-clip" style={{ left: clip.in * zoom, width: Math.max(6, (clip.out - clip.in) * zoom) }} onClick={() => dispatch({ type: "selectClip", id: clip.id })}>
              <button className="clip-handle left" onPointerDown={(event) => startClipDrag(event, clip.id, "in")} aria-label="Trim in" />
              {clip.animation.in.preset !== "none" && <span className="clip-animation-badge in" title={`In: ${clip.animation.in.preset}`}>IN</span>}
              <span>{clip.name}</span>
              {clip.animation.out.preset !== "none" && <span className="clip-animation-badge out" title={`Out: ${clip.animation.out.preset}`}>OUT</span>}
              <button className="clip-handle right" onPointerDown={(event) => startClipDrag(event, clip.id, "out")} aria-label="Trim out" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
