import { useAction, useMutation, useQuery } from "convex/react";
import {
  BookOpen,
  Globe,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextareaWithMic } from "@/components/ui/textarea-with-mic";
import { type TranslationKey, useLanguage } from "@/i18n";
import { notify } from "@/lib/toast";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

interface ChatSidebarProps {
  engagementId: Id<"engagements">;
  stage: string;
  isOpen: boolean;
  onClose: () => void;
  /** Viewers are read-only; commenters/editors/owner can chat. */
  canSend?: boolean;
  isOwner?: boolean;
}

export function ChatSidebar({
  engagementId,
  stage,
  isOpen,
  onClose,
  canSend = true,
  isOwner = true,
}: ChatSidebarProps) {
  const { t, lang } = useLanguage();
  const stageLabels: Record<string, string> = {
    scoping: t("dashboard.stage.scoping"),
    frameworks: t("dashboard.stage.frameworks"),
    hypothesis: t("dashboard.stage.hypothesis"),
    analysis: t("dashboard.stage.analysis"),
    synthesis: t("dashboard.stage.synthesis"),
    communication: t("dashboard.stage.communication"),
    export: t("dashboard.stage.export"),
  };
  const messages = useQuery(api.chat.list, { engagementId });
  const sendMessage = useAction(api.chat.sendMessage);
  const clearHistory = useMutation(api.chat.clearHistory);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [researchMode, setResearchMode] = useState(false);
  const [showPromptLib, setShowPromptLib] = useState(false);
  const promptLibrary = useQuery(api.promptLibrary.list) ?? [];
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages?.length]);

  // Focus textarea when sidebar opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => textareaRef.current?.focus(), 200);
    }
  }, [isOpen]);

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setInput("");
    setSending(true);
    try {
      const result = await sendMessage({
        engagementId,
        message: trimmed,
        stage,
        researchMode,
      });
      if (!result.success) {
        notify.error(t("common.toast.error"));
      }
    } catch (err) {
      notify.error(t("common.toast.error"));
    } finally {
      setSending(false);
    }
  }, [input, sending, sendMessage, engagementId, stage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClear = async () => {
    if (confirm(t("dashboard.chatClearConfirm"))) {
      await clearHistory({ engagementId });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-0 bottom-0 w-[420px] max-w-[90vw] bg-background border-l shadow-2xl z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
        <div className="flex items-center gap-2">
          <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Sparkles className="size-4 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">
              {t("dashboard.chatConsultant")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t("dashboard.chatStage", {
                stage: stageLabels[stage] ?? stage,
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {isOwner && (
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={handleClear}
              title={t("dashboard.chatClearHistory")}
              aria-label={t("dashboard.chatClearHistory")}
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {(!messages || messages.length === 0) && !sending && (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="size-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <MessageSquare className="size-6 text-primary" />
            </div>
            <h4 className="font-semibold text-sm mb-2">
              {t("dashboard.chatEmptyTitle")}
            </h4>
            <p className="text-xs text-muted-foreground mb-4">
              {t("dashboard.chatEmptyDesc")}
            </p>
            <div className="space-y-2 w-full">
              {getStageStarters(stage, t).map((starter, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setInput(starter);
                    textareaRef.current?.focus();
                  }}
                  className="w-full text-left text-xs px-3 py-2 rounded-lg border bg-muted/50 hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages?.map(msg => (
          <ChatBubble
            key={msg._id}
            role={msg.role}
            content={msg.content}
            timestamp={msg.timestamp}
          />
        ))}

        {sending && (
          <div className="flex items-start gap-2">
            <div className="size-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="size-3 text-primary" />
            </div>
            <div className="bg-muted rounded-lg rounded-tl-none px-3 py-2">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-3 animate-spin" />
                {t("dashboard.chatThinking")}
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      {!canSend ? (
        <div className="border-t p-3 text-center text-xs text-muted-foreground">
          {t("dashboard.chatViewerNotice")}
        </div>
      ) : (
        <div className="border-t p-3">
          <div className="flex items-center gap-2 mb-2">
            <button
              onClick={() => setResearchMode(!researchMode)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                researchMode
                  ? "bg-info/10 text-info border border-info/40"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
              title={t("dashboard.chatResearchModeTitle")}
            >
              <Globe className="size-3" />
              {researchMode
                ? t("dashboard.chatResearchModeOn")
                : t("dashboard.chatResearchMode")}
            </button>
            <button
              onClick={() => setShowPromptLib(!showPromptLib)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                showPromptLib
                  ? "bg-violet-500/10 text-violet-600 border border-violet-300 dark:border-violet-800"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
              title={t("dashboard.chatPromptsTitle")}
            >
              <BookOpen className="size-3" />
              {t("dashboard.chatPrompts")}
            </button>
          </div>
          {/* Prompt Library Dropdown */}
          {showPromptLib && (
            <div className="mb-2 max-h-[140px] overflow-y-auto border rounded-lg bg-muted/30 p-1.5 space-y-0.5">
              {promptLibrary.map((p, i) => (
                <button
                  key={p._id ?? i}
                  onClick={() => {
                    setInput(p.prompt);
                    setShowPromptLib(false);
                    textareaRef.current?.focus();
                  }}
                  className="w-full text-left text-xs px-2.5 py-1.5 rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                >
                  <span className="font-medium text-foreground">{p.title}</span>
                  <span className="ml-1.5 text-xs opacity-60">
                    ({p.category})
                  </span>
                </button>
              ))}
              {promptLibrary.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-2">
                  {t("dashboard.chatNoPrompts")}
                </p>
              )}
            </div>
          )}
          <div className="flex gap-2">
            <div className="flex-1">
              <TextareaWithMic
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  researchMode
                    ? t("dashboard.chatPlaceholderResearch")
                    : t("dashboard.chatPlaceholder")
                }
                rows={2}
                className="resize-none text-sm"
                disabled={sending}
                captureOptions={{ language: lang }}
                onTranscription={text => {
                  setInput(prev => {
                    const trimmed = prev.trim();
                    return trimmed ? `${trimmed} ${text}` : text;
                  });
                }}
              />
            </div>
            <Button
              size="icon"
              className="size-10 shrink-0 self-end"
              aria-label={t("dashboard.chatSend")}
              onClick={handleSend}
              disabled={!input.trim() || sending}
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-1.5 text-center">
            {t("dashboard.chatEnterHint")}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Chat Bubble ──────────────────────────────────────────────────────

function ChatBubble({
  role,
  content,
  timestamp,
}: {
  role: string;
  content: string;
  timestamp: number;
}) {
  const { t, formatDate } = useLanguage();
  const isUser = role === "user";
  const time = formatDate(timestamp, {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      className={`flex items-start gap-2 ${isUser ? "flex flex-row-reverse" : ""}`}
    >
      <div
        className={`size-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
          isUser ? "bg-primary text-primary-foreground" : "bg-primary/10"
        }`}
      >
        {isUser ? (
          <span className="text-xs font-bold">
            {t("dashboard.chatYouInitial")}
          </span>
        ) : (
          <Sparkles className="size-3 text-primary" />
        )}
      </div>
      <div
        className={`max-w-[85%] rounded-lg px-3 py-2 ${
          isUser
            ? "bg-primary text-primary-foreground rounded-tr-none"
            : "bg-muted rounded-tl-none"
        }`}
      >
        <div className="text-xs whitespace-pre-wrap break-words leading-relaxed chat-content">
          <MarkdownContent content={content} isUser={isUser} />
        </div>
        <div
          className={`text-xs mt-1 ${
            isUser ? "text-primary-foreground/60" : "text-muted-foreground"
          }`}
        >
          {time}
        </div>
      </div>
    </div>
  );
}

// ─── Simple Markdown Renderer ─────────────────────────────────────────

function MarkdownContent({
  content,
  isUser,
}: {
  content: string;
  isUser: boolean;
}) {
  // Simple markdown: **bold**, *italic*, bullet points, numbered lists
  const lines = content.split("\n");

  return (
    <>
      {lines.map((line, i) => {
        // Bullet points
        if (line.match(/^[-•]\s/)) {
          return (
            <div key={i} className="flex items-start gap-1.5 ml-1 my-0.5">
              <span className="text-xs mt-1">•</span>
              <span>{renderInline(line.replace(/^[-•]\s/, ""), isUser)}</span>
            </div>
          );
        }
        // Numbered lists
        const numMatch = line.match(/^(\d+)\.\s/);
        if (numMatch) {
          return (
            <div key={i} className="flex items-start gap-1.5 ml-1 my-0.5">
              <span className="text-xs font-semibold w-3 shrink-0">
                {numMatch[1]}.
              </span>
              <span>{renderInline(line.replace(/^\d+\.\s/, ""), isUser)}</span>
            </div>
          );
        }
        // Headers (### or ##)
        if (line.match(/^#{1,3}\s/)) {
          return (
            <div key={i} className="font-semibold mt-1.5 mb-0.5">
              {renderInline(line.replace(/^#{1,3}\s/, ""), isUser)}
            </div>
          );
        }
        // Empty line
        if (line.trim() === "") {
          return <div key={i} className="h-1.5" />;
        }
        // Regular text
        return <div key={i}>{renderInline(line, isUser)}</div>;
      })}
    </>
  );
}

function renderInline(text: string, isUser: boolean): React.ReactNode {
  // Bold: **text** or __text__
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong
          key={i}
          className={isUser ? "font-bold" : "font-semibold text-foreground"}
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

// ─── Stage-specific conversation starters ─────────────────────────────

function getStageStarters(
  stage: string,
  t: (key: TranslationKey) => string,
): string[] {
  const starters: Record<string, TranslationKey[]> = {
    scoping: [
      "dashboard.chat.starter.scoping1",
      "dashboard.chat.starter.scoping2",
      "dashboard.chat.starter.scoping3",
    ],
    frameworks: [
      "dashboard.chat.starter.frameworks1",
      "dashboard.chat.starter.frameworks2",
      "dashboard.chat.starter.frameworks3",
    ],
    hypothesis: [
      "dashboard.chat.starter.hypothesis1",
      "dashboard.chat.starter.hypothesis2",
      "dashboard.chat.starter.hypothesis3",
    ],
    analysis: [
      "dashboard.chat.starter.analysis1",
      "dashboard.chat.starter.analysis2",
      "dashboard.chat.starter.analysis3",
    ],
    synthesis: [
      "dashboard.chat.starter.synthesis1",
      "dashboard.chat.starter.synthesis2",
      "dashboard.chat.starter.synthesis3",
    ],
    communication: [
      "dashboard.chat.starter.communication1",
      "dashboard.chat.starter.communication2",
      "dashboard.chat.starter.communication3",
    ],
    export: [
      "dashboard.chat.starter.export1",
      "dashboard.chat.starter.export2",
    ],
  };

  return (starters[stage] || starters.scoping).map(key => t(key));
}
