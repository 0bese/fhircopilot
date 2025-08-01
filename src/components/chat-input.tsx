"use client";

import type React from "react";
import {
  ArrowUp,
  ChevronDown,
  Paperclip,
  X,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useChatContext } from "./chat-context";
import { useEffect, useRef, useState } from "react";

const models = [
  "Gemini 2.5 Flash",
  "GPT-4o",
  "GPT-4o Mini",
  "Claude 3.5 Sonnet",
  "Claude 3 Haiku",
  "Llama 3.1 70B",
  "Llama 3.1 8B",
];

import { forwardRef } from "react";

type FileStatus = "uploading" | "success" | "error";

interface FileWithId {
  file: File;
  id: string;
  name: string;
}

export const ChatInput = forwardRef<HTMLDivElement>((props, ref) => {
  const {
    message,
    setMessage,
    selectedModel,
    setSelectedModel,
    sendMessage,
    isLoading,
    isStreaming,
  } = useChatContext();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [files, setFiles] = useState<FileWithId[]>([]);
  const [fileStatuses, setFileStatuses] = useState<Record<string, FileStatus>>(
    {}
  );
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      const newFileStatuses: Record<string, FileStatus> = {};

      // Create FileWithId objects with temporary IDs
      const filesWithIds: FileWithId[] = newFiles.map((file) => ({
        file,
        id: "", // Will be updated after upload
        name: file.name,
      }));

      newFiles.forEach((file) => {
        newFileStatuses[file.name] = "uploading";
      });

      setFiles((prevFiles) => [...prevFiles, ...filesWithIds]);
      setFileStatuses((prevStatuses) => ({
        ...prevStatuses,
        ...newFileStatuses,
      }));

      for (let i = 0; i < newFiles.length; i++) {
        const file = newFiles[i];
        const formData = new FormData();
        formData.append("file", file);

        try {
          const response = await fetch("/api/rag/upload", {
            method: "POST",
            body: formData,
          });

          if (!response.ok) {
            throw new Error("File upload failed");
          }

          const result = await response.json();
          if (result.success) {
            // Update the file with the actual ID from server
            setFiles((prevFiles) =>
              prevFiles.map((f) =>
                f.name === file.name && f.id === ""
                  ? { ...f, id: result.fileId }
                  : f
              )
            );

            setFileStatuses((prevStatuses) => ({
              ...prevStatuses,
              [file.name]: "success",
            }));
          } else {
            throw new Error("File upload failed");
          }
        } catch (error) {
          console.error(error);
          setFileStatuses((prevStatuses) => ({
            ...prevStatuses,
            [file.name]: "error",
          }));
        }
      }
    }
  };

  const handleRemoveFile = async (index: number) => {
    const fileToRemove = files[index];
    const { id: fileId, name: fileName } = fileToRemove;

    // If file doesn't have an ID yet (still uploading), just remove from UI
    if (!fileId) {
      setFiles((prevFiles) => prevFiles.filter((_, i) => i !== index));
      setFileStatuses((prevStatuses) => {
        const newStatuses = { ...prevStatuses };
        delete newStatuses[fileName];
        return newStatuses;
      });
      return;
    }

    try {
      const response = await fetch(
        `/api/rag/delete?fileId=${encodeURIComponent(fileId)}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("File deletion failed");
      }

      const result = await response.json();
      if (result.success) {
        setFiles((prevFiles) => prevFiles.filter((_, i) => i !== index));
        setFileStatuses((prevStatuses) => {
          const newStatuses = { ...prevStatuses };
          delete newStatuses[fileName];
          return newStatuses;
        });
      } else {
        throw new Error("File deletion failed");
      }
    } catch (error) {
      console.error(error);
      setFileStatuses((prevStatuses) => ({
        ...prevStatuses,
        [fileName]: "error",
      }));
    }
  };

  const handleSend = () => {
    if (message.trim() && !isLoading && !isStreaming) {
      sendMessage(message);
      setMessage("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      const scrollHeight = textarea.scrollHeight;
      const lineHeight = 24; // Approximate line height in pixels
      const maxHeight = lineHeight * 13; // 13 lines

      if (scrollHeight <= maxHeight) {
        textarea.style.height = `${scrollHeight}px`;
        textarea.style.overflowY = "hidden";
      } else {
        textarea.style.height = `${maxHeight}px`;
        textarea.style.overflowY = "auto";
      }
    }
  }, [message, files]);

  const renderFileIcon = (fileName: string) => {
    const status = fileStatuses[fileName];
    switch (status) {
      case "success":
        return <CheckCircle2 className="size-4 text-green-500" />;
      case "error":
        return <XCircle className="size-4 text-red-500" />;
      default:
        return <Loader2 className="size-4 animate-spin" />;
    }
  };

  return (
    <div ref={ref} className="absolute bottom-0 left-0 right-0 ">
      <div className="max-w-3xl mx-auto">
        {/* Light gray wrapper */}
        <div className="bg-gray-200/50 dark:bg-background/50 rounded-t-3xl p-2 backdrop-blur-sm">
          {/* Translucent chat input with blur effect */}
          <div className="bg-white/30 dark:bg-background/30 border border-white/20 dark:border-gray-600/20 rounded-2xl shadow-2xl backdrop-blur-lg">
            <div className="p-4">
              {files.length > 0 && (
                <div className="flex flex-wrap gap-2 pb-2">
                  {files.map((file, index) => (
                    <div
                      key={index}
                      className="bg-secondary flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
                    >
                      {renderFileIcon(file.name)}
                      <span className="max-w-[120px] truncate">
                        {file.name}
                      </span>
                      <button
                        onClick={() => handleRemoveFile(index)}
                        className="hover:bg-secondary/50 rounded-full p-1"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-4">
                <div className="flex-1 py-0.5">
                  <Textarea
                    ref={textareaRef}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type your message here..."
                    onKeyDown={handleKeyDown}
                    rows={2}
                    disabled={isLoading || isStreaming}
                    className="min-h-[48px] border-none shadow-none resize-none  outline-none bg-transparent placeholder:justify-center placeholder:flex placeholder:items-center dark:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 focus:outline-none p-0 placeholder:text-gray-500/70 dark:placeholder:text-gray-400/70 leading-6"
                  />
                </div>
              </div>

              <Separator className="my-3 bg-stone-300/20 dark:bg-gray-600/20" />

              {/* Bottom Controls */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-2 hover:bg-white/20 dark:hover:bg-gray-700/30 text-gray-500/80 dark:text-gray-400/80"
                        disabled={isLoading || isStreaming}
                      >
                        <span>{selectedModel}</span>
                        <ChevronDown className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-48">
                      {models.map((model) => (
                        <DropdownMenuItem
                          key={model}
                          onClick={() => setSelectedModel(model)}
                          className={selectedModel === model ? "bg-accent" : ""}
                        >
                          {model}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <input
                    type="file"
                    ref={uploadInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    multiple
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 w-8 p-0 rounded-full bg-white/20 dark:bg-gray-700/20 border-white/30 dark:border-gray-600/30 hover:bg-white/30 dark:hover:bg-gray-600/30 text-gray-500/80 dark:text-gray-400/80"
                    disabled={isLoading || isStreaming}
                    onClick={() => uploadInputRef.current?.click()}
                  >
                    <Paperclip className="w-4 h-4" />
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    disabled={!message.trim() || isLoading || isStreaming}
                    onClick={handleSend}
                    size="icon" //"w-full bg-blue-500/30 hover:bg-blue-500/40 border border-blue-500/20 text-blue-950 dark:text-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    className="bg-blue-500/30 hover:bg-blue-500/40  border border-blue-500/20 text-blue-950 dark:text-blue-50 disabled:opacity-50 rounded-lg transition-all hover:scale-105 dark:hover:bg-blue h-10 w-10 flex-shrink-0"
                  >
                    <ArrowUp className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
ChatInput.displayName = "ChatInput";