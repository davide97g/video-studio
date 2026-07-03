import type { VideoDoc } from "../state";

const MCP_BRIDGE_URL = import.meta.env.VITE_MCP_BRIDGE_URL ?? "http://127.0.0.1:8787";
const REQUEST_TIMEOUT_MS = 900;

export type McpWorkspaceSnapshot = {
  app: "video-studio-local";
  version: 1;
  updatedAt: string;
  doc: VideoDoc;
};

export async function pushMcpWorkspaceDoc(doc: VideoDoc): Promise<McpWorkspaceSnapshot | null> {
  return requestWorkspace("POST", doc);
}

export async function pullMcpWorkspaceDoc(): Promise<McpWorkspaceSnapshot | null> {
  return requestWorkspace("GET");
}

async function requestWorkspace(method: "GET" | "POST", doc?: VideoDoc): Promise<McpWorkspaceSnapshot | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${MCP_BRIDGE_URL}/workspace`, {
      method,
      headers: method === "POST" ? { "content-type": "application/json" } : undefined,
      body: method === "POST" ? JSON.stringify({ doc }) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) return null;
    const parsed = (await response.json()) as McpWorkspaceSnapshot;
    return parsed?.app === "video-studio-local" ? parsed : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}
