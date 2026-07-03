import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import {
  addClip,
  addMarker,
  addSourceRef,
  mergeSourceRefs,
  mutateWorkspace,
  readWorkspace,
  removeClip,
  removeMarker,
  saveDoc,
  updateClip,
  updateMarker,
  updateTranscriptSegment,
} from "./workspace";
import type { VideoDoc, VideoStudioWorkspace } from "./types";

const BRIDGE_PORT = Number(process.env.VIDEO_STUDIO_MCP_BRIDGE_PORT ?? 8787);
const animationSideSchema = z.object({
  preset: z.enum(["none", "fade", "slide", "zoom-pop", "zoom-drift", "blur-reveal", "whip-pan", "spin", "wipe", "glitch", "light-flash"]),
  duration: z.number().optional(),
  intensity: z.number().optional(),
  direction: z.enum(["left", "right", "up", "down"]).optional(),
  blur: z.number().optional(),
  color: z.string().optional(),
});
const clipAnimationSchema = z.object({
  in: animationSideSchema.optional(),
  out: animationSideSchema.optional(),
});

startBridge(BRIDGE_PORT);

serveStdio(() => {
  const server = new McpServer({ name: "video-studio-local", version: "0.1.0" });

  server.registerTool(
    "get_workspace",
    {
      title: "Get Video Studio Workspace",
      description: "Legge il workspace salvato con sorgente, transcript, marker, clip e sorgenti note.",
      inputSchema: z.object({}),
    },
    async () => jsonResult(await readWorkspace()),
  );

  server.registerTool(
    "replace_workspace_doc",
    {
      title: "Replace Workspace Doc",
      description: "Sostituisce il VideoDoc salvato. Non copia mai il file video.",
      inputSchema: z.object({ doc: z.unknown() }),
    },
    async ({ doc }) => jsonResult(await saveDoc(doc as VideoDoc)),
  );

  server.registerTool(
    "add_marker",
    {
      title: "Add Marker",
      description: "Aggiunge un marker alla timeline.",
      inputSchema: z.object({
        time: z.number(),
        label: z.string().optional(),
        color: z.string().optional(),
      }),
    },
    async (input) => jsonResult(await mutateWorkspace((workspace) => addMarker(workspace, input))),
  );

  server.registerTool(
    "update_marker",
    {
      title: "Update Marker",
      description: "Aggiorna tempo, etichetta o colore di un marker esistente.",
      inputSchema: z.object({
        id: z.string(),
        time: z.number().optional(),
        label: z.string().optional(),
        color: z.string().optional(),
      }),
    },
    async ({ id, ...patch }) => jsonResult(await mutateWorkspace((workspace) => updateMarker(workspace, id, patch))),
  );

  server.registerTool(
    "remove_marker",
    {
      title: "Remove Marker",
      description: "Rimuove un marker dalla timeline.",
      inputSchema: z.object({ id: z.string() }),
    },
    async ({ id }) => jsonResult(await mutateWorkspace((workspace) => removeMarker(workspace, id))),
  );

  server.registerTool(
    "add_clip",
    {
      title: "Add Clip",
      description: "Aggiunge una clip con in/out normalizzati sulla durata sorgente.",
      inputSchema: z.object({
        start: z.number(),
        end: z.number(),
        name: z.string().optional(),
        animation: clipAnimationSchema.optional(),
      }),
    },
    async (input) => jsonResult(await mutateWorkspace((workspace) => addClip(workspace, input))),
  );

  server.registerTool(
    "update_clip",
    {
      title: "Update Clip",
      description: "Aggiorna nome, ingresso o uscita di una clip.",
      inputSchema: z.object({
        id: z.string(),
        name: z.string().optional(),
        in: z.number().optional(),
        out: z.number().optional(),
        animation: clipAnimationSchema.optional(),
      }),
    },
    async ({ id, ...patch }) => jsonResult(await mutateWorkspace((workspace) => updateClip(workspace, id, patch))),
  );

  server.registerTool(
    "remove_clip",
    {
      title: "Remove Clip",
      description: "Rimuove una clip salvata.",
      inputSchema: z.object({ id: z.string() }),
    },
    async ({ id }) => jsonResult(await mutateWorkspace((workspace) => removeClip(workspace, id))),
  );

  server.registerTool(
    "update_transcript_segment",
    {
      title: "Update Transcript Segment",
      description: "Modifica testo o timing di un segmento transcript.",
      inputSchema: z.object({
        id: z.string(),
        start: z.number().optional(),
        end: z.number().optional(),
        text: z.string().optional(),
      }),
    },
    async ({ id, ...patch }) => jsonResult(await mutateWorkspace((workspace) => updateTranscriptSegment(workspace, id, patch))),
  );

  server.registerTool(
    "add_source_ref",
    {
      title: "Add Source Reference",
      description: "Registra una sorgente video leggera senza importare il file.",
      inputSchema: z.object({
        id: z.string().optional(),
        name: z.string(),
        size: z.number(),
        lastModified: z.number(),
        duration: z.number(),
        handleKey: z.string().optional(),
      }),
    },
    async (source) =>
      jsonResult(
        await mutateWorkspace((workspace) =>
          addSourceRef(workspace, {
            ...source,
            id: source.id ?? crypto.randomUUID(),
          }),
        ),
      ),
  );

  server.registerTool(
    "merge_source_refs",
    {
      title: "Merge Source References",
      description: "Fonde più riferimenti sorgente già noti e opzionalmente imposta una sorgente primaria.",
      inputSchema: z.object({
        sourceIds: z.array(z.string()).min(1),
        primarySourceId: z.string().optional(),
      }),
    },
    async ({ sourceIds, primarySourceId }) => jsonResult(await mutateWorkspace((workspace) => mergeSourceRefs(workspace, sourceIds, primarySourceId))),
  );

  return server;
});

function startBridge(port: number): void {
  const server = createServer((request, response) => {
    void handleBridgeRequest(request, response).catch((err) => {
      writeJson(response, 500, { error: err instanceof Error ? err.message : "Bridge MCP non riuscito." });
    });
  });

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(`Video Studio MCP bridge: porta ${port} gia in uso, continuo solo con stdio.`);
      return;
    }
    console.error(`Video Studio MCP bridge: ${err.message}`);
  });

  server.listen(port, "127.0.0.1", () => {
    console.error(`Video Studio MCP bridge: http://127.0.0.1:${port}`);
  });
}

async function handleBridgeRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
  setCors(response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  if (request.method === "GET" && url.pathname === "/health") {
    writeJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "GET" && url.pathname === "/workspace") {
    writeJson(response, 200, await readWorkspace());
    return;
  }

  if ((request.method === "POST" || request.method === "PUT") && url.pathname === "/workspace") {
    const body = await readJsonBody(request);
    const doc = typeof body === "object" && body && "doc" in body ? (body as { doc: unknown }).doc : body;
    writeJson(response, 200, await saveDoc(doc as VideoDoc));
    return;
  }

  writeJson(response, 404, { error: "Endpoint bridge MCP non trovato." });
}

function jsonResult(workspace: VideoStudioWorkspace) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(workspace, null, 2) }],
    structuredContent: workspace,
  };
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "null");
}

function writeJson(response: ServerResponse, status: number, value: unknown): void {
  setCors(response);
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(`${JSON.stringify(value, null, 2)}\n`);
}

function setCors(response: ServerResponse): void {
  response.setHeader("access-control-allow-origin", "*");
  response.setHeader("access-control-allow-methods", "GET,POST,PUT,OPTIONS");
  response.setHeader("access-control-allow-headers", "content-type");
}
