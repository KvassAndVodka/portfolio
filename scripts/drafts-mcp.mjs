#!/usr/bin/env node
// Local MCP stdio server for creating/updating DRAFT notes and projects, uploading media, and listing recent posts.
// Env: PORTFOLIO_URL (e.g. https://portfolio.jmraut.dev), DRAFTS_API_TOKEN,
// UPLOAD_ROOTS (colon-separated folders upload_media may read; defaults to HOME or cwd).
// shortcut: hand-rolled JSON-RPC over stdio (tools only, no SDK); switch to @modelcontextprotocol/sdk if we need resources or prompts.
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";

const baseUrl = (process.env.PORTFOLIO_URL || "").replace(/\/$/, "");
const token = process.env.DRAFTS_API_TOKEN || "";
const uploadRoots = (process.env.UPLOAD_ROOTS || process.env.HOME || process.cwd()).split(":").filter(Boolean);

const tools = [
  {
    name: "create_draft",
    description:
      "Create or update a DRAFT note on the portfolio. It never publishes; review and publish it in /admin. Fails with 409 if a non-draft post already uses that slug.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", maxLength: 120 },
        summary: { type: "string", maxLength: 300, description: "One or two sentences for the notes list." },
        content: { type: "string", maxLength: 50000, description: "MDX body. No JS expressions." },
        slug: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", description: "Optional. Derived from the title when omitted." },
        category: { type: "string", maxLength: 60, description: "Optional category, e.g. engineering." },
        tags: { type: "array", maxItems: 12, items: { type: "string", maxLength: 40 }, description: "Optional tags." },
      },
      required: ["title", "summary", "content"],
    },
  },
  {
    name: "create_project_draft",
    description:
      "Create or update a PROJECT draft (a case study) on the portfolio. It never publishes; review and publish it in /admin.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", maxLength: 120 },
        summary: { type: "string", maxLength: 300, description: "One or two sentences for lists and link previews." },
        content: { type: "string", maxLength: 50000, description: "MDX body: the problem, the decisions, the tradeoffs, the outcome." },
        slug: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", description: "Optional. Derived from the title when omitted." },
        category: { type: "string", maxLength: 60, description: "e.g. Web Platform" },
        tags: { type: "array", maxItems: 12, items: { type: "string", maxLength: 40 }, description: "Optional tags." },
        techStack: { type: "array", maxItems: 24, items: { type: "string", maxLength: 40 } },
        outcome: { type: "string", maxLength: 200, description: "One line for the project card: what changed." },
        githubUrl: { type: "string", maxLength: 500, description: "Source repository (admin: Source). https:// only." },
        projectUrl: { type: "string", maxLength: 500, description: "Any other link, such as docs or a write-up. https:// only." },
        demoUrl: { type: "string", maxLength: 500, description: "The live site or demo (admin: Live demo). https:// only." },
      },
      required: ["title", "summary", "content"],
    },
  },
  {
    name: "upload_media",
    description:
      'Add one image or clip (PNG, JPG, WebP, GIF, MP4 or WebM, up to 10 MB) to the portfolio media library and return its URL. Use the URL in a draft as ![alt](url "caption").',
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "Local file path inside UPLOAD_ROOTS." } },
      required: ["path"],
    },
  },
  {
    name: "list_recent_posts",
    description: "List the 12 most recent note titles, slugs and statuses.",
    inputSchema: { type: "object", properties: {} },
  },
];

async function callPortfolio(method, body, route = "/api/drafts") {
  if (!baseUrl || !token) throw new Error("PORTFOLIO_URL and DRAFTS_API_TOKEN must be set.");
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Portfolio returned ${res.status}: ${text.slice(0, 300)}`);
  return text;
}

async function uploadMedia(file) {
  if (!baseUrl || !token) throw new Error("PORTFOLIO_URL and DRAFTS_API_TOKEN must be set.");
  // realpath first, so a symlink or "../" cannot reach outside the allowed folders.
  const real = await realpath(String(file ?? ""));
  if (!uploadRoots.some((root) => real.startsWith(path.resolve(root) + path.sep))) {
    throw new Error(`Only files under ${uploadRoots.join(" or ")} can be uploaded.`);
  }
  const form = new FormData();
  form.append("file", new Blob([await readFile(real)]), path.basename(real));
  const res = await fetch(`${baseUrl}/api/drafts/media`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: form,
    signal: AbortSignal.timeout(120_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Portfolio returned ${res.status}: ${text.slice(0, 300)}`);
  return text;
}

async function callTool(name, args = {}) {
  if (!tools.some((tool) => tool.name === name)) throw new Error(`Unknown tool: ${name}`);
  if (name === "create_draft") return callPortfolio("POST", { ...args, type: "BLOG" });
  if (name === "create_project_draft") return callPortfolio("POST", { ...args, type: "PROJECT" });
  if (name === "list_recent_posts") return callPortfolio("GET");
  return uploadMedia(args.path);
}

async function handle(msg) {
  switch (msg.method) {
    case "initialize":
      return {
        protocolVersion: msg.params?.protocolVersion ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "portfolio-drafts", version: "1.0.0" },
      };
    case "ping":
      return {};
    case "tools/list":
      return { tools };
    case "tools/call":
      try {
        const text = await callTool(msg.params?.name, msg.params?.arguments);
        return { content: [{ type: "text", text }] };
      } catch (error) {
        return { content: [{ type: "text", text: String(error.message ?? error) }], isError: true };
      }
    default:
      throw Object.assign(new Error(`Method not found: ${msg.method}`), { code: -32601 });
  }
}

function send(message) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  createInterface({ input: process.stdin }).on("line", async (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return send({ id: null, error: { code: -32700, message: "Parse error" } });
    }
    if (msg.id === undefined) return;
    try {
      send({ id: msg.id, result: await handle(msg) });
    } catch (error) {
      send({ id: msg.id, error: { code: error.code ?? -32603, message: String(error.message ?? error) } });
    }
  });
}
