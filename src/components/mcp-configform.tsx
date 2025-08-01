// components/mcp-configform.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pencil, Trash2, RefreshCw, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface MCPServer {
  id: string;
  serverName: string;
  connectionType: "stdio" | "sse";
  command?: string;
  args?: string[];
  url?: string;
  enabled: boolean;
  connected: boolean;
  tools?: string[];
}

const STORAGE = "mcp-agent-state";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}

export default function MCPconfigForm({ open, onOpenChange }: Props) {
  const [servers, setServers] = useLocalStorage<MCPServer[]>(STORAGE, []);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* ---- form state ---- */
  const [name, setName] = useState("");
  const [type, setType] = useState<"stdio" | "sse">("stdio");
  const [cmd, setCmd] = useState("");
  const [args, setArgs] = useState("");
  const [url, setUrl] = useState("");
  const [editing, setEditing] = useState<MCPServer | null>(null);

  const reset = () => {
    setName("");
    setType("stdio");
    setCmd("");
    setArgs("");
    setUrl("");
    setEditing(null);
  };

  const callApi = async (payload: { servers: MCPServer[] }) => {
    const res = await fetch("/api/mcp/configure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error || "Unknown");
    return json.servers as MCPServer[];
  };

  const configure = async (list: MCPServer[]) => {
    setWorking(true);
    setError(null);
    try {
      const updated = await callApi({ servers: list });
      setServers(updated);
    } catch (e: any) {
      setError(e.message || "Network error");
    } finally {
      setWorking(false);
    }
  };

  /* ---- life-cycle ---- */
  useEffect(() => {
    if (servers.length) configure(servers);
  }, []); // run once on mount

  /* ---- handlers ---- */
  const toggleEnabled = (id: string) => {
    const next = servers.map((s) =>
      s.id === id ? { ...s, enabled: !s.enabled } : s
    );
    setServers(next);
    configure(next);
  };

  const del = (id: string) => {
    const next = servers.filter((s) => s.id !== id);
    setServers(next);
    if (next.length) configure(next);
    else configure([]);
  };

  const save = () => {
    const nextServer: MCPServer = {
      id: editing?.id ?? Date.now().toString(),
      serverName: name.trim(),
      connectionType: type,
      command: type === "stdio" ? cmd.trim() : undefined,
      args: type === "stdio" ? args.split(/[\s,]+/).filter(Boolean) : undefined,
      url: type === "sse" ? url.trim() : undefined,
      enabled: true,
      connected: false,
    };
    const next = editing
      ? servers.map((s) => (s.id === editing.id ? nextServer : s))
      : [...servers, nextServer];

    setServers(next);
    configure(next);
    onOpenChange(false);
    reset();
  };

  const edit = (srv: MCPServer) => {
    setEditing(srv);
    setName(srv.serverName);
    setType(srv.connectionType);
    setCmd(srv.command ?? "");
    setArgs(srv.args?.join(" ") ?? "");
    setUrl(srv.url ?? "");
    onOpenChange(true);
  };

  /* ---- derived ---- */
  const enabledCount = useMemo(
    () => servers.filter((s) => s.enabled).length,
    [servers]
  );
  const connectedCount = useMemo(
    () => servers.filter((s) => s.enabled && s.connected).length,
    [servers]
  );

  return (
    <div className="flex flex-col h-full px-4 pt-4 pb-1">
      <div className="flex items-center justify-between mb-4">
        <Popover open={open} onOpenChange={onOpenChange}>
          <PopoverTrigger asChild>
            <Button
              size="sm"
              className="text-xs h-7"
              onClick={() => {
                reset();
                onOpenChange(true);
              }}
              disabled={working}
            >
              {working && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
              Add MCP Server
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80" align="start">
            <div className="space-y-4">
              <h4 className="font-medium text-sm">
                {editing ? "Edit" : "Add"} MCP Server
              </h4>
              <div className="space-y-2">
                <Label className="text-xs">Server Name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>
              <Tabs
                value={type}
                onValueChange={(v) => setType(v as "stdio" | "sse")}
              >
                <TabsList className="grid grid-cols-2 h-8">
                  <TabsTrigger value="stdio" className="text-xs">
                    Stdio
                  </TabsTrigger>
                  <TabsTrigger value="sse" className="text-xs">
                    SSE
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="stdio" className="space-y-2">
                  <Label className="text-xs">Command</Label>
                  <Input
                    value={cmd}
                    onChange={(e) => setCmd(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <Label className="text-xs">Args</Label>
                  <Input
                    value={args}
                    onChange={(e) => setArgs(e.target.value)}
                    className="h-8 text-xs"
                  />
                </TabsContent>
                <TabsContent value="sse" className="space-y-2">
                  <Label className="text-xs">URL</Label>
                  <Input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="h-8 text-xs"
                  />
                </TabsContent>
              </Tabs>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  onClick={save}
                  disabled={!name.trim() || working}
                >
                  {editing ? "Update" : "Add"}
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {connectedCount}/{enabledCount} connected
          </span>
          <Button
            variant="outline"
            size="sm"
            className="h-7"
            onClick={() => configure(servers)}
            disabled={working}
          >
            <RefreshCw className={`h-3 w-3 ${working ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {error && (
        <Alert className="mb-4">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-4 pr-2 flex-grow overflow-y-auto min-h-0">
        {servers.map((s) => (
          <div
            key={s.id}
            className="group bg-card border border-border p-3 rounded-lg"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div
                  className={`w-2 h-2 rounded-full ${
                    !s.enabled
                      ? "bg-gray-400"
                      : s.connected
                      ? "bg-green-500"
                      : "bg-red-500"
                  }`}
                />
                <span className="text-foreground text-xs">{s.serverName}</span>
                {working && s.enabled && (
                  <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                )}
              </div>
              <div className="flex items-center">
                <div className="flex items-center opacity-0 group-hover:opacity-100">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => edit(s)}
                    disabled={working}
                  >
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-red-400"
                    onClick={() => del(s.id)}
                    disabled={working}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
                <Switch
                  checked={s.enabled}
                  onCheckedChange={() => toggleEnabled(s.id)}
                  className="scale-75"
                  disabled={working}
                />
              </div>
            </div>
            {s.connected && s.tools && s.tools.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {s.tools.map((t) => (
                  <span
                    key={t}
                    className="bg-muted text-muted-foreground text-xs font-mono px-2 py-1 rounded"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
            <div className="bg-secondary text-green-500 p-2 font-mono rounded text-xs truncate my-1.5">
              {s.connectionType === "sse"
                ? s.url
                : `${s.command} ${s.args?.join(" ")}`}
            </div>
          </div>
        ))}

        {!servers.length && (
          <div className="text-center text-muted-foreground text-sm py-8">
            No MCP servers configured. Click “Add MCP Server” to get started.
          </div>
        )}
      </div>
    </div>
  );
}
