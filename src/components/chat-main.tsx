"use client";
import { ChatHeader } from "./chat-header";
import { ChatWelcome } from "./chat-welcome";
import { useChatContext } from "./chat-context";
import { ChatControls } from "./chat-controls";
import { ChatMessages } from "./chat-messages";
import { ChatInput } from "./chat-input";
import { useRef, useLayoutEffect } from "react";

export function ChatMain() {
  const { chatMessages, message } = useChatContext();
  const chatInputRef = useRef<HTMLDivElement>(null);
  const chatAreaRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const chatInput = chatInputRef.current;
    const chatArea = chatAreaRef.current;

    if (chatInput && chatArea) {
      const resizeObserver = new ResizeObserver(() => {
        chatArea.style.paddingBottom = `${chatInput.clientHeight}px`;
      });

      resizeObserver.observe(chatInput);

      return () => {
        resizeObserver.disconnect();
      };
    }
  }, []);

  return (
    <div className="flex-1 flex flex-col relative min-w-0 h-full bg-muted/60 ">
      <ChatHeader />
      <ChatControls />

      {/* Chat Area */}
      <div ref={chatAreaRef} className="flex-1 overflow-y-auto px-4">
        <div className="max-w-3xl mx-auto">
          {chatMessages.length === 0 && !message.trim() ? (
            <ChatWelcome />
          ) : (
            <ChatMessages />
          )}
        </div>
      </div>

      <ChatInput ref={chatInputRef} />
    </div>
  );
}
