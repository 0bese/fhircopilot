import {
  GoogleGenAI,
  FunctionCallingConfigMode,
  mcpToTool,
} from "@google/genai";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  let client = null;

  try {
    // Validate request body
    const data = await request.json();

    if (!data.message) {
      return NextResponse.json(
        { error: "Message is required" },
        { status: 400 }
      );
    }

    // Validate API key
    if (!process.env.GEMINI_API_KEY) {
      console.error("GEMINI_API_KEY environment variable is not set");
      return NextResponse.json(
        { error: "API configuration error" },
        { status: 500 }
      );
    }

    // Create server parameters for stdio connection
    const serverParams = new StdioClientTransport({
      command: "npx", // Executable
      args: ["-y", "@h1deya/mcp-server-weather"], // MCP Server
    });

    const serverParams2 = new SSEClientTransport(
      new URL("https://currency-mcp.wesbos.com/sse")
    );

    // Initialize client
    client = new Client({
      name: "fhir-mcp-client",
      version: "1.0.0",
    });

    // Configure the AI client
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    // Initialize the connection between client and server with timeout
    try {
      await Promise.race([
        client.connect(serverParams2),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Connection timeout")), 10000)
        ),
      ]);
    } catch (connectionError) {
      console.error("MCP connection failed:", connectionError);
      return NextResponse.json(
        { error: "Failed to connect to MCP server" },
        { status: 503 }
      );
    }

    // Verify tools are available
    try {
      const tools = await client.listTools();
      console.log("Available tools:", tools);

      if (!tools || tools.length === 0) {
        console.warn("No tools available from MCP server");
      }
    } catch (toolsError) {
      console.error("Failed to list tools:", toolsError);
      // Continue anyway - tools might still work
    }

    // Send request to the model with MCP tools
    let response;
    try {
      response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: data.message,
        config: {
          tools: [mcpToTool(client)], // uses the session, will automatically call the tool
          // Uncomment if you **don't** want the sdk to automatically call the tool
          // automaticFunctionCalling: {
          //   disable: true,
          // },
        },
      });
    } catch (aiError) {
      console.error("AI generation failed:", aiError);

      // Handle specific AI errors
      if (aiError instanceof Error) {
        if (aiError.message?.includes("quota")) {
          return NextResponse.json(
            { error: "API quota exceeded" },
            { status: 429 }
          );
        } else if (aiError.message?.includes("invalid")) {
          return NextResponse.json(
            { error: "Invalid request format" },
            { status: 400 }
          );
        } else {
          return NextResponse.json(
            { error: "AI service unavailable" },
            { status: 503 }
          );
        }
      }
    }

    // Validate response
    if (!response) {
      return NextResponse.json(
        { error: "No response generated" },
        { status: 500 }
      );
    }

    return NextResponse.json({ response }, { status: 200 });
  } catch (error) {
    console.error("Unexpected error in POST handler:", error);

    // Handle JSON parsing errors
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Invalid JSON in request body" },
        { status: 400 }
      );
    }

    // Handle other unexpected errors
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  } finally {
    // Ensure client connection is always closed
    if (client) {
      try {
        await client.close();
      } catch (closeError) {
        console.error("Error closing MCP client:", closeError);
      }
    }
  }
}
