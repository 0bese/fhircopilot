// hooks/useMCPConfiguration.ts
import { useState, useCallback } from "react";

interface MCPServer {
  id: string;
  serverName: string;
  connectionType: "stdio" | "sse";
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
  connected: boolean;
}

interface MCPStatus {
  connected: boolean;
  availableTools: Array<{ name: string; description?: string }>;
  availableResources: Array<{
    uri: string;
    name?: string;
    description?: string;
  }>;
}

interface UseMCPConfigurationReturn {
  configureServers: (servers: MCPServer[]) => Promise<MCPServer[]>;
  getStatus: () => Promise<MCPStatus>;
  disconnect: () => Promise<void>;
  isLoading: boolean;
  error: string | null;
}

export function useMCPConfiguration(): UseMCPConfigurationReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const configureServers = useCallback(
    async (servers: MCPServer[]): Promise<MCPServer[]> => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/mcp/configure", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ servers }),
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const result = await response.json();

        if (!result.success) {
          if (result.errors && result.errors.length > 0) {
            const errorMessages = result.errors
              .map((err: any) => `${err.serverId}: ${err.error}`)
              .join(", ");
            setError(`Configuration errors: ${errorMessages}`);
          } else {
            setError(result.error || "Failed to configure servers");
          }
        }

        return result.servers || servers;
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Unknown error occurred";
        setError(errorMessage);
        console.error("Error configuring MCP servers:", err);

        // Return servers with disconnected status on error
        return servers.map((server) => ({ ...server, connected: false }));
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const getStatus = useCallback(async (): Promise<MCPStatus> => {
    try {
      const response = await fetch("/api/mcp/configure", {
        method: "GET",
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      return {
        connected: result.connected || false,
        availableTools: result.availableTools || [],
        availableResources: result.availableResources || [],
      };
    } catch (err) {
      console.error("Error getting MCP status:", err);
      return {
        connected: false,
        availableTools: [],
        availableResources: [],
      };
    }
  }, []);

  const disconnect = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/mcp/configure", {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        setError(result.error || "Failed to disconnect");
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Unknown error occurred";
      setError(errorMessage);
      console.error("Error disconnecting MCP servers:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    configureServers,
    getStatus,
    disconnect,
    isLoading,
    error,
  };
}
