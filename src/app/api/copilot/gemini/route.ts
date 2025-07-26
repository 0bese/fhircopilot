import { NextRequest, NextResponse } from "next/server";
import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { SupervisorGraph } from "@/lib/agents/supervisor-agent";
import { FHIRToolsManager } from "@/lib/tools/fhir-tools";
import { v4 as uuidv4 } from "uuid";
import { getSession } from "@/lib/session";

// In-memory storage for supervisor instances per session
// In production, you might want to use Redis or another persistent store
const supervisorInstances = new Map<string, SupervisorGraph>();

export async function POST(request: NextRequest) {
  let mcpClient: MultiServerMCPClient | null = null;

  try {
    const { message, sessionId, history, action } = await request.json();
    console.log("Received request:", { message, sessionId, action });

    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Generate session ID if not provided
    const currentSessionId = sessionId || uuidv4();
    console.log("Session ID:", currentSessionId);

    // Initialize or get existing supervisor for this session
    let supervisorGraph = supervisorInstances.get(currentSessionId);

    if (!supervisorGraph) {
      console.log(
        "Creating new supervisor instance for session:",
        currentSessionId
      );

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

      // Create supervisor graph
      supervisorGraph = new SupervisorGraph(toolsManager);
      supervisorInstances.set(currentSessionId, supervisorGraph);
      console.log("Supervisor graph created and cached");
    } else {
      console.log(
        "Using existing supervisor instance for session:",
        currentSessionId
      );
    }

    // Check if documents are available for RAG
    const hasDocuments = true;
    console.log("Documents available for RAG:", hasDocuments);

    // Compile and execute graph
    const app = await supervisorGraph.compile();
    console.log("Graph compiled successfully");

    console.log("Processing message through supervisor...");
    const result = await app.invoke({
      messages: [...(history || []), { role: "user", content: message }],
      patientContext: {
        id: session.patientId,
        patientData: session.patientData,
      },
      hasDocuments,
      sessionId: currentSessionId,
    });
    console.log("full_results: ", result);
    console.log("Graph processing completed");

    // Get the final response
    const finalMessage = result.messages[result.messages.length - 1];
    console.log(
      "Final message:",
      finalMessage?.content?.substring(0, 200) + "..."
    );

    // Enhance response with document context if RAG was used
    let enhancedResponse = finalMessage.content;

    return NextResponse.json({
      success: true,
      message: enhancedResponse,
      sessionId: currentSessionId,
      context: result.context,
      hasDocuments,
    });
  } catch (error) {
    console.error("Error in copilot route:", error);

    // More detailed error logging
    if (error instanceof Error) {
      console.error("Error name:", error.name);
      console.error("Error message:", error.message);
      console.error("Error stack:", error.stack);
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
        details: process.env.NODE_ENV === "development" ? error : undefined,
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
