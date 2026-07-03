import type { LocalVideoRef, VideoDoc } from "../state";

type LocalFileHandle = {
  name: string;
  getFile(): Promise<File>;
  queryPermission?: (descriptor?: { mode?: "read" }) => Promise<PermissionState>;
  requestPermission?: (descriptor?: { mode?: "read" }) => Promise<PermissionState>;
};

declare global {
  interface Window {
    showOpenFilePicker?: (options?: {
      multiple?: boolean;
      types?: Array<{ description: string; accept: Record<string, string[]> }>;
    }) => Promise<LocalFileHandle[]>;
  }
}

const DB_NAME = "video-studio-local";
const VERSION = 1;
const HANDLE_STORE = "fileHandles";
const WORKING_KEY = "video-working";

export type OpenedVideo = {
  file: File;
  url: string;
  ref: LocalVideoRef;
};

export async function openLocalVideo(): Promise<OpenedVideo | null> {
  if (window.showOpenFilePicker) {
    const [handle] = await window.showOpenFilePicker({
      multiple: false,
      types: [{ description: "Video", accept: { "video/*": [".mp4", ".mov", ".m4v", ".webm", ".mkv"] } }],
    });
    if (!handle) return null;
    const file = await handle.getFile();
    const handleKey = crypto.randomUUID();
    await saveHandle(handleKey, handle);
    return openedFromFile(file, handleKey);
  }

  const file = await pickFile();
  return file ? openedFromFile(file) : null;
}

export async function restoreLocalVideo(ref: LocalVideoRef): Promise<OpenedVideo | null> {
  if (!ref.handleKey) return null;
  const handle = await getHandle(ref.handleKey);
  if (!handle) return null;

  const permission = await ensureReadPermission(handle);
  if (!permission) return null;

  const file = await handle.getFile();
  if (file.name !== ref.name || file.size !== ref.size || file.lastModified !== ref.lastModified) return null;
  return openedFromFile(file, ref.handleKey, ref.duration);
}

export async function readVideoDuration(file: File): Promise<number> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<number>((resolve, reject) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => resolve(video.duration || 0);
      video.onerror = () => reject(new Error("Impossibile leggere la durata del video."));
      video.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function saveWorkingDoc(doc: VideoDoc): Promise<void> {
  localStorage.setItem(WORKING_KEY, JSON.stringify(doc));
}

export function loadWorkingDoc(): VideoDoc | null {
  const raw = localStorage.getItem(WORKING_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as VideoDoc;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

async function openedFromFile(file: File, handleKey?: string, knownDuration?: number): Promise<OpenedVideo> {
  const duration = knownDuration ?? (await readVideoDuration(file));
  return {
    file,
    url: URL.createObjectURL(file),
    ref: {
      id: crypto.randomUUID(),
      name: file.name,
      size: file.size,
      lastModified: file.lastModified,
      duration,
      handleKey,
    },
  };
}

function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "video/*,.mp4,.mov,.m4v,.webm,.mkv";
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

async function ensureReadPermission(handle: LocalFileHandle): Promise<boolean> {
  if (!handle.queryPermission || !handle.requestPermission) return true;
  const current = await handle.queryPermission({ mode: "read" });
  if (current === "granted") return true;
  return (await handle.requestPermission({ mode: "read" })) === "granted";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE)) db.createObjectStore(HANDLE_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveHandle(key: string, handle: LocalFileHandle): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const req = db.transaction(HANDLE_STORE, "readwrite").objectStore(HANDLE_STORE).put(handle, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function getHandle(key: string): Promise<LocalFileHandle | null> {
  const db = await openDb();
  try {
    return await new Promise<LocalFileHandle | null>((resolve, reject) => {
      const req = db.transaction(HANDLE_STORE, "readonly").objectStore(HANDLE_STORE).get(key);
      req.onsuccess = () => resolve((req.result as LocalFileHandle | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
