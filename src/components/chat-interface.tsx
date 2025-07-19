"use client";

import Client from "fhirclient/lib/Client";
import { ChatProvider } from "./chat-context";
import { ChatMain } from "./chat-main";
import { ChatSidebar } from "./chat-sidebar";

export function ChatInterface() {
  return (
    <ChatProvider>
      <div className="h-screen flex w-full overflow-hidden">
        <div className="bg-background text-foreground h-full flex w-full">
          <ChatSidebar />
          <ChatMain />
        </div>
      </div>
    </ChatProvider>
  );
}
