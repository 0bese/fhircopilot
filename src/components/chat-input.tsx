"use client";

import type React from "react";
import { ArrowUp, ChevronDown, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatContext } from "./chat-context";
import { useEffect, useRef } from "react";

const models = [
  "Gemini 2.5 Flash",
  "GPT-4o",
  "GPT-4o Mini",
  "Claude 3.5 Sonnet",
  "Claude 3 Haiku",
  "Llama 3.1 70B",
  "Llama 3.1 8B",
];

export function ChatInput() {
  const {
    message,
    setMessage,
    selectedModel,
    setSelectedModel,
    sendMessage,
    isLoading,
  } = useChatContext();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    if (message.trim() && !isLoading) {
      sendMessage(message);
      setMessage("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      const scrollHeight = textarea.scrollHeight;
      const lineHeight = 24; // Approximate line height in pixels
      const maxHeight = lineHeight * 13; // 13 lines

      if (scrollHeight <= maxHeight) {
        textarea.style.height = `${scrollHeight}px`;
        textarea.style.overflowY = "hidden";
      } else {
        textarea.style.height = `${maxHeight}px`;
        textarea.style.overflowY = "auto";
      }
    }
  }, [message]);

  return (
    <div className="absolute bottom-0 left-0 right-0 p-4">
      <div className="max-w-3xl mx-auto">
        {/* Light gray wrapper */}
        <div className="bg-gray-200/50 dark:bg-background/50 rounded-3xl p-2 backdrop-blur-sm">
          {/* Translucent chat input with blur effect */}
          <div className="bg-white/30 dark:bg-background/30 border border-white/20 dark:border-gray-600/20 rounded-2xl shadow-2xl backdrop-blur-lg">
            <div className="p-4">
              <div className="flex items-end gap-4">
                <div className="flex-1 py-0.5">
                  <Textarea
                    ref={textareaRef}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type your message here..."
                    onKeyDown={handleKeyDown}
                    rows={2}
                    disabled={isLoading}
                    className="min-h-[48px] border-none shadow-none resize-none  outline-none bg-transparent placeholder:justify-center placeholder:flex placeholder:items-center dark:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 focus:outline-none p-0 placeholder:text-gray-500/70 dark:placeholder:text-gray-400/70 leading-6"
                  />
                </div>
              </div>

              <Separator className="my-3 bg-stone-300/20 dark:bg-gray-600/20" />

              {/* Bottom Controls */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-2 hover:bg-white/20 dark:hover:bg-gray-700/30 text-gray-500/80 dark:text-gray-400/80"
                        disabled={isLoading}
                      >
                        <span>{selectedModel}</span>
                        <ChevronDown className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-48">
                      {models.map((model) => (
                        <DropdownMenuItem
                          key={model}
                          onClick={() => setSelectedModel(model)}
                          className={selectedModel === model ? "bg-accent" : ""}
                        >
                          {model}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 w-8 p-0 rounded-full bg-white/20 dark:bg-gray-700/20 border-white/30 dark:border-gray-600/30 hover:bg-white/30 dark:hover:bg-gray-600/30 text-gray-500/80 dark:text-gray-400/80"
                    disabled={isLoading}
                  >
                    <Paperclip className="w-4 h-4" />
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    disabled={!message.trim() || isLoading}
                    onClick={handleSend}
                    size="icon"
                    className="bg-pink-600 hover:bg-pink-700 disabled:opacity-50 rounded-lg transition-all hover:scale-105 h-10 w-10 flex-shrink-0"
                  >
                    <ArrowUp className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
