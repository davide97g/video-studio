import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import type { VideoStudioWorkspace } from "./types";

const tempDir = await mkdtemp(join(tmpdir(), "video-studio-mcp-"));
const workspacePath = join(tempDir, "workspace.json");

const client = new Client({ name: "video-studio-mcp-smoke", version: "0.1.0" });
const transport = new StdioClientTransport({
  command: "bun",
  args: ["run", "mcp/server.ts"],
  env: childEnv({
    VIDEO_STUDIO_WORKSPACE: workspacePath,
    VIDEO_STUDIO_MCP_BRIDGE_PORT: "0",
  }),
});

try {
  await client.connect(transport);

  const tools = await client.listTools();
  assert(tools.tools.some((tool) => tool.name === "get_workspace"), "get_workspace tool mancante");
  assert(tools.tools.some((tool) => tool.name === "add_marker"), "add_marker tool mancante");
  assert(tools.tools.some((tool) => tool.name === "add_clip"), "add_clip tool mancante");

  await client.callTool({
    name: "add_marker",
    arguments: { time: 12.5, label: "Smoke marker" },
  });
  await client.callTool({
    name: "add_clip",
    arguments: { start: 10, end: 15, name: "Smoke clip" },
  });

  const workspace = JSON.parse(await readFile(workspacePath, "utf8")) as VideoStudioWorkspace;
  assert(workspace.doc.markers.some((marker) => marker.label === "Smoke marker"), "marker non scritto");
  assert(workspace.doc.clips.some((clip) => clip.name === "Smoke clip"), "clip non scritta");

  console.log("MCP smoke test passato");
} finally {
  await client.close();
  await rm(tempDir, { recursive: true, force: true });
}

function childEnv(extra: Record<string, string>): Record<string, string> {
  const base = Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string");
  return Object.fromEntries([...base, ...Object.entries(extra)]);
}

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
