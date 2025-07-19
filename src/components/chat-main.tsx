"use client";
import { ChatHeader } from "./chat-header";
import { ChatWelcome } from "./chat-welcome";
import { useChatContext } from "./chat-context";
import { ChatControls } from "./chat-controls";
import { ChatMessages } from "./chat-messages";
import { ChatInput } from "./chat-input";

import Client from "fhirclient/lib/Client";

export function ChatMain() {
  const { chatMessages, message } = useChatContext();

  return (
    <div className="flex-1 flex flex-col relative min-w-0 h-full bg-muted/60 ">
      <ChatHeader />
      <ChatControls />

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto px-4 pb-32">
        <div className="max-w-3xl mx-auto">
          {chatMessages.length === 0 && !message.trim() ? (
            <ChatWelcome />
          ) : (
            <ChatMessages />
          )}
        </div>
      </div>

      <ChatInput />
    </div>
  );
}
