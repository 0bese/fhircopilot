"use client";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "./ui/button";
import { useState } from "react";
import { Switch } from "./ui/switch";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { Pencil, Trash2 } from "lucide-react";
import { ScrollArea } from "./ui/scroll-area";
import { Separator } from "./ui/separator";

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

const STORAGE_KEY = "mcp-agent-state";

interface MCPconfigFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function MCPconfigForm({
  open,
  onOpenChange,
}: MCPconfigFormProps) {
  const [serverName, setServerName] = useState("");
  const [connectionType, setConnectionType] = useState<"stdio" | "sse">(
    "stdio"
  );
  const [command, setCommand] = useState("");
  const [arguments_, setArguments] = useState("");
  const [url, setUrl] = useState("");
  const [editingServer, setEditingServer] = useState<MCPServer | null>(null);

  const [mcpServers, setMcpServers] = useLocalStorage<MCPServer[]>(
    STORAGE_KEY,
    []
  );

  const toggleServerEnabled = (serverId: string) => {
    setMcpServers(
      mcpServers.map((server) =>
        server.id === serverId
          ? { ...server, enabled: !server.enabled }
          : server
      )
    );
  };

  const getServerDisplayUrl = (server: MCPServer) => {
    if (server.connectionType === "sse") {
      return server.url || "";
    } else {
      return `${server.command || ""} ${server.args?.join(" ") || ""}`.trim();
    }
  };

  const getStatusColor = (server: MCPServer) => {
    if (!server.enabled) return "bg-gray-400";
    if (server.enabled && server.connected) return "bg-green-500";
    if (server.enabled && !server.connected) return "bg-amber-500";
    return "bg-gray-400";
  };

  const resetForm = () => {
    setServerName("");
    setConnectionType("stdio");
    setCommand("");
    setArguments("");
    setUrl("");
    setEditingServer(null);
  };

  const handleAddNewClick = () => {
    resetForm();
    onOpenChange(true);
  };

  const handleEditClick = (server: MCPServer) => {
    setEditingServer(server);
    setServerName(server.serverName);
    setConnectionType(server.connectionType);
    setCommand(server.command || "");
    setArguments(server.args?.join(", ") || "");
    setUrl(server.url || "");
    onOpenChange(true);
  };

  const handleDeleteServer = (serverId: string) => {
    setMcpServers(mcpServers.filter((server) => server.id !== serverId));
  };

  const handleSaveServer = () => {
    if (editingServer) {
      // Update
      const updatedServer = {
        ...editingServer,
        serverName,
        connectionType,
        command: connectionType === "stdio" ? command : undefined,
        args:
          connectionType === "stdio"
            ? arguments_.split(",").map((arg) => arg.trim())
            : undefined,
        url: connectionType === "sse" ? url : undefined,
      };
      setMcpServers(
        mcpServers.map((s) => (s.id === editingServer.id ? updatedServer : s))
      );
    } else {
      // Add new
      const newServer: MCPServer = {
        id: Date.now().toString(),
        serverName: serverName,
        connectionType,
        command: connectionType === "stdio" ? command : undefined,
        args:
          connectionType === "stdio"
            ? arguments_.split(",").map((arg) => arg.trim())
            : undefined,
        url: connectionType === "sse" ? url : undefined,
        enabled: true,
        connected: Math.random() > 0.5, // Simulated connection
      };
      setMcpServers([...mcpServers, newServer]);
    }

    onOpenChange(false);
    resetForm();
  };

  return (
    <div className="flex flex-col h-full px-4 pt-4 pb-1">
      <div>
        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverTrigger asChild>
            <Button
              size="sm"
              className="mb-4 text-xs h-7"
              onClick={handleAddNewClick}
            >
              Add MCP Server
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80" align="start">
            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="font-medium text-sm">
                  {editingServer ? "Edit" : "Add"} MCP Server
                </h4>
                <p className="text-xs text-muted-foreground">
                  {editingServer
                    ? "Edit the configuration for this server"
                    : "Configure a new Model Context Protocol server"}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="server-name" className="text-xs">
                  Server Name
                </Label>
                <Input
                  id="server-name"
                  placeholder="Enter server name"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Connection Type</Label>
                <Tabs
                  value={connectionType}
                  onValueChange={(value) =>
                    setConnectionType(value as "stdio" | "sse")
                  }
                  className="w-full"
                >
                  <TabsList className="grid w-full grid-cols-2 h-8">
                    <TabsTrigger value="stdio" className="text-xs">
                      Standard IO
                    </TabsTrigger>
                    <TabsTrigger value="sse" className="text-xs">
                      SSE
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="stdio" className="mt-2 space-y-2">
                    <Label htmlFor="command" className="text-xs">
                      Command
                    </Label>
                    <Input
                      id="command"
                      placeholder="node"
                      value={command}
                      onChange={(e) => setCommand(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Label htmlFor="args" className="text-xs">
                      Args
                    </Label>
                    <Input
                      id="args"
                      placeholder="server.js"
                      value={arguments_}
                      onChange={(e) => setArguments(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </TabsContent>
                  <TabsContent value="sse" className="mt-2 space-y-2">
                    <Label htmlFor="url" className="text-xs">
                      URL
                    </Label>
                    <Input
                      id="url"
                      placeholder="https://example.com/mcp"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </TabsContent>
                </Tabs>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs h-7"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="text-xs h-7"
                  onClick={handleSaveServer}
                  disabled={!serverName.trim()}
                >
                  {editingServer ? "Update Server" : "Add Server"}
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Server List */}
      <div className="space-y-4 pr-2 flex-grow overflow-y-auto min-h-0">
        {mcpServers.map((server) => (
          <div
            key={server.id}
            className="group bg-card border border-border p-3 rounded-lg text-sm"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div
                  className={`w-2 h-2 rounded-full ${getStatusColor(server)}`}
                ></div>
                <span className="text-foreground text-xs">
                  {server.serverName}
                </span>
              </div>
              <div className="flex items-center">
                <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 hover:text-gray-500/80"
                    onClick={() => handleEditClick(server)}
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-red-400 hover:text-red-500/80"
                    onClick={() => handleDeleteServer(server.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
                <Switch
                  checked={server.enabled}
                  onCheckedChange={() => toggleServerEnabled(server.id)}
                  className="scale-75"
                />
              </div>
            </div>
            <div className="flex gap-2 mb-3">
              <button className="bg-muted text-muted-foreground py-1 px-2 font-mono rounded hover:bg-muted/80 transition-colors text-xs">
                resolve-library-id
              </button>
              <button className="bg-muted text-muted-foreground py-1 px-2 font-mono rounded hover:bg-muted/80 transition-colors text-xs">
                get-library-docs
              </button>
            </div>
            <div className="bg-secondary text-green-500 p-2 font-mono rounded border text-xs">
              {getServerDisplayUrl(server)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
