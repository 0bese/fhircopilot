"use client";
import { useChatContext } from "./chat-context";
import { RefreshCcw, SquarePen, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function ChatMessages() {
  const { chatMessages, isLoading, isStreaming } = useChatContext();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    // Scroll to bottom instantly when chatMessages change (new conversation loaded)
    // or smoothly when isLoading (new message being generated)
    if (chatMessages.length > 0 && !isLoading && !isStreaming) {
      messagesEndRef.current?.scrollIntoView({ behavior: "instant" });
    } else if (isLoading || isStreaming) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, isLoading]);

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const handleRefresh = (messageId: string) => {
    // TODO: Implement refresh functionality
    console.log("Refresh message:", messageId);
  };

  const handleEdit = (messageId: string) => {
    // TODO: Implement edit functionality
    console.log("Edit message:", messageId);
  };

  return (
    <div className="space-y-6 py-8">
      {chatMessages.map((message) => (
        <div key={message.id}>
          {message.role === "user" ? (
            // User message - right aligned bubble
            <div className="flex justify-end">
              <div className="group max-w-[80%]">
                <div className="bg-blue-500/30 backdrop-blur-lg border border-blue-500/20  text-blue-950 rounded-2xl rounded-br-md px-4 py-3 dark:text-blue-50">
                  <div className="whitespace-pre-wrap leading-relaxed">
                    {message.content}
                  </div>
                </div>
                {/* User action buttons */}
                <div className="flex justify-end gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 hover:bg-accent"
                    onClick={() => handleRefresh(message.id)}
                  >
                    <RefreshCcw className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 hover:bg-accent"
                    onClick={() => handleEdit(message.id)}
                  >
                    <SquarePen className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 hover:bg-accent"
                    onClick={() => handleCopy(message.content)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            // Assistant message
            <div className="group">
              <div className="prose prose-sm max-w-none dark:prose-invert prose-headings:font-semibold prose-p:leading-relaxed prose-pre:bg-muted prose-pre:border prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-blockquote:border-l-4 prose-blockquote:border-muted-foreground prose-blockquote:pl-4 prose-ul:list-disc prose-ol:list-decimal prose-li:my-1 text-blue-950 dark:text-blue-50">
                <ReactMarkdown
                  remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
                >
                  {message.content}
                </ReactMarkdown>
              </div>
              {/* Assistant action buttons */}
              <div className="flex gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 hover:bg-accent"
                  onClick={() => handleRefresh(message.id)}
                >
                  <RefreshCcw className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 hover:bg-accent"
                  onClick={() => handleCopy(message.content)}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      ))}

      {isLoading && !isStreaming && (
        <div className="group">
          <div className="flex items-center space-x-2">
            <div className="flex space-x-1">
              <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
              <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
              <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"></div>
            </div>
            <span className="text-sm text-muted-foreground">Thinking...</span>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
