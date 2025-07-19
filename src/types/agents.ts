import { BaseMessage } from "@langchain/core/messages";

export interface AgentState {
  messages: BaseMessage[];
  next?: string;
  sessionId: string;
  context: Record<string, any>;
  toolResults: Record<string, any>;
}

export interface ChatSession {
  id: string;
  messages: BaseMessage[];
  context: Record<string, any>;
  lastUpdated: Date;
}
