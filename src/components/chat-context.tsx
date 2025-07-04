"use client";

import type React from "react";
import { createContext, useContext, useState, useEffect, useMemo } from "react";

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

// Simulate AI response
async function simulateAIResponse(userMessage: string): Promise<string> {
  // Simulate network delay
  await new Promise((resolve) =>
    setTimeout(resolve, 1000 + Math.random() * 2000)
  );

  // Simple response generation based on user input
  const responses = [
    `That's an interesting question about "${userMessage.slice(
      0,
      30
    )}...". Let me think about that.`,
    `I understand you're asking about "${userMessage.slice(
      0,
      30
    )}...". Here's what I think:`,
    `Great question! Regarding "${userMessage.slice(0, 30)}...", I'd say:`,
    `Thanks for asking about "${userMessage.slice(
      0,
      30
    )}...". My perspective is:`,
  ];

  const randomResponse =
    responses[Math.floor(Math.random() * responses.length)];

  const elaborations = [
    "This is a complex topic that requires careful consideration of multiple factors.",
    "There are several approaches you could take, each with their own benefits and trade-offs.",
    "Based on current best practices and industry standards, I'd recommend exploring this further.",
    "This connects to broader concepts in the field and has practical implications for your work.",
    "Let me break this down into key components to help clarify the concept.",
  ];

  const randomElaboration =
    elaborations[Math.floor(Math.random() * elaborations.length)];

  return `${randomResponse}\n\n${randomElaboration}\n\nWould you like me to elaborate on any specific aspect of this topic?`;
}

// Generate sample messages for conversations
function generateSampleMessages(conversationTitle: string): ChatMessage[] {
  const sampleMessages: ChatMessage[] = [
    {
      id: "1",
      role: "user",
      content: `Can you help me with ${conversationTitle.toLowerCase()}?`,
      timestamp: new Date(Date.now() - 60000),
    },
    {
      id: "2",
      role: "assistant",
      content: `I'd be happy to help you with ${conversationTitle.toLowerCase()}! This is a fascinating topic that involves several key concepts and best practices.\n\nLet me break down the main aspects you should consider:\n\n1. **Core Principles**: Understanding the fundamental concepts is crucial for success.\n2. **Implementation**: Practical steps and methodologies to apply.\n3. **Best Practices**: Industry standards and recommended approaches.\n\nWould you like me to dive deeper into any specific aspect?`,
      timestamp: new Date(Date.now() - 30000),
    },
  ];

  return sampleMessages;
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
      id: 1,
      title: "Binary Search Tree Inversion Code",
      date: new Date(),
      pinned: true,
    },
    {
      id: 2,
      title: "React State Management",
      date: new Date(Date.now() - 24 * 60 * 60 * 1000),
    },
    {
      id: 3,
      title: "Machine Learning Basics",
      date: new Date(Date.now() - 24 * 60 * 60 * 1000),
    },
    {
      id: 4,
      title: "CSS Grid vs Flexbox",
      date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
    {
      id: 5,
      title: "JavaScript Promises",
      date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    },
    {
      id: 6,
      title: "Database Design",
      date: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
    },
    {
      id: 7,
      title: "API Development",
      date: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
    },
    { id: 8, title: "Docker Containers", date: new Date(2023, 10, 15) },
    {
      id: 9,
      title: "Advanced TypeScript Patterns and Generic Constraints",
      date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
    },
    {
      id: 10,
      title: "Building Scalable Microservices Architecture",
      date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
    },
    {
      id: 11,
      title: "GraphQL vs REST API Design Principles",
      date: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
    },
    {
      id: 12,
      title: "Modern CSS Layout Techniques",
      date: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
    },
    {
      id: 13,
      title: "React Performance Optimization",
      date: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000),
    },
    {
      id: 14,
      title: "Node.js Best Practices",
      date: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
    },
    {
      id: 15,
      title: "Database Indexing Strategies",
      date: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000),
    },
    {
      id: 16,
      title: "Python Data Analysis with Pandas",
      date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    },
    {
      id: 17,
      title: "Vue.js Component Architecture",
      date: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000),
    },
    {
      id: 18,
      title: "AWS Lambda Functions",
      date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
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
  };

  const loadConversation = (id: number) => {
    const conversation = conversations.find((conv) => conv.id === id);
    if (conversation) {
      // Generate sample messages for the conversation
      const messages = generateSampleMessages(conversation.title);
      setChatMessages(messages);
      setHasActiveConversation(true);
      setMessage("");
      setSelectedConversationId(id);
    }
  };

  const sendMessage = async (content: string) => {
    if (!content.trim()) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: content.trim(),
      timestamp: new Date(),
    };

    setChatMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setHasActiveConversation(true);

    try {
      const aiResponse = await simulateAIResponse(content);
      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: aiResponse,
        timestamp: new Date(),
      };

      setChatMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Error getting AI response:", error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content:
          "I'm sorry, I encountered an error while processing your request. Please try again.",
        timestamp: new Date(),
      };
      setChatMessages((prev) => [...prev, errorMessage]);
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
