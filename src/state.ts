import { defaultClipAnimation, normalizeClipAnimation, type ClipAnimation } from "./lib/animationPresets";

export type TranscriptSegment = {
  id: string;
  start: number;
  end: number;
  text: string;
};

export type TranscriptWord = {
  text: string;
  start: number;
  end: number;
};

export type Marker = {
  id: string;
  time: number;
  label: string;
  color: string;
};

export type Clip = {
  id: string;
  name: string;
  in: number;
  out: number;
  animation: ClipAnimation;
};

export type LocalVideoRef = {
  id: string;
  name: string;
  size: number;
  lastModified: number;
  duration: number;
  handleKey?: string;
};

export type CaptionStyle = {
  enabled: boolean;
  fontSize: number;
  color: string;
  background: string;
};

export type VideoDoc = {
  source: LocalVideoRef | null;
  transcript: TranscriptSegment[];
  words: TranscriptWord[];
  markers: Marker[];
  clips: Clip[];
  captions: CaptionStyle;
};

export type VideoState = {
  doc: VideoDoc;
  selectedMarkerId: string | null;
  selectedClipId: string | null;
};

export type Action =
  | { type: "loadDoc"; doc: VideoDoc }
  | { type: "setSource"; source: LocalVideoRef }
  | { type: "setTranscript"; segments: TranscriptSegment[]; words?: TranscriptWord[] }
  | { type: "addMarker"; time: number; label?: string }
  | { type: "updateMarker"; id: string; patch: Partial<Omit<Marker, "id">> }
  | { type: "removeMarker"; id: string }
  | { type: "selectMarker"; id: string | null }
  | { type: "addClip"; start: number; end: number; name?: string }
  | { type: "updateClip"; id: string; patch: Partial<Omit<Clip, "id">> }
  | { type: "removeClip"; id: string }
  | { type: "selectClip"; id: string | null }
  | { type: "setCaptions"; patch: Partial<CaptionStyle> };

export type HistoryAction = Action | { type: "undo" } | { type: "redo" };

export type History = {
  past: VideoState[];
  present: VideoState;
  future: VideoState[];
  lastGesture: string | null;
};

const HISTORY_LIMIT = 20;
const DEFAULT_MARKER_COLOR = "#facc15";

export const initialDoc: VideoDoc = {
  source: null,
  transcript: [],
  words: [],
  markers: [],
  clips: [],
  captions: {
    enabled: true,
    fontSize: 44,
    color: "#ffffff",
    background: "rgba(0, 0, 0, 0.72)",
  },
};

export const initialState: VideoState = {
  doc: initialDoc,
  selectedMarkerId: null,
  selectedClipId: null,
};

export function initHistory(state: VideoState): History {
  return { past: [], present: state, future: [], lastGesture: null };
}

export function reducer(state: VideoState, action: Action): VideoState {
  switch (action.type) {
    case "loadDoc":
      return { doc: normalizeVideoDoc(action.doc), selectedMarkerId: null, selectedClipId: null };
    case "setSource":
      return { ...state, doc: { ...state.doc, source: action.source } };
    case "setTranscript":
      return { ...state, doc: { ...state.doc, transcript: action.segments, words: action.words ?? [] } };
    case "addMarker": {
      const marker = newMarker(action.time, action.label);
      return { ...state, selectedMarkerId: marker.id, doc: { ...state.doc, markers: [...state.doc.markers, marker].sort((a, b) => a.time - b.time) } };
    }
    case "updateMarker":
      return {
        ...state,
        doc: { ...state.doc, markers: state.doc.markers.map((m) => (m.id === action.id ? { ...m, ...action.patch } : m)).sort((a, b) => a.time - b.time) },
      };
    case "removeMarker":
      return { ...state, selectedMarkerId: state.selectedMarkerId === action.id ? null : state.selectedMarkerId, doc: { ...state.doc, markers: state.doc.markers.filter((m) => m.id !== action.id) } };
    case "selectMarker":
      return { ...state, selectedMarkerId: action.id, selectedClipId: null };
    case "addClip": {
      const clip = newClip(action.start, action.end, action.name);
      return { ...state, selectedClipId: clip.id, doc: { ...state.doc, clips: [...state.doc.clips, clip].sort((a, b) => a.in - b.in) } };
    }
    case "updateClip":
      return {
        ...state,
        doc: { ...state.doc, clips: state.doc.clips.map((c) => (c.id === action.id ? normalizeClip({ ...c, ...action.patch }, state.doc.source?.duration) : c)).sort((a, b) => a.in - b.in) },
      };
    case "removeClip":
      return { ...state, selectedClipId: state.selectedClipId === action.id ? null : state.selectedClipId, doc: { ...state.doc, clips: state.doc.clips.filter((c) => c.id !== action.id) } };
    case "selectClip":
      return { ...state, selectedClipId: action.id, selectedMarkerId: null };
    case "setCaptions":
      return { ...state, doc: { ...state.doc, captions: { ...state.doc.captions, ...action.patch } } };
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

export function historyReducer(history: History, action: HistoryAction): History {
  if (action.type === "undo") {
    const previous = history.past.at(-1);
    if (!previous) return history;
    return { past: history.past.slice(0, -1), present: previous, future: [history.present, ...history.future], lastGesture: null };
  }
  if (action.type === "redo") {
    const next = history.future[0];
    if (!next) return history;
    return { past: [...history.past, history.present].slice(-HISTORY_LIMIT), present: next, future: history.future.slice(1), lastGesture: null };
  }

  const next = reducer(history.present, action);
  if (next === history.present) return history;

  const tag = gestureTag(action);
  const coalesce = tag && tag === history.lastGesture;
  const past = coalesce ? history.past : [...history.past, history.present].slice(-HISTORY_LIMIT);
  return { past, present: next, future: [], lastGesture: tag };
}

export function currentCaption(doc: VideoDoc, time: number): TranscriptSegment | null {
  return doc.transcript.find((s) => time >= s.start && time <= s.end) ?? null;
}

export function normalizeVideoDoc(doc: VideoDoc): VideoDoc {
  return {
    ...initialDoc,
    ...doc,
    transcript: Array.isArray(doc.transcript) ? doc.transcript : [],
    words: Array.isArray(doc.words) ? doc.words : [],
    markers: Array.isArray(doc.markers) ? doc.markers : [],
    clips: Array.isArray(doc.clips) ? doc.clips.map((clip) => normalizeClip(clip, doc.source?.duration)) : [],
    captions: { ...initialDoc.captions, ...(doc.captions ?? {}) },
  };
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 10);
  return `${mins}:${secs.toString().padStart(2, "0")}.${ms}`;
}

function newMarker(time: number, label = "Marker"): Marker {
  return { id: crypto.randomUUID(), time: Math.max(0, time), label, color: DEFAULT_MARKER_COLOR };
}

function newClip(start: number, end: number, name = "Clip"): Clip {
  return normalizeClip({ id: crypto.randomUUID(), name, in: start, out: end, animation: defaultClipAnimation() });
}

function normalizeClip(clip: Partial<Clip>, duration = Number.POSITIVE_INFINITY): Clip {
  const inputIn = Math.max(0, Math.min(clip.in ?? 0, duration));
  const inputOut = Math.max(0, Math.min(clip.out ?? inputIn + 0.1, duration));
  const start = Math.min(inputIn, inputOut);
  const end = Math.max(inputIn, inputOut, start + 0.1);
  return {
    id: clip.id ?? crypto.randomUUID(),
    name: clip.name ?? "Clip",
    in: start,
    out: Math.min(end, duration),
    animation: normalizeClipAnimation(clip.animation),
  };
}

function gestureTag(action: Action): string | null {
  switch (action.type) {
    case "updateMarker":
      return action.patch.time === undefined ? null : `marker:${action.id}:time`;
    case "updateClip":
      return action.patch.in === undefined && action.patch.out === undefined ? null : `clip:${action.id}:trim`;
    case "loadDoc":
    case "setSource":
    case "setTranscript":
    case "addMarker":
    case "removeMarker":
    case "selectMarker":
    case "addClip":
    case "removeClip":
    case "selectClip":
    case "setCaptions":
      return null;
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}
