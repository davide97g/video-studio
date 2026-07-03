import { MCPServer, text } from "mcp-use/server";
import { z } from "zod";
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

const PORT = Number(process.env.MCP_USE_PORT ?? 8790);
const BASE_URL = process.env.MCP_USE_BASE_URL ?? `http://localhost:${PORT}`;

const server = new MCPServer({
  name: "video-studio-local",
  version: "0.1.0",
  description: "Dev inspector MCP per Video Studio Local.",
  baseUrl: BASE_URL,
});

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

server.tool(
  {
    name: "get_workspace",
    description: "Legge il workspace salvato con sorgente, transcript, marker, clip e sorgenti note.",
    schema: z.object({}),
  },
  async () => workspaceText(await readWorkspace()),
);

server.tool(
  {
    name: "replace_workspace_doc",
    description: "Sostituisce il VideoDoc salvato. Non copia mai il file video.",
    schema: z.object({ doc: z.unknown() }),
  },
  async ({ doc }) => workspaceText(await saveDoc(doc as VideoDoc)),
);

server.tool(
  {
    name: "add_marker",
    description: "Aggiunge un marker alla timeline.",
    schema: z.object({
      time: z.number(),
      label: z.string().optional(),
      color: z.string().optional(),
    }),
  },
  async (input) => workspaceText(await mutateWorkspace((workspace) => addMarker(workspace, input))),
);

server.tool(
  {
    name: "update_marker",
    description: "Aggiorna tempo, etichetta o colore di un marker esistente.",
    schema: z.object({
      id: z.string(),
      time: z.number().optional(),
      label: z.string().optional(),
      color: z.string().optional(),
    }),
  },
  async ({ id, ...patch }) => workspaceText(await mutateWorkspace((workspace) => updateMarker(workspace, id, patch))),
);

server.tool(
  {
    name: "remove_marker",
    description: "Rimuove un marker dalla timeline.",
    schema: z.object({ id: z.string() }),
  },
  async ({ id }) => workspaceText(await mutateWorkspace((workspace) => removeMarker(workspace, id))),
);

server.tool(
  {
    name: "add_clip",
    description: "Aggiunge una clip con in/out normalizzati sulla durata sorgente.",
    schema: z.object({
      start: z.number(),
      end: z.number(),
      name: z.string().optional(),
      animation: clipAnimationSchema.optional(),
    }),
  },
  async (input) => workspaceText(await mutateWorkspace((workspace) => addClip(workspace, input))),
);

server.tool(
  {
    name: "update_clip",
    description: "Aggiorna nome, ingresso o uscita di una clip.",
    schema: z.object({
      id: z.string(),
      name: z.string().optional(),
      in: z.number().optional(),
      out: z.number().optional(),
      animation: clipAnimationSchema.optional(),
    }),
  },
  async ({ id, ...patch }) => workspaceText(await mutateWorkspace((workspace) => updateClip(workspace, id, patch))),
);

server.tool(
  {
    name: "remove_clip",
    description: "Rimuove una clip salvata.",
    schema: z.object({ id: z.string() }),
  },
  async ({ id }) => workspaceText(await mutateWorkspace((workspace) => removeClip(workspace, id))),
);

server.tool(
  {
    name: "update_transcript_segment",
    description: "Modifica testo o timing di un segmento transcript.",
    schema: z.object({
      id: z.string(),
      start: z.number().optional(),
      end: z.number().optional(),
      text: z.string().optional(),
    }),
  },
  async ({ id, ...patch }) => workspaceText(await mutateWorkspace((workspace) => updateTranscriptSegment(workspace, id, patch))),
);

server.tool(
  {
    name: "add_source_ref",
    description: "Registra una sorgente video leggera senza importare il file.",
    schema: z.object({
      id: z.string().optional(),
      name: z.string(),
      size: z.number(),
      lastModified: z.number(),
      duration: z.number(),
      handleKey: z.string().optional(),
    }),
  },
  async (source) =>
    workspaceText(
      await mutateWorkspace((workspace) =>
        addSourceRef(workspace, {
          ...source,
          id: source.id ?? crypto.randomUUID(),
        }),
      ),
    ),
);

server.tool(
  {
    name: "merge_source_refs",
    description: "Fonde più riferimenti sorgente già noti e opzionalmente imposta una sorgente primaria.",
    schema: z.object({
      sourceIds: z.array(z.string()).min(1),
      primarySourceId: z.string().optional(),
    }),
  },
  async ({ sourceIds, primarySourceId }) => workspaceText(await mutateWorkspace((workspace) => mergeSourceRefs(workspace, sourceIds, primarySourceId))),
);

await server.listen(PORT);

console.log(`Video Studio mcp-use: ${BASE_URL}`);
console.log(`Inspector: ${BASE_URL}/inspector`);
console.log(`MCP endpoint: ${BASE_URL}/mcp`);

function workspaceText(workspace: VideoStudioWorkspace) {
  return text(JSON.stringify(workspace, null, 2));
}
