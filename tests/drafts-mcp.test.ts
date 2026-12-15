import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";

function startMockServer() {
  const seen: Array<{ method?: string; url?: string; auth?: string; body?: Record<string, unknown> }> = [];
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks).toString("utf8");
    const contentType = req.headers["content-type"] || "";
    const body = contentType.includes("application/json") && raw ? (JSON.parse(raw) as Record<string, unknown>) : undefined;
    seen.push({ method: req.method, url: req.url, auth: req.headers.authorization, body });

    res.writeHead(200, { "content-type": "application/json" });
    if (req.url === "/api/drafts/media") {
      res.end(JSON.stringify({ success: true, id: "m1", url: "/api/media/m1" }));
    } else if (req.method === "GET") {
      res.end(JSON.stringify({ posts: [{ title: "Recent", slug: "recent", status: "DRAFT" }] }));
    } else {
      res.end(JSON.stringify({ success: true, slug: "test-slug" }));
    }
  });

  return new Promise<{ server: http.Server; port: number; seen: typeof seen }>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: typeof addr === "object" && addr ? addr.port : 0, seen });
    });
  });
}

test("drafts-mcp exposes only the 4 draft tools and calls /api/drafts", async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "drafts-mcp-"));
  const uploadFile = path.join(tmpDir, "photo.png");
  await fs.writeFile(uploadFile, "fake-png");
  const outsideFile = path.join(os.tmpdir(), `outside-${Date.now()}.png`);
  await fs.writeFile(outsideFile, "outside");

  const { server, port, seen } = await startMockServer();
  const child = spawn("node", ["scripts/drafts-mcp.mjs"], {
    env: {
      ...process.env,
      PORTFOLIO_URL: `http://127.0.0.1:${port}`,
      DRAFTS_API_TOKEN: "test-token",
      UPLOAD_ROOTS: tmpDir,
    },
    stdio: ["pipe", "pipe", "pipe"],
  });

  const rl = createInterface({ input: child.stdout });
  const pending = new Map<number, (value: Record<string, unknown>) => void>();
  rl.on("line", (line) => {
    const msg = JSON.parse(line) as { id?: number } & Record<string, unknown>;
    if (msg.id !== undefined) pending.get(msg.id)?.(msg);
  });

  let nextId = 1;
  const rpc = (method: string, params?: Record<string, unknown>) =>
    new Promise<Record<string, unknown>>((resolve) => {
      const id = nextId++;
      pending.set(id, resolve);
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    });

  try {
    const init = await rpc("initialize");
    assert.equal((init.result as { serverInfo: { name: string } }).serverInfo.name, "portfolio-drafts");

    const list = await rpc("tools/list");
    const toolNames = (list.result as { tools: Array<{ name: string }> }).tools.map((t) => t.name);
    assert.deepEqual(toolNames, ["create_draft", "create_project_draft", "upload_media", "list_recent_posts"]);

    await rpc("tools/call", {
      name: "create_project_draft",
      arguments: { title: "Postcard from the Map", summary: "A map.", content: "Body", techStack: ["Next.js"] },
    });
    assert.equal(seen[0].url, "/api/drafts");
    assert.equal(seen[0].auth, "Bearer test-token");
    assert.equal(seen[0].body?.type, "PROJECT");
    assert.deepEqual(seen[0].body?.techStack, ["Next.js"]);

    await rpc("tools/call", { name: "list_recent_posts", arguments: {} });
    assert.equal(seen[1].method, "GET");

    const okUpload = await rpc("tools/call", { name: "upload_media", arguments: { path: uploadFile } });
    assert.equal((okUpload.result as { isError?: boolean }).isError, undefined);
    assert.equal(seen[2].url, "/api/drafts/media");

    const blockedUpload = await rpc("tools/call", { name: "upload_media", arguments: { path: outsideFile } });
    assert.equal((blockedUpload.result as { isError?: boolean }).isError, true);
  } finally {
    child.kill();
    rl.close();
    server.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
    await fs.rm(outsideFile, { force: true });
  }
});
