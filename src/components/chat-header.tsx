"use client";
import { Settings2, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { useTheme } from "next-themes";
import { useState } from "react";
import MCPconfigForm from "./mcp-configform";
import { useChatContext } from "./chat-context";
import {
  TooltipProvider,
  TooltipTrigger,
  Tooltip,
  TooltipContent,
} from "./ui/tooltip";

export function ChatHeader() {
  const { userName } = useChatContext();
  const { theme, setTheme } = useTheme();
  const [popoverOpen, setPopoverOpen] = useState(false);

  return (
    <div className="absolute right-2 top-2 z-20 flex items-center gap-2 bg-background/80 backdrop-blur-sm rounded-lg p-1 shadow-sm border border-gray-200/50 dark:border-gray-700/50">
      <Sheet>
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <SheetTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 w-8 p-0 text-gray-500/70 dark:text-gray-400/70 hover:text-gray-700 dark:hover:text-gray-300"
                >
                  <Settings2 className="w-4 h-4" />
                </Button>
              </SheetTrigger>
            </TooltipTrigger>
            <TooltipContent className="px-2 py-1 text-xs">
              Settings
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <SheetContent
          side="right"
          className="w-[600px] sm:w-[600px] p-0 flex gap-0 flex-col bg-gray-50 dark:bg-muted/95"
        >
          <SheetHeader className="px-4 py-4 border-b">
            <SheetTitle>Settings</SheetTitle>
            <SheetDescription>
              Customize your chat experience and preferences.
            </SheetDescription>
          </SheetHeader>

          <div className="flex flex-col flex-grow min-h-0">
            {/* Theme Section */}
            <div className="px-4 py-4">
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-foreground">Theme</h4>
                <div className="flex gap-2">
                  <Button
                    variant={theme === "light" ? "default" : "outline"}
                    size="sm"
                    className="text-xs h-8 px-3"
                    onClick={() => setTheme("light")}
                  >
                    Light
                  </Button>
                  <Button
                    variant={theme === "dark" ? "default" : "outline"}
                    size="sm"
                    className="text-xs h-8 px-3"
                    onClick={() => setTheme("dark")}
                  >
                    Dark
                  </Button>
                  <Button
                    variant={theme === "system" ? "default" : "outline"}
                    size="sm"
                    className="text-xs h-8 px-3"
                    onClick={() => setTheme("system")}
                  >
                    System
                  </Button>
                </div>
              </div>
            </div>

            {/* MCP Section Header */}
            <div className="px-4 py-4 border-t">
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-foreground">
                  MCP Configuration
                </h4>
                <p className="text-sm text-muted-foreground">
                  Use Model Context Protocol to provide Agent mode with more
                  tools.
                </p>
              </div>
            </div>

            {/* MCP Configuration Form - Scrollable Area */}
            <div className="flex-grow overflow-y-auto min-h-0">
              <MCPconfigForm open={popoverOpen} onOpenChange={setPopoverOpen} />
            </div>

            {/* Account and About Section */}
            <div className="p-4 mt-auto border-t bg-background/50 flex-shrink-0">
              <div className="space-y-4">
                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-foreground">
                    Account
                  </h4>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>{userName}</p>
                    <p>Practitioner</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-medium text-foreground">About</h4>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>T3 Chat Interface v1.0</p>
                    <p>Built with Next.js and shadcn/ui</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <TooltipProvider delayDuration={0}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 w-8 p-0 text-gray-500/70 dark:text-gray-400/70 hover:text-gray-700 dark:hover:text-gray-300"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-yellow-500/80" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent className="px-2 py-1 text-xs">Theme</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
