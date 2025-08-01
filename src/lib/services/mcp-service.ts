import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { getSession } from "@/lib/session";

const mcpClients = new Map<string, MultiServerMCPClient>();

export async function getMcpClient(
  sessionId: string
): Promise<MultiServerMCPClient> {
  if (mcpClients.has(sessionId)) {
    return mcpClients.get(sessionId)!;
  }

  const session = await getSession();
  if (!session?.serverUrl || !session?.accessToken) {
    throw new Error("Not authenticated or session is missing details");
  }

  console.log("Initializing MCP client for session:", sessionId);
  const mcpClient = new MultiServerMCPClient({
    throwOnLoadError: true,
    prefixToolNameWithServerName: true,
    additionalToolNamePrefix: "mcp",
    useStandardContentBlocks: true,
    mcpServers: {
      fhir: {
        transport: "stdio",
        command: "python3",
        args: [
          "/Users/computer/Documents/Github.nosync/fhir-mcp/fhir_mcp_server.py",
        ],
        env: {
          FHIR_BASE_URL: session.serverUrl,
          FHIR_ACCESS_TOKEN: session.accessToken,
        },
      },
    },
  });

  mcpClients.set(sessionId, mcpClient);
  console.log("MCP client initialized and cached for session:", sessionId);
  return mcpClient;
}

export async function closeMcpClient(sessionId: string): Promise<void> {
  const mcpClient = mcpClients.get(sessionId);
  if (mcpClient) {
    try {
      console.log("Closing MCP client for session:", sessionId);
      await mcpClient.close();
      mcpClients.delete(sessionId);
      console.log("MCP client closed and removed for session:", sessionId);
    } catch (disconnectError) {
      console.error(
        `Error disconnecting MCP client for session ${sessionId}:`,
        disconnectError
      );
    }
  }
}

// This function can be used to clean up all clients on server shutdown.
export async function closeAllMcpClients(): Promise<void> {
  console.log("Closing all MCP clients...");
  const closePromises = Array.from(mcpClients.keys()).map((sessionId) =>
    closeMcpClient(sessionId)
  );
  await Promise.all(closePromises);
  console.log("All MCP clients closed.");
}
