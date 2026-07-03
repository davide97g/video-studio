import type { Clip } from "../state";

const RENDER_URL = import.meta.env.VITE_TRANSCRIBE_URL ?? "http://localhost:8010";

export async function renderClipToMp4(file: File, clip: Clip): Promise<Blob> {
  const body = new FormData();
  body.append("file", file);
  body.append("clip_json", JSON.stringify(clip));

  const response = await fetch(`${RENDER_URL}/render`, {
    method: "POST",
    body,
  });

  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(message || "Render MP4 non riuscito.");
  }

  return response.blob();
}

export function downloadMp4(blob: Blob, clipName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${clipName.replace(/[^\w.-]+/g, "-") || "clip"}-animated.mp4`;
  anchor.click();
  URL.revokeObjectURL(url);
}
