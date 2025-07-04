import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { GoogleGenAI, mcpToTool } from "@google/genai";
import { ListToolsResult } from "@modelcontextprotocol/sdk/types.js";

type MCPServerConfig = {
  id: string;
  serverName: string;
  connectionType: "stdio" | "sse";
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
  connected?: boolean;
};

export class MCPClient {
  private mcp: Client;
  private llm: GoogleGenAI;
  private transport: StdioClientTransport | SSEClientTransport | null = null;
  public tools: ListToolsResult["tools"] = [];

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not set in environment");

    this.llm = new GoogleGenAI({ apiKey });
    this.mcp = new Client({ name: "fhir-mcp-client", version: "1.0.0" });
  }

  async connectFromConfigString(configStr: string) {
    let parsedConfigs: MCPServerConfig[];
    try {
      parsedConfigs = JSON.parse(configStr);
    } catch (err) {
      throw new Error("Invalid JSON string for server config");
    }

    const enabledServers = parsedConfigs.filter((cfg) => cfg.enabled);

    if (enabledServers.length === 0) {
      throw new Error("No enabled servers found in config.");
    }

    for (const server of enabledServers) {
      try {
        if (server.connectionType === "stdio") {
          this.transport = new StdioClientTransport({
            command: server.command ?? "npx",
            args: server.args ?? [],
          });
        } else if (server.connectionType === "sse") {
          if (!server.url) throw new Error("Missing URL for SSE connection");
          this.transport = new SSEClientTransport(new URL(server.url));
        } else {
          console.warn(`Unknown connection type: ${server.connectionType}`);
          continue;
        }

        // Connect and load tools
        await this.mcp.connect(this.transport);
        const toolsResult = await this.mcp.listTools();
        this.tools = toolsResult.tools;

        console.log(
          `Connected to ${server.serverName} with tools:`,
          this.tools.map(({ name }) => name)
        );

        break; // stop after successful connection
      } catch (e) {
        console.error(`Failed to connect to server "${server.serverName}":`, e);
      }
    }

    if (!this.transport) {
      throw new Error("Failed to connect to any enabled MCP server.");
    }
  }

  async processQuery(message: string): Promise<string> {
    try {
      const result = await this.llm.models.generateContent({
        model: "gemini-2.5-flash",
        contents: message,
        config: {
          tools: [mcpToTool(this.mcp)],
          // automaticFunctionCalling: { disable: true },
        },
      });

      // Optional: log entire response for debugging
      // console.dir(result, { depth: null });

      const candidate = result.candidates?.[0];

      if (
        candidate &&
        candidate.content?.parts?.[0] &&
        "text" in candidate.content.parts[0]
      ) {
        return candidate.content.parts[0].text!;
      }

      return "No response text found.";
    } catch (e) {
      console.error("Error processing query with Gemini + MCP:", e);
      throw e;
    }
  }

  async cleanup() {
    if (this.transport) {
      await this.transport.close?.();
    }
    await this.mcp.close();
  }
}
