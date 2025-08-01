"use client";
import { Search, Pin, PinOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useState } from "react";
import { useChatContext } from "./chat-context";

export function ChatSidebar() {
  const {
    sidebarCollapsed,
    searchQuery,
    setSearchQuery,
    filteredGroupedConversations,
    togglePin,
    deleteConversation,
    createNewChat,
    hasActiveConversation,
    loadConversation,
    selectedConversationId,
    userName,
  } = useChatContext();

  return (
    <div
      className={`relative border-r transition-all duration-200 ease-out flex-shrink-0 flex flex-col h-full ${
        sidebarCollapsed ? "w-0 opacity-0" : "w-70 opacity-100"
      }`}
    >
      {/* Header */}
      <div className="p-4">
        <div className="flex items-center justify-center mb-4">
          <div className="text-xl font-bold text-blue-950 dark:text-blue-300">
            FHIR.copilot
          </div>
        </div>

        <Button
          className="w-full bg-blue-500/30 hover:bg-blue-500/40 border border-blue-500/20 text-blue-950 dark:text-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={createNewChat}
          disabled={!hasActiveConversation}
        >
          New Chat
        </Button>

        {/* Search */}
        <div className="mt-4 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search your threads..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 border-0 border-b rounded-none bg-transparent focus-visible:ring-0  focus-visible:border-blue-500/50"
          />
        </div>
      </div>

      {/* Conversations - Scrollable */}
      <div className="flex-1 overflow-y-auto p-2 min-h-0">
        {Object.keys(filteredGroupedConversations).length === 0 &&
        searchQuery.trim() ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Search className="w-8 h-8 text-muted-foreground/50 mb-2" />
            <p className="text-sm text-muted-foreground">
              No conversations found
            </p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              Try a different search term
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(filteredGroupedConversations).map(
              ([groupName, conversations]) => (
                <div key={groupName}>
                  <div className="text-xs font-medium text-muted-foreground px-2 mb-2 flex items-center justify-between">
                    <span>{groupName}</span>
                    {searchQuery.trim() && (
                      <span className="text-xs text-muted-foreground/70">
                        {conversations.length} result
                        {conversations.length !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {conversations.toReversed().map((conv) => (
                      <ConversationItem
                        key={conv.id}
                        conversation={conv}
                        onTogglePin={togglePin}
                        onDelete={deleteConversation}
                        onLoadConversation={loadConversation}
                        searchQuery={searchQuery}
                        isSelected={conv.id === selectedConversationId}
                      />
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>

      <Separator className="flex-shrink-0" />

      {/* User Profile */}
      <div className="p-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Avatar className="w-8 h-8">
            <AvatarFallback className="bg-gradient-to-br from-blue-600 to-purple-600 text-white text-sm font-semibold">
              {userName.substring(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{userName}</div>
            <Badge variant="secondary" className="text-xs">
              Practitioner
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}

function ConversationItem({
  conversation,
  onTogglePin,
  onDelete,
  onLoadConversation,
  searchQuery,
  isSelected,
}: {
  conversation: { id: number; title: string; date: Date; pinned?: boolean };
  onTogglePin: (id: number) => void;
  onDelete: (id: number) => void;
  onLoadConversation: (id: number) => void;
  searchQuery: string;
  isSelected: boolean;
}) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const handleDelete = () => {
    onDelete(conversation.id);
    setDeleteDialogOpen(false);
  };

  // Highlight search matches
  const highlightText = (text: string, query: string) => {
    if (!query.trim()) return text;

    const regex = new RegExp(
      `(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`,
      "gi"
    );
    const parts = text.split(regex);

    return parts.map((part, index) =>
      regex.test(part) ? (
        <mark
          key={index}
          className="bg-yellow-200 dark:bg-yellow-800/50 text-blue-950 dark:text-blue-50 rounded-sm px-0.5"
        >
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  return (
    <div className="group relative overflow-hidden">
      <Button
        variant="ghost"
        className={`w-full justify-start h-auto p-2 hover:bg-accent relative ${
          isSelected ? "bg-accent" : ""
        }`}
        onClick={() => onLoadConversation(conversation.id)}
      >
        <div className="text-left flex-1 min-w-0">
          <div className="text-sm text-blue-950 dark:text-blue-50 transition-all duration-200 ease-out group-hover:truncate group-hover:pr-14">
            {highlightText(conversation.title, searchQuery)}
          </div>
        </div>
      </Button>

      {/* Action buttons with slide-in animation - no background */}
      <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center gap-1 translate-x-full opacity-0 group-hover:translate-x-0 group-hover:opacity-100 transition-all duration-200 ease-out">
        <Button
          size="sm"
          variant="ghost"
          className={"h-6 w-6 p-0 hover:bg-accent"}
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(conversation.id);
          }}
        >
          {conversation.pinned ? (
            <PinOff className="w-3 h-3" />
          ) : (
            <Pin className="w-3 h-3" />
          )}
        </Button>

        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogTrigger asChild>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 w-6 p-0 hover:bg-destructive/10 hover:text-destructive"
              onClick={(e) => e.stopPropagation()}
            >
              <X className="w-3 h-3" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Conversation</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{conversation.title}"? This
                action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
