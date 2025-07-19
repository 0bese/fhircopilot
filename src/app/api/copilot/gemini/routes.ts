import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { NextResponse } from "next/server";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { getSession } from "@/lib/session";
import {
  trimMessages,
  countTokensApproximately,
} from "@langchain/core/messages";
import { MemorySaver } from "@langchain/langgraph";
import { BaseMessage, HumanMessage, AIMessage } from "@langchain/core/messages";

// Define types for better TypeScript support
interface JSONSchemaProperty {
  type?: string;
  properties?: Record<string, any>;
  items?: any;
  anyOf?: any[];
  oneOf?: any[];
  allOf?: any[];
  required?: string[];
  [key: string]: any;
}

interface MCPTool {
  name: string;
  description?: string;
  schema: JSONSchemaProperty;
  func: (...args: any[]) => Promise<any>;
  responseFormat?: string;
}

// Function to convert JSON Schema to Zod schema
function jsonSchemaToZod(schema: JSONSchemaProperty): z.ZodType<any> {
  if (!schema || typeof schema !== "object") {
    return z.any();
  }

  // Handle different types
  switch (schema.type) {
    case "string":
      return z.string();
    case "number":
      return z.number();
    case "integer":
      return z.number().int();
    case "boolean":
      return z.boolean();
    case "array":
      if (schema.items) {
        return z.array(jsonSchemaToZod(schema.items));
      }
      return z.array(z.any());
    case "object":
      if (schema.properties) {
        const shape: Record<string, z.ZodType<any>> = {};
        for (const [key, value] of Object.entries(schema.properties)) {
          shape[key] = jsonSchemaToZod(value as JSONSchemaProperty);
        }
        const zodObject = z.object(shape);

        // Make fields optional if they're not in the required array
        if (schema.required && Array.isArray(schema.required)) {
          const partialShape: Record<string, z.ZodType<any>> = {};
          for (const [key, zodType] of Object.entries(shape)) {
            if (schema.required.includes(key)) {
              partialShape[key] = zodType;
            } else {
              partialShape[key] = zodType.optional();
            }
          }
          return z.object(partialShape);
        }
        return zodObject.partial();
      }
      return z.record(z.any());
    default:
      // Handle anyOf, oneOf, etc.
      if (
        schema.anyOf &&
        Array.isArray(schema.anyOf) &&
        schema.anyOf.length > 0
      ) {
        return jsonSchemaToZod(schema.anyOf[0]);
      }
      if (
        schema.oneOf &&
        Array.isArray(schema.oneOf) &&
        schema.oneOf.length > 0
      ) {
        return jsonSchemaToZod(schema.oneOf[0]);
      }
      return z.any();
  }
}

// Function to create Gemini-compatible tools with Zod schemas
function createGeminiCompatibleTools(
  mcpTools: MCPTool[]
): DynamicStructuredTool[] {
  return mcpTools.map((tool) => {
    // Convert JSON schema to Zod schema
    const zodSchema = jsonSchemaToZod(tool.schema);

    // Create a new tool with the Zod schema
    return new DynamicStructuredTool({
      name: tool.name,
      description: tool.description || `Tool: ${tool.name}`,
      schema: zodSchema,
      func: tool.func,
      responseFormat: tool.responseFormat || "content_and_artifact",
    });
  });
}

// Convert message history from simple format to LangChain message objects
function convertToLangChainMessages(messages: any[]): BaseMessage[] {
  return messages.map((msg) => {
    if (msg.role === "user" || msg.role === "human") {
      return new HumanMessage(msg.content);
    } else if (msg.role === "assistant" || msg.role === "ai") {
      return new AIMessage(msg.content);
    }
    // Handle other message types as needed
    return new HumanMessage(msg.content);
  });
}

// Pre-model hook for message history management
function createPreModelHook(maxTokens: number = 4000) {
  return function preModelHook(state: any) {
    // Only trim if we have messages and they exceed the token limit
    if (!state.messages || state.messages.length === 0) {
      return {};
    }

    const trimmedMessages = trimMessages(state.messages, {
      strategy: "last",
      tokenCounter: countTokensApproximately,
      maxTokens: maxTokens,
      startOn: "human",
      endOn: ["human", "tool"],
    });

    // Return under llm_input_messages to keep original history unmodified
    return { llm_input_messages: trimmedMessages };
  };
}

export async function POST(request: Request) {
  let client: MultiServerMCPClient | null = null;

  try {
    const data = await request.json();
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Create client and connect to server
    client = new MultiServerMCPClient({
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

    const mcpTools = await client.getTools();
    console.log("Original MCP tools count:", mcpTools.length);

    // Create the Gemini model
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash",
      temperature: 0.9,
      maxOutputTokens: 2048,
      apiKey: process.env.GOOGLE_API_KEY,
    });

    // Create checkpointer for conversation persistence
    const checkpointer = new MemorySaver();

    // Create pre-model hook for message history management
    const preModelHook = createPreModelHook(3000); // Adjust token limit as needed

    // Create the React agent with message history management
    const agent = createReactAgent({
      llm: model,
      tools: mcpTools,
      preModelHook: preModelHook,
      checkpointer: checkpointer,
    });

    // Prepare messages properly
    let messages: BaseMessage[];

    if (data.history && Array.isArray(data.history)) {
      // Convert history to LangChain messages and add new message
      const historyMessages = convertToLangChainMessages(data.history);
      const newMessage = new HumanMessage(data.message);
      messages = [...historyMessages, newMessage];
    } else {
      // Just the current message
      messages = [new HumanMessage(data.message)];
    }

    // Configuration for thread management
    const config = {
      configurable: {
        thread_id: data.threadId || "default-thread",
      },
    };

    // Run the agent with proper message structure
    const response = await agent.invoke({ messages }, config);

    console.log("Agent response:", response);

    // Extract the final response
    const finalMessages = response.messages || [];
    const lastMessage = finalMessages[finalMessages.length - 1];

    return NextResponse.json(
      {
        response: lastMessage?.content || "No response generated",
        messages: finalMessages,
        threadId: data.threadId || "default-thread",
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error("Error during agent execution:", error);

    if (error instanceof Error) {
      if (error.name === "ToolException") {
        console.error("Tool execution failed:", error.message);
        return NextResponse.json(
          {
            error: "Tool execution failed",
            message: error.message,
          },
          { status: 500 }
        );
      }

      return NextResponse.json(
        {
          error: "Agent execution failed",
          message: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        error: "Unknown error occurred",
        message: "An unexpected error occurred",
      },
      { status: 500 }
    );
  } finally {
    // Ensure client is always closed
    if (client) {
      await client.close();
    }
  }
}
