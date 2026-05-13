import { spawn } from "node:child_process";
import path from "node:path";
import Database from "better-sqlite3";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { AgentEventMesh } from "@turbotrader/event-mesh";
import { MemBrain } from "@turbotrader/cache";

const mesh = new AgentEventMesh();
const cache = new MemBrain();

const server = new McpServer({
  name: "turbotrader-agent-terminal",
  version: "0.1.0"
});

function allowedEndpoints(): Set<string> {
  return new Set(
    (process.env.MCP_ALLOWED_ENDPOINTS ?? "perplexity,localdb,redis")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

function assertEndpointAllowed(name: string): void {
  if (!allowedEndpoints().has(name)) {
    throw new Error(`MCP_ENDPOINT_DENIED:${name}`);
  }
}

function codeAllowlist(): Set<string> {
  return new Set(
    (process.env.MCP_CODE_ALLOWLIST ?? "scripts/healthcheck.ts")
      .split(",")
      .map((item) => path.normalize(item.trim()))
      .filter(Boolean)
  );
}

function assertCodePathAllowed(scriptPath: string): string {
  const normalized = path.normalize(scriptPath);

  if (!codeAllowlist().has(normalized)) {
    throw new Error(`MCP_CODE_PATH_DENIED:${normalized}`);
  }

  return normalized;
}

server.tool(
  "mesh.dispatch",
  {
    ticker: z.string().optional(),
    timeframe: z.string().optional(),
    prompt: z.string(),
    context: z.record(z.string(), z.unknown()).optional()
  },
  async (input) => {
    const result = await mesh.dispatch(input);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2)
        }
      ]
    };
  }
);

server.tool(
  "mesh.read_state",
  {
    runId: z.string()
  },
  async ({ runId }) => {
    const state = await mesh.readState(runId);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(state, null, 2)
        }
      ]
    };
  }
);

server.tool(
  "mesh.write_state",
  {
    key: z.string(),
    value: z.record(z.string(), z.unknown()),
    ttlSeconds: z.number().int().positive().optional()
  },
  async ({ key, value, ttlSeconds }) => {
    assertEndpointAllowed("redis");
    await cache.writeJson(key, value, ttlSeconds);

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ ok: true, key }, null, 2)
        }
      ]
    };
  }
);

server.tool(
  "localdb.readonly_query",
  {
    sql: z.string()
  },
  async ({ sql }) => {
    assertEndpointAllowed("localdb");

    const normalized = sql.trim().toLowerCase();

    if (!normalized.startsWith("select")) {
      throw new Error("LOCALDB_READONLY_VIOLATION");
    }

    if (/(insert|update|delete|drop|alter|create|attach|detach|pragma|vacuum)\b/i.test(sql)) {
      throw new Error("LOCALDB_MUTATION_KEYWORD_DENIED");
    }

    const dbPath = process.env.LOCAL_DB_PATH ?? "./data/turbotrader.sqlite";
    const db = new Database(dbPath, { readonly: true, fileMustExist: true });

    try {
      const rows = db.prepare(sql).all();

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(rows, null, 2)
          }
        ]
      };
    } finally {
      db.close();
    }
  }
);

server.tool(
  "rag.validate",
  {
    claim: z.string(),
    ticker: z.string().optional(),
    maxSources: z.number().int().min(1).max(10).default(5)
  },
  async ({ claim, ticker, maxSources }) => {
    assertEndpointAllowed("perplexity");

    if (process.env.PERPLEXITY_MCP_ENABLED !== "true") {
      throw new Error("PERPLEXITY_MCP_DISABLED");
    }

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              status: "RAG_VALIDATION_DELEGATED",
              target: "perplexity-rag",
              claim,
              ticker,
              maxSources,
              note: "Claude Code should route this request to the configured `perplexity-rag` MCP server."
            },
            null,
            2
          )
        }
      ]
    };
  }
);

server.tool(
  "code.run_allowlisted",
  {
    scriptPath: z.string(),
    args: z.array(z.string()).default([])
  },
  async ({ scriptPath, args }) => {
    const safeScriptPath = assertCodePathAllowed(scriptPath);

    const result = await new Promise<{ code: number | null; stdout: string; stderr: string }>(
      (resolve) => {
        const child = spawn("pnpm", ["tsx", safeScriptPath, ...args], {
          cwd: process.cwd(),
          env: process.env,
          shell: false
        });

        let stdout = "";
        let stderr = "";

        child.stdout.on("data", (chunk) => {
          stdout += chunk.toString();
        });

        child.stderr.on("data", (chunk) => {
          stderr += chunk.toString();
        });

        child.on("close", (code) => {
          resolve({ code, stdout, stderr });
        });
      }
    );

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2)
        }
      ]
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);

