// app/api/copilot/gemini/route.ts
import { NextRequest } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getSession } from "@/lib/session";
import { getMcpClient } from "@/lib/services/mcp-service";
import { SupervisorGraph } from "@/lib/agents/supervisor-agent";
import { FHIRToolsManager } from "@/lib/tools/fhir-tools";

const encoder = new TextEncoder();

// In-memory cache – replace with Redis in prod
const supervisorInstances = new Map<string, SupervisorGraph>();

export async function POST(req: NextRequest) {
  const { message, sessionId, history = [] } = await req.json();

  const session = await getSession();
  if (!session) {
    return new Response("Not authenticated", { status: 401 });
  }

  const currentSessionId = sessionId || uuidv4();

  // ---------- 1. Get or create supervisor instance ----------
  let supervisorGraph = supervisorInstances.get(currentSessionId);
  if (!supervisorGraph) {
    const mcpClient = await getMcpClient(currentSessionId);
    const toolsManager = new FHIRToolsManager(mcpClient);
    await toolsManager.initializeTools();
    supervisorGraph = new SupervisorGraph(toolsManager);
    supervisorInstances.set(currentSessionId, supervisorGraph);
  }

  // ---------- 2. Compile graph ----------
  const app = await supervisorGraph.compile();

  // ---------- 3. Create SSE stream ----------
  const stream = new ReadableStream({
    async start(controller) {
      try {
        // 3-a. Stream graph events
        const stream = await app.stream(
          {
            messages: [...history, { role: "user", content: message }],
            patientContext: {
              id: session.patientId,
              patientData: session.patientData,
            },
            sessionId: currentSessionId,
          },
          { streamMode: "messages" }
        );

        for await (const chunk of stream) {
          console.log("Processing chunk: ", chunk);

          // Extract the actual message from the chunk array
          const message = Array.isArray(chunk) ? chunk[0] : chunk;

          // Only process AIMessageChunk or AIMessage from the main supervisor agent
          // Filter out tool messages, transfers, and intermediate agent responses
          if (message && message.content && message.content.trim() !== "") {
            // Check if this is from the supervisor agent (final response to user)
            const chunkMetadata = Array.isArray(chunk) ? chunk[1] : {};
            const isFromSupervisor =
              chunkMetadata?.langgraph_node === "agent" &&
              chunkMetadata?.checkpoint_ns?.startsWith("supervisor:");

            // Also check if it's a final response (not a tool call or transfer)
            const isUserFacingResponse =
              !message.tool_calls || message.tool_calls.length === 0;

            // Only send user-facing responses from the supervisor
            if (isFromSupervisor && isUserFacingResponse) {
              console.log("Sending user-facing content: ", message.content);

              // Send in the format your frontend expects: { text: ... }
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    text: message.content, // Frontend expects 'text', not 'content'
                  })}\n\n`
                )
              );
            } else {
              console.log(
                "Skipping intermediate message from:",
                chunkMetadata?.langgraph_node
              );
            }
          }
        }

        // 3-b. Done
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err) {
        console.error("Stream error:", err);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ error: (err as Error).message })}\n\n`
          )
        );
        controller.close();
      }
    },
  });

  // ---------- 4. Return streaming response ----------
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
