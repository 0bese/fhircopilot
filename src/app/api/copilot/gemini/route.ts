import { NextRequest, NextResponse } from "next/server";
import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { SupervisorGraph } from "@/lib/agents/supervisor-agent";
import { FHIRToolsManager } from "@/lib/tools/fhir-tools";
import { v4 as uuidv4 } from "uuid";
import { getSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  let mcpClient: MultiServerMCPClient | null = null;

  try {
    const { message, sessionId } = await request.json();
    console.log("Received message:", message);

    const session = await getSession();

    console.log("session", session);

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Generate session ID if not provided
    const currentSessionId = sessionId || uuidv4();
    console.log("Session ID:", currentSessionId);

    // Initialize MCP client
    console.log("Initializing MCP client...");
    mcpClient = new MultiServerMCPClient({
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
            FHIR_BASE_URL: session.serverUrl as string,
            FHIR_ACCESS_TOKEN: session.accessToken as string,
          },
        },
      },
    });
    console.log("MCP client initialized successfully");

    // Initialize tools manager
    console.log("Initializing tools manager...");
    const toolsManager = new FHIRToolsManager(mcpClient);

    await toolsManager.initializeTools();
    console.log("Tools manager initialized successfully");

    // Initialize and compile graph
    const supervisorGraph = new SupervisorGraph(toolsManager);

    const app = supervisorGraph.compile();
    console.log("Graph compiled successfully");

    console.log("Processing through graph...");
    const result = await app.invoke({
      messages: [{ role: "user", content: message }],
      patientContext: {
        id: session.patientId,
        patientData: session.patientData,
      },
    });
    console.log("Graph processing completed");
    console.log("Result message:", result);

    // Get the final response
    const finalMessage = result.messages[result.messages.length - 1];
    console.log("Final message:", finalMessage);

    return NextResponse.json({
      success: true,
      message: finalMessage.content,
      sessionId: currentSessionId,
      context: result.context,
    });
  } catch (error) {
    console.error("Error in copilot route:", error);

    // More detailed error logging
    if (error instanceof Error) {
      console.error("Error name:", error.name);
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }

    // Return more specific error information in development
    const isDevelopment = process.env.NODE_ENV === "development";

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
        details: undefined,
      },
      { status: 500 }
    );
  } finally {
    // Clean up MCP client connection
    if (mcpClient) {
      try {
        console.log("Closing MCP client...");
        await mcpClient.close();
        console.log("MCP client closed successfully");
      } catch (disconnectError) {
        console.error("Error disconnecting MCP client:", disconnectError);
      }
    }
  }
}
