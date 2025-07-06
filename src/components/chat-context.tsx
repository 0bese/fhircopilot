"use client";

import type React from "react";
import { createContext, useContext, useState, useEffect, useMemo } from "react";
import { v4 as uuidv4 } from "uuid";

interface ChatContextType {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  message: string;
  setMessage: (message: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  hasActiveConversation: boolean;
  setHasActiveConversation: (active: boolean) => void;
  conversations: Conversation[];
  suggestions: string[];
  groupedConversations: GroupedConversations;
  togglePin: (id: number) => void;
  deleteConversation: (id: number) => void;
  isTabletSize: boolean;
  filteredGroupedConversations: GroupedConversations;
  chatMessages: ChatMessage[];
  sendMessage: (content: string) => void;
  isLoading: boolean;
  createNewChat: () => void;
  loadConversation: (id: number) => void;
  selectedConversationId: number | null;
}

interface Conversation {
  id: number;
  title: string;
  date: Date;
  pinned?: boolean;
  messages?: ChatMessage[];
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface GroupedConversations {
  [key: string]: Conversation[];
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export function useChatContext() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChatContext must be used within a ChatProvider");
  }
  return context;
}

function groupConversationsByDate(
  conversations: Conversation[]
): GroupedConversations {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

  const groups: GroupedConversations = {};

  // First, separate pinned conversations
  const pinnedConversations = conversations.filter((conv) => conv.pinned);
  const unpinnedConversations = conversations.filter((conv) => !conv.pinned);

  // Add pinned section if there are pinned conversations
  if (pinnedConversations.length > 0) {
    groups["Pinned"] = pinnedConversations.sort(
      (a, b) => b.date.getTime() - a.date.getTime()
    );
  }

  // Group unpinned conversations by date
  unpinnedConversations.forEach((conv) => {
    const convDate = new Date(
      conv.date.getFullYear(),
      conv.date.getMonth(),
      conv.date.getDate()
    );

    if (convDate.getTime() === today.getTime()) {
      if (!groups["Today"]) groups["Today"] = [];
      groups["Today"].push(conv);
    } else if (convDate.getTime() === yesterday.getTime()) {
      if (!groups["Yesterday"]) groups["Yesterday"] = [];
      groups["Yesterday"].push(conv);
    } else if (convDate >= sevenDaysAgo) {
      if (!groups["7 days"]) groups["7 days"] = [];
      groups["7 days"].push(conv);
    } else if (convDate >= thirtyDaysAgo) {
      if (!groups["30 days"]) groups["30 days"] = [];
      groups["30 days"].push(conv);
    } else {
      const yearMonth = `${conv.date.getFullYear()}-${String(
        conv.date.getMonth() + 1
      ).padStart(2, "0")}`;
      if (!groups[yearMonth]) groups[yearMonth] = [];
      groups[yearMonth].push(conv);
    }
  });

  // Sort conversations within each group by date (earliest first, except pinned)
  Object.keys(groups).forEach((key) => {
    if (key !== "Pinned") {
      groups[key].sort((a, b) => a.date.getTime() - b.date.getTime());
    }
  });

  return groups;
}

function filterConversationsBySearch(
  groupedConversations: GroupedConversations,
  searchQuery: string
): GroupedConversations {
  if (!searchQuery.trim()) {
    return groupedConversations;
  }

  const filteredGroups: GroupedConversations = {};
  const query = searchQuery.toLowerCase().trim();

  Object.entries(groupedConversations).forEach(([groupName, conversations]) => {
    const filteredConversations = conversations.filter((conv) =>
      conv.title.toLowerCase().includes(query)
    );

    if (filteredConversations.length > 0) {
      filteredGroups[groupName] = filteredConversations;
    }
  });

  return filteredGroups;
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [message, setMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModel, setSelectedModel] = useState("Gemini 2.5 Flash");
  const [hasActiveConversation, setHasActiveConversation] = useState(false);
  const [isTabletSize, setIsTabletSize] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState<
    number | null
  >(null);

  const [conversations, setConversations] = useState<Conversation[]>([
    {
      id: 18,
      title: "Binary Search Tree Inversion Code",
      date: new Date(),
      pinned: true,
      messages: [],
    },
    {
      id: 17,
      title: "React State Management",
      date: new Date(Date.now() - 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 16,
      title: "Machine Learning Basics",
      date: new Date(Date.now() - 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 15,
      title: "CSS Grid vs Flexbox",
      date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 14,
      title: "JavaScript Promises",
      date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 13,
      title: "Database Design",
      date: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 12,
      title: "API Development",
      date: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 11,
      title: "Docker Containers",
      date: new Date(2023, 10, 15),
      messages: [],
    },
    {
      id: 10,
      title: "Advanced TypeScript Patterns and Generic Constraints",
      date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 9,
      title: "Building Scalable Microservices Architecture",
      date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 8,
      title: "GraphQL vs REST API Design Principles",
      date: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 7,
      title: "Modern CSS Layout Techniques",
      date: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 6,
      title: "React Performance Optimization",
      date: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 5,
      title: "Node.js Best Practices",
      date: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 4,
      title: "Database Indexing Strategies",
      date: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 3,
      title: "Python Data Analysis with Pandas",
      date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 2,
      title: "Vue.js Component Architecture",
      date: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
      messages: [],
    },
    {
      id: 1,
      title: "AWS Lambda Functions",
      date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      messages: [],
    },
  ]);

  // Handle window resize for responsive sidebar
  useEffect(() => {
    const handleResize = () => {
      const isTablet = window.innerWidth < 768; // md breakpoint
      setIsTabletSize(isTablet);
      if (isTablet) {
        setSidebarCollapsed(true);
      }
    };

    handleResize(); // Check initial size
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const togglePin = (id: number) => {
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === id ? { ...conv, pinned: !conv.pinned } : conv
      )
    );
  };

  const deleteConversation = (id: number) => {
    setConversations((prev) => prev.filter((conv) => conv.id !== id));
    if (selectedConversationId === id) {
      setSelectedConversationId(null);
      setHasActiveConversation(false);
      setChatMessages([]);
    }
  };

  const loadConversation = (id: number) => {
    const conversation = conversations.find((conv) => conv.id === id);
    if (conversation) {
      setChatMessages(conversation.messages || []);
      setHasActiveConversation(true);
      setMessage("");
      setSelectedConversationId(id);
    }
  };

  const sendMessage = async (content: string) => {
    if (!content.trim()) return;

    const userMessage: ChatMessage = {
      id: uuidv4(),
      role: "user",
      content: content.trim(),
      timestamp: new Date(),
    };

    let conversationId = selectedConversationId;

    // If no conversation is selected, create a new one
    if (!conversationId) {
      const newId = Date.now();
      const newConversation: Conversation = {
        id: newId,
        title: content.trim().split(" ").slice(0, 5).join(" "),
        date: new Date(),
        messages: [userMessage],
      };
      setConversations((prev) => [newConversation, ...prev]);
      setSelectedConversationId(newId);
      setChatMessages([userMessage]);
      conversationId = newId;
    } else {
      // Add user message to existing conversation
      setChatMessages((prev) => [...prev, userMessage]);
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === conversationId
            ? { ...conv, messages: [...(conv.messages || []), userMessage] }
            : conv
        )
      );
    }

    setIsLoading(true);
    setHasActiveConversation(true);

    try {
      const response = await fetch(
        `/api/copilot/${selectedModel === "Gemini 2.5 Flash" ? "gemini" : ""}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: content }),
        }
      );

      if (!response.ok)
        throw new Error(`HTTP error! status: ${response.status}`);

      const data = await response.json();

      // Function to extract content from different message formats
      const extractContent = (data: any): string => {
        // Handle the actual response format with messages array
        if (data.response && data.response.messages) {
          const messages = data.response.messages;

          // Get the last AI message (the final response)
          const lastAiMessage = messages
            .filter((msg: any) => msg.id && msg.id.includes("AIMessage"))
            .pop();

          if (lastAiMessage && lastAiMessage.kwargs) {
            const content = lastAiMessage.kwargs.content;

            // Handle string content
            if (typeof content === "string") {
              return content;
            }

            // Handle array content (tool calls)
            if (Array.isArray(content)) {
              // For tool calls, we want the final text response, not the tool call
              // Look for the last AI message with string content
              const textMessages = messages.filter(
                (msg: any) =>
                  msg.id &&
                  msg.id.includes("AIMessage") &&
                  typeof msg.kwargs.content === "string"
              );

              if (textMessages.length > 0) {
                return textMessages[textMessages.length - 1].kwargs.content;
              }

              // Fallback: show that a tool was called
              return "Tool call executed - check the conversation for results.";
            }
          }
        }

        // Handle the original format (if it still exists)
        if (data.response && data.response.candidates) {
          return data.response.candidates[0].content.parts[0].text;
        }

        // Fallback
        return "No valid response received.";
      };

      const assistantMessage: ChatMessage = {
        id: uuidv4(),
        role: "assistant",
        content: extractContent(data),
        timestamp: new Date(),
      };

      setChatMessages((prev) => [...prev, assistantMessage]);

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id === conversationId) {
            return {
              ...conv,
              messages: [...(conv.messages || []), assistantMessage],
              date: new Date(), // update recency
            };
          }
          return conv;
        })
      );
    } catch (error) {
      console.error("Error getting AI response:", error);
      const errorMessage: ChatMessage = {
        id: uuidv4(),
        role: "assistant",
        content:
          "I'm sorry, I encountered an error while processing your request.",
        timestamp: new Date(),
      };
      setChatMessages((prev) => [...prev, errorMessage]);

      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === conversationId
            ? { ...conv, messages: [...(conv.messages || []), errorMessage] }
            : conv
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const createNewChat = () => {
    setChatMessages([]);
    setHasActiveConversation(false);
    setMessage("");
    setSelectedConversationId(null);
  };

  const groupedConversations = useMemo(
    () => groupConversationsByDate(conversations),
    [conversations]
  );

  const filteredGroupedConversations = useMemo(
    () => filterConversationsBySearch(groupedConversations, searchQuery),
    [groupedConversations, searchQuery]
  );

  const suggestions = [
    "How does AI work?",
    "Are black holes real?",
    'How many Rs are in the word "strawberry"?',
    "What is the meaning of life?",
  ];

  return (
    <ChatContext.Provider
      value={{
        sidebarCollapsed,
        setSidebarCollapsed,
        message,
        setMessage,
        searchQuery,
        setSearchQuery,
        selectedModel,
        setSelectedModel,
        hasActiveConversation,
        setHasActiveConversation,
        conversations,
        suggestions,
        groupedConversations,
        togglePin,
        deleteConversation,
        isTabletSize,
        filteredGroupedConversations,
        chatMessages,
        sendMessage,
        isLoading,
        createNewChat,
        loadConversation,
        selectedConversationId,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}
