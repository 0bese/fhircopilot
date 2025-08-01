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
        const events = app.streamEvents(
          {
            messages: [...history, { role: "user", content: message }],
            patientContext: {
              id: session.patientId,
              patientData: session.patientData,
            },
            sessionId: currentSessionId,
          },
          { version: "v2" }
        );

        for await (const event of events) {
          // We only care about chat-model deltas
          if (
            event.event === "on_chat_model_stream" &&
            event.data?.chunk?.content
          ) {
            const text = event.data.chunk.content;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ text })}\n\n`)
            );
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
