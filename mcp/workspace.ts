import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { AnimationDirection, AnimationPresetId, Clip, ClipAnimation, ClipAnimationSide, LocalVideoRef, Marker, TranscriptSegment, VideoDoc, VideoStudioWorkspace } from "./types";

const WORKSPACE_VERSION = 1;
const DEFAULT_MARKER_COLOR = "#facc15";
const ANIMATION_PRESET_IDS = new Set<AnimationPresetId>(["none", "fade", "slide", "zoom-pop", "zoom-drift", "blur-reveal", "whip-pan", "spin", "wipe", "glitch", "light-flash"]);
const ANIMATION_DIRECTIONS = new Set<AnimationDirection>(["left", "right", "up", "down"]);

export function getWorkspacePath(): string {
  return resolve(process.env.VIDEO_STUDIO_WORKSPACE ?? ".video-studio/workspace.json");
}

export async function readWorkspace(filePath = getWorkspacePath()): Promise<VideoStudioWorkspace> {
  try {
    const raw = await readFile(filePath, "utf8");
    return normalizeWorkspace(JSON.parse(raw));
  } catch (err) {
    if (isNodeError(err) && err.code === "ENOENT") {
      const workspace = freshWorkspace();
      await writeWorkspace(workspace, filePath);
      return workspace;
    }
    throw err;
  }
}

export async function writeWorkspace(workspace: VideoStudioWorkspace, filePath = getWorkspacePath()): Promise<VideoStudioWorkspace> {
  const next = normalizeWorkspace({ ...workspace, updatedAt: new Date().toISOString() });
  await mkdir(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  await writeFile(tmpPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  await rename(tmpPath, filePath);
  return next;
}

export async function saveDoc(doc: VideoDoc, filePath = getWorkspacePath()): Promise<VideoStudioWorkspace> {
  const current = await readWorkspace(filePath);
  return writeWorkspace(
    {
      ...current,
      doc: normalizeDoc(doc),
      sources: mergeSources(current.sources, doc.source ? [doc.source] : []),
    },
    filePath,
  );
}

export async function mutateWorkspace(
  mutator: (workspace: VideoStudioWorkspace) => VideoStudioWorkspace,
  filePath = getWorkspacePath(),
): Promise<VideoStudioWorkspace> {
  const current = await readWorkspace(filePath);
  return writeWorkspace(mutator(current), filePath);
}

export function addMarker(workspace: VideoStudioWorkspace, input: { time: number; label?: string; color?: string }): VideoStudioWorkspace {
  const marker: Marker = {
    id: crypto.randomUUID(),
    time: safeNumber(input.time),
    label: input.label?.trim() || "Marker",
    color: input.color ?? DEFAULT_MARKER_COLOR,
  };
  return {
    ...workspace,
    doc: {
      ...workspace.doc,
      markers: sortMarkers([...workspace.doc.markers, marker]),
    },
  };
}

export function updateMarker(workspace: VideoStudioWorkspace, id: string, patch: Partial<Omit<Marker, "id">>): VideoStudioWorkspace {
  return {
    ...workspace,
    doc: {
      ...workspace.doc,
      markers: sortMarkers(workspace.doc.markers.map((marker) => (marker.id === id ? normalizeMarker({ ...marker, ...patch }) : marker))),
    },
  };
}

export function removeMarker(workspace: VideoStudioWorkspace, id: string): VideoStudioWorkspace {
  return {
    ...workspace,
    doc: { ...workspace.doc, markers: workspace.doc.markers.filter((marker) => marker.id !== id) },
  };
}

type ClipPatch = Partial<Omit<Clip, "id" | "animation">> & { animation?: unknown };
type ClipInput = Partial<Omit<Clip, "animation">> & { animation?: unknown };

export function addClip(workspace: VideoStudioWorkspace, input: { start: number; end: number; name?: string; animation?: unknown }): VideoStudioWorkspace {
  const clip: Clip = normalizeClip(
    {
      id: crypto.randomUUID(),
      name: input.name?.trim() || "Clip",
      in: input.start,
      out: input.end,
      animation: input.animation ?? defaultClipAnimation(),
    },
    workspace.doc.source?.duration,
  );
  return {
    ...workspace,
    doc: { ...workspace.doc, clips: sortClips([...workspace.doc.clips, clip]) },
  };
}

export function updateClip(workspace: VideoStudioWorkspace, id: string, patch: ClipPatch): VideoStudioWorkspace {
  return {
    ...workspace,
    doc: {
      ...workspace.doc,
      clips: sortClips(workspace.doc.clips.map((clip) => (clip.id === id ? normalizeClip({ ...clip, ...patch }, workspace.doc.source?.duration) : clip))),
    },
  };
}

export function removeClip(workspace: VideoStudioWorkspace, id: string): VideoStudioWorkspace {
  return {
    ...workspace,
    doc: { ...workspace.doc, clips: workspace.doc.clips.filter((clip) => clip.id !== id) },
  };
}

export function updateTranscriptSegment(workspace: VideoStudioWorkspace, id: string, patch: Partial<Omit<TranscriptSegment, "id">>): VideoStudioWorkspace {
  return {
    ...workspace,
    doc: {
      ...workspace.doc,
      transcript: workspace.doc.transcript.map((segment) =>
        segment.id === id
          ? normalizeTranscriptSegment({ ...segment, ...patch })
          : segment,
      ),
    },
  };
}

export function addSourceRef(workspace: VideoStudioWorkspace, source: LocalVideoRef): VideoStudioWorkspace {
  return { ...workspace, sources: mergeSources(workspace.sources, [source]) };
}

export function mergeSourceRefs(workspace: VideoStudioWorkspace, sourceIds: string[], primarySourceId?: string): VideoStudioWorkspace {
  const selected = workspace.sources.filter((source) => sourceIds.includes(source.id));
  const primary = primarySourceId ? selected.find((source) => source.id === primarySourceId) : selected[0];
  return {
    ...workspace,
    sources: mergeSources(workspace.sources, selected),
    doc: primary ? { ...workspace.doc, source: primary } : workspace.doc,
  };
}

function freshWorkspace(): VideoStudioWorkspace {
  return {
    app: "video-studio-local",
    version: WORKSPACE_VERSION,
    updatedAt: new Date().toISOString(),
    doc: initialDoc(),
    sources: [],
  };
}

function initialDoc(): VideoDoc {
  return {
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
}

function normalizeWorkspace(value: unknown): VideoStudioWorkspace {
  if (!value || typeof value !== "object") return freshWorkspace();
  const candidate = value as Partial<VideoStudioWorkspace>;
  const doc = normalizeDoc(candidate.doc);
  return {
    app: "video-studio-local",
    version: WORKSPACE_VERSION,
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : new Date().toISOString(),
    doc,
    sources: mergeSources(Array.isArray(candidate.sources) ? candidate.sources.map(normalizeSource).filter(isSource) : [], doc.source ? [doc.source] : []),
  };
}

function normalizeDoc(value: unknown): VideoDoc {
  const fallback = initialDoc();
  if (!value || typeof value !== "object") return fallback;
  const candidate = value as Partial<VideoDoc>;
  return {
    source: isSource(candidate.source) ? normalizeSource(candidate.source) : null,
    transcript: Array.isArray(candidate.transcript) ? candidate.transcript.map(normalizeTranscriptSegment) : [],
    words: Array.isArray(candidate.words)
      ? candidate.words.map((word) => ({ text: String(word.text ?? ""), start: safeNumber(word.start), end: safeNumber(word.end) }))
      : [],
    markers: Array.isArray(candidate.markers) ? sortMarkers(candidate.markers.map(normalizeMarker)) : [],
    clips: Array.isArray(candidate.clips) ? sortClips(candidate.clips.map((clip) => normalizeClip(clip, candidate.source?.duration))) : [],
    captions: { ...fallback.captions, ...(candidate.captions ?? {}) },
  };
}

function normalizeSource(source: unknown): LocalVideoRef {
  const candidate = source as Partial<LocalVideoRef>;
  return {
    id: typeof candidate.id === "string" && candidate.id ? candidate.id : crypto.randomUUID(),
    name: String(candidate.name ?? "video"),
    size: safeNumber(candidate.size),
    lastModified: safeNumber(candidate.lastModified),
    duration: safeNumber(candidate.duration),
    ...(typeof candidate.handleKey === "string" ? { handleKey: candidate.handleKey } : {}),
  };
}

function isSource(source: unknown): source is LocalVideoRef {
  return !!source && typeof source === "object" && typeof (source as Partial<LocalVideoRef>).name === "string";
}

function normalizeTranscriptSegment(segment: Partial<TranscriptSegment>): TranscriptSegment {
  return {
    id: typeof segment.id === "string" && segment.id ? segment.id : crypto.randomUUID(),
    start: safeNumber(segment.start),
    end: Math.max(safeNumber(segment.end), safeNumber(segment.start)),
    text: String(segment.text ?? "").trim(),
  };
}

function normalizeMarker(marker: Partial<Marker>): Marker {
  return {
    id: typeof marker.id === "string" && marker.id ? marker.id : crypto.randomUUID(),
    time: safeNumber(marker.time),
    label: String(marker.label ?? "Marker").trim() || "Marker",
    color: String(marker.color ?? DEFAULT_MARKER_COLOR),
  };
}

function normalizeClip(clip: ClipInput, duration = Number.POSITIVE_INFINITY): Clip {
  const inputIn = Math.max(0, Math.min(safeNumber(clip.in), duration));
  const inputOut = Math.max(0, Math.min(safeNumber(clip.out), duration));
  const start = Math.min(inputIn, inputOut);
  const end = Math.max(inputIn, inputOut, start + 0.1);
  return {
    id: typeof clip.id === "string" && clip.id ? clip.id : crypto.randomUUID(),
    name: String(clip.name ?? "Clip").trim() || "Clip",
    in: start,
    out: Math.min(end, duration),
    animation: normalizeClipAnimation(clip.animation),
  };
}

function defaultClipAnimation(): ClipAnimation {
  return {
    in: defaultAnimationSide("none"),
    out: defaultAnimationSide("none"),
  };
}

function defaultAnimationSide(preset: AnimationPresetId): ClipAnimationSide {
  return {
    preset,
    duration: preset === "none" ? 0.5 : 0.7,
    intensity: 1,
    direction: "left",
    blur: preset === "blur-reveal" || preset === "whip-pan" ? 18 : 0,
    color: "#ffffff",
  };
}

function normalizeClipAnimation(value: unknown): ClipAnimation {
  const candidate = value as Partial<ClipAnimation> | null | undefined;
  return {
    in: normalizeAnimationSide(candidate?.in),
    out: normalizeAnimationSide(candidate?.out),
  };
}

function normalizeAnimationSide(value: unknown): ClipAnimationSide {
  const candidate = value as Partial<ClipAnimationSide> | null | undefined;
  const presetCandidate = candidate?.preset;
  const preset: AnimationPresetId = presetCandidate && ANIMATION_PRESET_IDS.has(presetCandidate) ? presetCandidate : "none";
  const directionCandidate = candidate?.direction;
  const direction: AnimationDirection = directionCandidate && ANIMATION_DIRECTIONS.has(directionCandidate) ? directionCandidate : "left";
  const defaults = defaultAnimationSide(preset);
  return {
    preset,
    duration: clampNumber(candidate?.duration, 0.1, 4, defaults.duration),
    intensity: clampNumber(candidate?.intensity, 0, 2, defaults.intensity),
    direction,
    blur: clampNumber(candidate?.blur, 0, 40, defaults.blur),
    color: typeof candidate?.color === "string" && candidate.color.trim() ? candidate.color : defaults.color,
  };
}

function mergeSources(existing: LocalVideoRef[], next: LocalVideoRef[]): LocalVideoRef[] {
  const sources = new Map<string, LocalVideoRef>();
  for (const source of [...existing, ...next]) {
    sources.set(source.id, normalizeSource(source));
  }
  return [...sources.values()];
}

function sortMarkers(markers: Marker[]): Marker[] {
  return [...markers].sort((a, b) => a.time - b.time);
}

function sortClips(clips: Clip[]): Clip[] {
  return [...clips].sort((a, b) => a.in - b.in);
}

function safeNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function isNodeError(err: unknown): err is NodeJS.ErrnoException {
  return err instanceof Error && "code" in err;
}
