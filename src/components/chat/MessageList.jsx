import React, { useEffect, useRef, useState, Fragment } from "react";
import { useChatStore } from "../../stores/chatStore";
import MessageItem from "./MessageItem";
import ActivityMessage from "./ActivityMessage";
import { MessageCircle, ChevronDown, Pin } from "lucide-react";

export default function MessageList({
  channelId,
  onOpenThread,
  onOpenProfile,
  onOpenFilePreview,
}) {
  const { messagesByChannel, isLoadingMessages } = useChatStore();
  const messagesEndRef = useRef(null);
  const containerRef = useRef(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [activePinnedIndex, setActivePinnedIndex] = useState(0);

  const messages = messagesByChannel[channelId] || [];
  const visibleMessages = messages.filter((m) => !m.threadId);
  
  const pinnedMessages = visibleMessages.filter((m) => m.isPinned);
  
  // Check if there's a pending message (user just sent)
  const hasPendingMessage = visibleMessages.some((m) => m.pending);

  // Handle scroll to detect if user is near bottom
  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
    setShowScrollButton(!isNearBottom);
  };

  // Auto-scroll logic - always scroll to bottom on initial load
  useEffect(() => {
    if (!messagesEndRef.current) return;

    const timer = setTimeout(() => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior: 'auto' });
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [channelId, visibleMessages.length]);

  // Scroll to bottom function for the button
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Scroll to a specific pinned message
  const scrollToMessage = (messageId) => {
    const element = document.getElementById(`message-${messageId}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      // Highlight the message briefly
      element.classList.add("animate-message-highlight");
      setTimeout(() => {
        element.classList.remove("animate-message-highlight");
      }, 3000);
    }
  };

  const isActivityMessage = (msg) => {
    return (
      msg.contentType === "activity" ||
      msg.contentType === "system" ||
      msg.contentType === "bot"
    );
  };

  // Track initial load vs pagination load
  const isInitialLoad = isLoadingMessages && visibleMessages.length === 0;

  if (isInitialLoad) {
    return (
      <div className="flex-1 overflow-hidden" style={{ padding: "16px 20px" }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <MessageSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (!isLoadingMessages && visibleMessages.length === 0) {
    return (
      <div className="flex-1 overflow-hidden">
        <EmptyState />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Fixed Pinned Messages Bar */}
      {pinnedMessages.length > 0 && (
        <div 
          className="flex-shrink-0 px-4 py-2 border-b"
          style={{ 
            background: 'var(--bg-secondary)',
            borderColor: 'var(--border-secondary)'
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <Pin size={14} style={{ color: 'var(--accent-yellow)' }} />
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Pinned {pinnedMessages.length > 1 ? `(${pinnedMessages.length})` : ''}
            </span>
          </div>
          
          {/* Pinned messages preview - clickable to scroll */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {pinnedMessages.slice(0, 5).map((msg, idx) => (
              <button
                key={msg._id}
                onClick={() => scrollToMessage(msg._id)}
                className="flex-shrink-0 px-3 py-2 rounded-lg text-left transition-all hover:opacity-80"
                style={{
                  background: idx === activePinnedIndex ? 'var(--bg-hover)' : 'var(--bg-primary)',
                  border: '1px solid var(--border-primary)',
                  maxWidth: 200,
                }}
              >
                <div className="flex items-center gap-1 mb-1">
                  <span className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                    {msg.authorId?.name || 'Unknown'}
                  </span>
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  {msg.content?.substring(0, 50) || msg.text?.substring(0, 50) || 'Attachment'}
                  {(msg.content?.length > 50 || msg.text?.length > 50) && '...'}
                </div>
              </button>
            ))}
            
            {/* Show more indicator if more than 5 */}
            {pinnedMessages.length > 5 && (
              <button
                onClick={() => scrollToMessage(pinnedMessages[activePinnedIndex]?._id)}
                className="flex-shrink-0 px-3 py-2 rounded-lg text-center"
                style={{
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border-primary)',
                }}
              >
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  +{pinnedMessages.length - 5} more
                </span>
              </button>
            )}
          </div>
        </div>
      )}
      
      {/* Messages List */}
      <div 
        className="flex-1 overflow-y-auto px-6 py-4 space-y-3" 
        ref={containerRef} 
        onScroll={handleScroll}
      >
        {visibleMessages.map((message, index) => {
          const isActivity = isActivityMessage(message);
          const prevMsg = index > 0 ? visibleMessages[index - 1] : null;
          const isCompact =
            prevMsg &&
            prevMsg.authorId === message.authorId &&
            !isActivity &&
            !isActivityMessage(prevMsg) &&
            new Date(message.createdAt) - new Date(prevMsg.createdAt) < 300000;

          const showDateSeparator =
            index === 0 ||
            new Date(visibleMessages[index - 1].createdAt).toDateString() !==
              new Date(message.createdAt).toDateString();

          return (
            <Fragment key={message._id || index}>
              {showDateSeparator && (
                <div className="flex justify-center my-4 border-t border-gray-300">
                  <span className="px-5 py-1 bg-gray-200/55 text-black text-[15px] rounded-full border border-white/5 ">
                    {formatMessageDate(message.createdAt)}
                  </span>
                </div>
              )}

              <div id={`message-${message._id}`}>
                {isActivity ? (
                  <ActivityMessage message={message} />
                ) : (
                  <MessageItem
                    message={message}
                    compact={isCompact}
                    onOpenThread={onOpenThread}
                    onOpenProfile={onOpenProfile}
                    onOpenFilePreview={onOpenFilePreview}
                  />
                )}
              </div>
            </Fragment>
          );
        })}
        <div ref={messagesEndRef} />
        
        {/* Scroll to bottom button */}
        {showScrollButton && visibleMessages.length > 0 && (
          <button
            onClick={scrollToBottom}
            className="fixed bottom-24 left-1/2 transform -translate-x-1/2 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 transition-all animate-fade-in z-10"
            style={{ 
              background: 'var(--accent-primary)',
            }}
          >
            <ChevronDown size={16} />
            <span style={{ fontSize: 13 }}>New messages</span>
          </button>
        )}
      </div>
    </div>
  );
}

function MessageSkeleton() {
  return (
    <div
      style={{ display: "flex", gap: 10, padding: "6px 0" }}
      className="animate-fade-in"
    >
      <div
        className="skeleton"
        style={{
          width: 36,
          height: 36,
          borderRadius: "var(--radius-lg)",
          flexShrink: 0,
        }}
      />
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
          <div className="skeleton" style={{ width: 100, height: 14 }} />
          <div className="skeleton" style={{ width: 48, height: 14 }} />
        </div>
        <div
          className="skeleton"
          style={{ width: "70%", height: 14, marginBottom: 4 }}
        />
        <div className="skeleton" style={{ width: "45%", height: 14 }} />
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div
      className="flex items-center justify-center h-full animate-fade-in"
      style={{ color: "var(--text-muted)" }}
    >
      <div className="text-center">
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: "var(--radius-xl)",
            background: "var(--bg-secondary)",
            border: "1px solid var(--border-secondary)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 12px",
          }}
        >
          <MessageCircle size={24} style={{ color: "var(--text-muted)" }} />
        </div>
        <p
          style={{
            fontWeight: 600,
            color: "var(--text-secondary)",
            marginBottom: 4,
          }}
        >
          No messages yet
        </p>
        <p style={{ fontSize: 13 }}>
          Start the conversation by sending a message below.
        </p>
      </div>
    </div>
  );
}

function formatMessageDate(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();

  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  if (isToday) return "Today";
  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

