import { BaseMessage } from "@langchain/core/messages";
import { Document } from "langchain/document";

export interface AgentState {
  messages: BaseMessage[];
  next?: string;
  sessionId: string;
  context: Record<string, any>;
  toolResults: Record<string, any>;
}

export interface RAGAgentState {
  question: string;
  generation: string;
  documents: Document[];
}

export interface ChatSession {
  id: string;
  messages: BaseMessage[];
  context: Record<string, any>;
  lastUpdated: Date;
}
