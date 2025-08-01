// app/api/mcp/configure/route.ts
import { NextRequest, NextResponse } from "next/server";
import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { getSession } from "@/lib/session"; // never throws

interface MCPServer {
  id: string;
  serverName: string;
  connectionType: "stdio" | "sse";
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
  connected: boolean;
  tools?: string[];
}

interface ConfigureRequest {
  servers: MCPServer[];
  sessionId?: string;
}

interface ConfigureResponse {
  success: boolean;
  servers: (MCPServer & { tools?: string[] })[];
}

/* ----------  STATE  ---------- */
// Map<sessionId, MultiServerMCPClient>
const mcpClients = new Map<string, MultiServerMCPClient>();

/* ----------  HELPERS  ---------- */
function buildLangChainConfig(
  servers: MCPServer[],
  session: NonNullable<Awaited<ReturnType<typeof getSession>>>
) {
  const cfg: Record<string, any> = {};
  for (const s of servers) {
    if (!s.enabled) continue;

    if (s.connectionType === "stdio") {
      if (!s.command) continue;
      const serverCfg: any = {
        transport: "stdio",
        command: s.command,
        args: s.args ?? [],
      };

      // FHIR-only env injection
      if (s.serverName.toLowerCase() === "fhir") {
        serverCfg.env = {
          ...(session?.serverUrl && { FHIR_BASE_URL: session.serverUrl }),
          ...(session?.accessToken && {
            FHIR_ACCESS_TOKEN: session.accessToken,
          }),
        };
      }
      cfg[s.serverName] = serverCfg;
    } else if (s.connectionType === "sse") {
      if (!s.url) continue;
      cfg[s.serverName] = { transport: "sse", url: s.url };
    }
  }
  return cfg;
}

/* ----------  POST  ---------- */
export async function POST(req: NextRequest) {
  try {
    const body: ConfigureRequest = await req.json();
    if (!Array.isArray(body.servers))
      return NextResponse.json(
        { success: false, error: "Invalid payload" },
        { status: 400 }
      );

    const session = await getSession(); // never throws
    const sid = body.sessionId || session?.id || "default";

    // 1. close previous client if any
    const old = mcpClients.get(sid);
    if (old) {
      try {
        await old.close();
      } catch {}
      mcpClients.delete(sid);
    }

    const enabled = body.servers.filter((s) => s.enabled);
    if (!enabled.length) {
      return NextResponse.json({
        success: true,
        servers: body.servers.map((s) => ({ ...s, connected: false })),
      });
    }

    // 2. build config and create LangChain client
    const lcCfg = buildLangChainConfig(body.servers, session!);
    const client = new MultiServerMCPClient({
      mcpServers: lcCfg,
      throwOnLoadError: false, // keep client alive
      prefixToolNameWithServerName: true,
      additionalToolNamePrefix: "mcp",
      useStandardContentBlocks: true,
    });

    // 3. test reachability
    const allTools = await client.getTools();
    const results: ConfigureResponse["servers"] = [];

    for (const s of body.servers) {
      if (!s.enabled) {
        results.push({ ...s, connected: false });
        continue;
      }
      /* NEW MATCHER */
      const prefix = `mcp__${s.serverName}__`;
      const serverTools = allTools
        .filter((t) => t.name.startsWith(prefix))
        .map((t) => t.name.slice(prefix.length));
      results.push({
        ...s,
        connected: serverTools.length > 0,
        tools: serverTools,
      });
    }

    mcpClients.set(sid, client);
    return NextResponse.json({ success: true, servers: results });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { success: false, error: (e as Error).message },
      { status: 500 }
    );
  }
}

/* ----------  GET  ---------- */
export async function GET() {
  const session = await getSession();
  const sid = session?.id || "default";
  const client = mcpClients.get(sid);
  if (!client) {
    return NextResponse.json({
      success: true,
      connected: false,
      availableTools: [],
    });
  }
  try {
    const tools = await client.getTools();
    console.log("tools: ", tools);
    return NextResponse.json({
      success: true,
      connected: tools.length > 0,
      availableTools: tools.map((t) => ({
        name: t.name,
        description: t.description,
      })),
    });
  } catch {
    return NextResponse.json({
      success: true,
      connected: false,
      availableTools: [],
    });
  }
}

/* ----------  DELETE  ---------- */
export async function DELETE() {
  const session = await getSession();
  const sid = session?.id || "default";
  const client = mcpClients.get(sid);
  if (client) {
    await client.close().catch(() => {});
    mcpClients.delete(sid);
  }
  return NextResponse.json({ success: true, message: "Disconnected" });
}

/* ----------  UTILS  ---------- */
export async function getMcpClient(
  sessionId?: string
): Promise<MultiServerMCPClient | null> {
  const session = await getSession();
  const sid = sessionId || session?.id || "default";
  return mcpClients.get(sid) || null;
}

export async function closeAllMcpClients() {
  await Promise.all(
    Array.from(mcpClients.values()).map((c) => c.close().catch(() => {}))
  );
  mcpClients.clear();
}
