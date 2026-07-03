import type { Clip, LocalVideoRef, Marker } from "../state";

const EXPORT_VERSION = 1;
const QUICK_KEY = "video-studio-marker-clips";

export type MarkerClipSet = {
  app: "video-studio-local";
  version: number;
  source: Pick<LocalVideoRef, "name" | "size" | "lastModified" | "duration"> | null;
  exportedAt: string;
  markers: Marker[];
  clips: Clip[];
};

export function toMarkerClipSet(source: LocalVideoRef | null, markers: Marker[], clips: Clip[]): MarkerClipSet {
  return {
    app: "video-studio-local",
    version: EXPORT_VERSION,
    source: source ? { name: source.name, size: source.size, lastModified: source.lastModified, duration: source.duration } : null,
    exportedAt: new Date().toISOString(),
    markers,
    clips,
  };
}

export function downloadMarkerClipJson(set: MarkerClipSet): void {
  const blob = new Blob([JSON.stringify(set, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${(set.source?.name ?? "video").replace(/[^\w.-]+/g, "-")}-markers-clips.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function readMarkerClipJson(file: File): Promise<MarkerClipSet> {
  const parsed = JSON.parse(await file.text()) as Partial<MarkerClipSet>;
  if (parsed.app !== "video-studio-local" || parsed.version !== EXPORT_VERSION || !Array.isArray(parsed.markers) || !Array.isArray(parsed.clips)) {
    throw new Error("JSON marker/clip non valido.");
  }
  return parsed as MarkerClipSet;
}

export function pickMarkerClipJson(): Promise<MarkerClipSet | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      readMarkerClipJson(file).then(resolve, reject);
    };
    input.click();
  });
}

export function saveQuickSet(set: MarkerClipSet): void {
  localStorage.setItem(QUICK_KEY, JSON.stringify(set));
}

export function loadQuickSet(): MarkerClipSet | null {
  const raw = localStorage.getItem(QUICK_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as MarkerClipSet;
    return parsed.app === "video-studio-local" ? parsed : null;
  } catch {
    return null;
  }
}
