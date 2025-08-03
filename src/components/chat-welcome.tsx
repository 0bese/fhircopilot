"use client";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useChatContext } from "./chat-context";
import { Suspense } from "react";

export function ChatWelcome() {
  const { suggestions, setMessage, userName } = useChatContext();

  return (
    <div className="flex flex-col items-start justify-center min-h-[calc(100vh-16rem)] py-16 text-blue-950 dark:text-blue-50">
      <div className="w-full space-y-6 px-4">
        <h2 className="text-3xl font-semibold">
          How can I help you
          <Suspense fallback={"..."}>
            {userName ? `, ${userName}` : ""}?
          </Suspense>
        </h2>

        {/* Suggestions */}
        <div className="space-y-0">
          {suggestions.map((suggestion, index) => (
            <div key={index}>
              <Button
                variant="ghost"
                className="w-full justify-start h-auto p-4 text-left hover:bg-accent border border-transparent hover:border-border hover:text-blue-950/80 dark:hover:text-blue-100 rounded-none"
                onClick={() => setMessage(suggestion)}
              >
                <span>{suggestion}</span>
              </Button>
              {index < suggestions.length - 1 && (
                <Separator className="bg-border/30" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
