import type { Dispatch } from "react";
import {
  ANIMATION_PRESETS,
  animationSideWithPreset,
  getPreset,
  type AnimationDirection,
  type AnimationPresetId,
  type ClipAnimationSide,
} from "../lib/animationPresets";
import { formatTime, type Action, type Clip } from "../state";

type Props = {
  clips: Clip[];
  selectedId: string | null;
  seek: (time: number) => void;
  dispatch: Dispatch<Action>;
};

export function ClipList({ clips, selectedId, seek, dispatch }: Props) {
  return (
    <section className="panel">
      <h2>Clip</h2>
      {clips.length === 0 ? (
        <p className="muted">Crea clip dal transcript o dal playhead.</p>
      ) : (
        <div className="item-list">
          {clips.map((clip) => (
            <article key={clip.id} className={clip.id === selectedId ? "item selected" : "item"}>
              <button className="time-button" onClick={() => seek(clip.in)}>{formatTime(clip.in)}</button>
              <input value={clip.name} onChange={(event) => dispatch({ type: "updateClip", id: clip.id, patch: { name: event.target.value } })} />
              <label>
                In
                <input type="number" step="0.1" value={clip.in} onChange={(event) => dispatch({ type: "updateClip", id: clip.id, patch: { in: Number(event.target.value) } })} />
              </label>
              <label>
                Out
                <input type="number" step="0.1" value={clip.out} onChange={(event) => dispatch({ type: "updateClip", id: clip.id, patch: { out: Number(event.target.value) } })} />
              </label>
              <AnimationControls clip={clip} dispatch={dispatch} />
              <button onClick={() => dispatch({ type: "removeClip", id: clip.id })}>Rimuovi</button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function AnimationControls({ clip, dispatch }: { clip: Clip; dispatch: Dispatch<Action> }) {
  return (
    <div className="animation-controls">
      <AnimationSideControls label="In" side={clip.animation.in} onChange={(side) => dispatch({ type: "updateClip", id: clip.id, patch: { animation: { ...clip.animation, in: side } } })} />
      <AnimationSideControls label="Out" side={clip.animation.out} onChange={(side) => dispatch({ type: "updateClip", id: clip.id, patch: { animation: { ...clip.animation, out: side } } })} />
    </div>
  );
}

function AnimationSideControls({ label, side, onChange }: { label: string; side: ClipAnimationSide; onChange: (side: ClipAnimationSide) => void }) {
  const preset = getPreset(side.preset);

  return (
    <fieldset className="animation-side">
      <legend>{label}</legend>
      <label>
        Preset
        <select value={side.preset} onChange={(event) => onChange(animationSideWithPreset(side, event.target.value as AnimationPresetId))}>
          {ANIMATION_PRESETS.map((presetDef) => (
            <option key={presetDef.id} value={presetDef.id}>{presetDef.label}</option>
          ))}
        </select>
      </label>
      <p className="muted">{preset.description}</p>
      {preset.params.includes("duration") && (
        <label>
          Durata
          <input type="number" min={0.1} max={4} step={0.1} value={side.duration} onChange={(event) => onChange({ ...side, duration: Number(event.target.value) })} />
        </label>
      )}
      {preset.params.includes("intensity") && (
        <label>
          Intensità
          <input type="range" min={0} max={2} step={0.05} value={side.intensity} onChange={(event) => onChange({ ...side, intensity: Number(event.target.value) })} />
        </label>
      )}
      {preset.params.includes("direction") && (
        <label>
          Direzione
          <select value={side.direction} onChange={(event) => onChange({ ...side, direction: event.target.value as AnimationDirection })}>
            <option value="left">Sinistra</option>
            <option value="right">Destra</option>
            <option value="up">Alto</option>
            <option value="down">Basso</option>
          </select>
        </label>
      )}
      {preset.params.includes("blur") && (
        <label>
          Blur
          <input type="range" min={0} max={40} step={1} value={side.blur} onChange={(event) => onChange({ ...side, blur: Number(event.target.value) })} />
        </label>
      )}
      {preset.params.includes("color") && (
        <label>
          Colore
          <input type="color" value={side.color} onChange={(event) => onChange({ ...side, color: event.target.value })} />
        </label>
      )}
    </fieldset>
  );
}
