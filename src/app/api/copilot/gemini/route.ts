import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { NextResponse } from "next/server";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";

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

export async function POST(request: Request) {
  const data = await request.json();

  // Create client and connect to server
  const client = new MultiServerMCPClient({
    throwOnLoadError: true,
    prefixToolNameWithServerName: true,
    additionalToolNamePrefix: "mcp",
    useStandardContentBlocks: true,
    mcpServers: {
      // weather: {
      //   transport: "stdio",
      //   command: "npx",
      //   args: ["-y", "@h1deya/mcp-server-weather"],
      // },
      // "currency-conversion": {
      //   transport: "sse",
      //   url: "https://currency-mcp.wesbos.com/sse",
      // },
      fhir: {
        transport: "stdio",
        command: "python3",
        args: [
          "/Users/computer/Documents/Github.nosync/fhir-mcp/fhir_mcp_server.py",
        ],
        env: {
          FHIR_BASE_URL: process.env.FHIR_BASE_URL!,
          FHIR_ACCESS_TOKEN: process.env.FHIR_ACCESS_TOKEN!,
        },
      },
    },
  });

  try {
    const mcpTools = await client.getTools();
    console.log("Original MCP tools count:", mcpTools.length);
    console.log(mcpTools);

    // Convert tools to be Gemini-compatible
    // const geminiCompatibleTools = createGeminiCompatibleTools(
    //   mcpTools as MCPTool[]
    // );
    // console.log("Converted tools for Gemini:", geminiCompatibleTools.length);

    // Log the first tool's schema to verify conversion
    // if (geminiCompatibleTools.length > 0) {
    //   console.log("Sample converted tool:", {
    //     name: geminiCompatibleTools[0].name,
    //     description: geminiCompatibleTools[0].description,
    //   });
    // }

    // Create the Gemini model
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash",
      temperature: 0.9,
      maxOutputTokens: 2048,
      apiKey: process.env.GOOGLE_API_KEY,
    });

    // Create the React agent with converted tools
    const agent = createReactAgent({
      llm: model,
      tools: mcpTools,
    });

    // Run the agent
    const response = await agent.invoke(
      { messages: [{ role: "user", content: data.message }] }
      // { streamMode: "updates" }
    );

    // for await (const event of response) {
    //   console.log(event);
    //   // const lastMsg = event.messages[event.messages.length - 1];
    //   // if (lastMsg.content) {
    //   //   console.log(lastMsg.content);
    //   // }
    // }

    // console.log("Agent response:", response);

    return NextResponse.json({ response }, { status: 200 });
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
    await client.close();
  }
}
