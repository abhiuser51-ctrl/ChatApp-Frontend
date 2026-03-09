import { useState, useRef, useEffect } from "react";
import { useChatStore } from "../../stores/chatStore";
import { useAuthStore } from "../../stores/authStore";
import { useChannelStore } from "../../stores/channelStore";
import { format } from "date-fns";
import {
  Smile,
  MessageSquare,
  Edit,
  Trash2,
  Pin,
  PinOff,
  Archive,
  ArchiveRestore,
  FileText,
  Download,
  Image as ImageIcon,
  File,
  FileArchive,
  FileCode,
  Film,
  Music,
  MoreVertical,
  Copy,
  Check,
} from "lucide-react";
import { Avatar } from "./MemberAvatarGroup";
import EmojiPicker from "emoji-picker-react";
import { isCloudinaryUrl, getThumbnailUrl } from "../../config/cloudinary";
import toast from "react-hot-toast";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🎉", "🚀", "👀"];
const SKIN_TONE_MODIFIERS_REGEX = /[\u{1F3FB}-\u{1F3FF}]/gu;
const REACTION_NORMALIZATION_MAP = {
  "❤": "❤️",
};

function normalizeReactionEmoji(emoji) {
  if (!emoji) return "";
  return emoji.replace(SKIN_TONE_MODIFIERS_REGEX, "").replace(/\uFE0F/g, "");
}

function isImage(mimeType) {
  return mimeType?.startsWith("image/");
}
function isVideo(mimeType) {
  return mimeType?.startsWith("video/");
}
function isAudio(mimeType) {
  return mimeType?.startsWith("audio/");
}

function formatFileSize(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let size = bytes;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function fileIcon(mimeType) {
  if (mimeType?.startsWith("image/")) return ImageIcon;
  if (mimeType?.startsWith("video/")) return Film;
  if (mimeType?.startsWith("audio/")) return Music;
  if (
    mimeType?.includes("pdf") ||
    mimeType?.includes("document") ||
    mimeType?.includes("word")
  )
    return FileText;
  if (
    mimeType?.includes("zip") ||
    mimeType?.includes("rar") ||
    mimeType?.includes("tar") ||
    mimeType?.includes("gzip")
  )
    return FileArchive;
  if (
    mimeType?.includes("json") ||
    mimeType?.includes("javascript") ||
    mimeType?.includes("xml")
  )
    return FileCode;
  return File;
}

function renderInlineFormatting(text) {
  if (!text) return [];

  const parts = text.split(
    /(\[[^\]]+\]\([^)]+\)|https?:\/\/\S+|\*\*[^*]+\*\*|~~[^~]+~~|<u>.*?<\/u>|_[^_]+_)/g,
  );

  return parts.map((part, index) => {
    if (!part) return null;

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={index}
          href={linkMatch[2]}
          target="_blank"
          rel="noreferrer"
          style={{ color: "var(--text-link)", textDecoration: "underline" }}
        >
          {linkMatch[1]}
        </a>
      );
    }

    const urlMatch = part.match(/^(https?:\/\/\S+)$/);
    if (urlMatch) {
      let url = urlMatch[1];
      let trailing = "";
      while (url && /[)\],.!?:;]$/.test(url)) {
        trailing = url.slice(-1) + trailing;
        url = url.slice(0, -1);
      }
      return (
        <span key={index}>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            style={{ color: "var(--text-link)", textDecoration: "underline" }}
          >
            {url}
          </a>
          {trailing}
        </span>
      );
    }

    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("_") && part.endsWith("_")) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("~~") && part.endsWith("~~")) {
      return <del key={index}>{part.slice(2, -2)}</del>;
    }
    if (part.startsWith("<u>") && part.endsWith("</u>")) {
      return <u key={index}>{part.slice(3, -4)}</u>;
    }

    return <span key={index}>{part}</span>;
  });
}

function renderMessageContent(content) {
  const text = content || "";
  const lines = text.split("\n");
  const rendered = [];

  let i = 0;
  while (i < lines.length) {
    const ordered = lines[i].match(/^(\d+)\.\s+(.*)$/);
    const bullet = lines[i].match(/^([\u2022-])\s+(.*)$/);

    if (ordered) {
      const items = [];
      let j = i;
      while (j < lines.length) {
        const m = lines[j].match(/^\d+\.\s+(.*)$/);
        if (!m) break;
        items.push(m[1]);
        j += 1;
      }
      rendered.push(
        <ol key={`ol-${i}`} className="list-decimal ml-6">
          {items.map((item, idx) => (
            <li key={`oli-${i}-${idx}`}>{renderInlineFormatting(item)}</li>
          ))}
        </ol>,
      );
      i = j;
      continue;
    }

    if (bullet) {
      const items = [];
      let j = i;
      while (j < lines.length) {
        const m = lines[j].match(/^([\u2022-])\s+(.*)$/);
        if (!m) break;
        items.push(m[2]);
        j += 1;
      }
      rendered.push(
        <ul key={`ul-${i}`} className="list-disc ml-6">
          {items.map((item, idx) => (
            <li key={`uli-${i}-${idx}`}>{renderInlineFormatting(item)}</li>
          ))}
        </ul>,
      );
      i = j;
      continue;
    }

    rendered.push(
      <div key={`line-${i}`}>{renderInlineFormatting(lines[i])}</div>,
    );
    i += 1;
  }

  return rendered;
}

export default function MessageItem({
  message,
  compact,
  onOpenThread,
  onOpenProfile,
  onOpenFilePreview,
}) {
  const { user } = useAuthStore();
  const { highlightedMessageId, clearHighlightedMessage } = useChannelStore();
  const {
    addReaction,
    removeReaction,
    addReactionLocal,
    removeReactionLocal,
    editMessage,
    deleteMessage,
    archiveMessage,
    unarchiveMessage,
    pinMessage,
    unpinMessage,
  } = useChatStore();
  const [showActions, setShowActions] = useState(false);
  const messageRef = useRef(null);
  const isHighlighted = highlightedMessageId === message._id;

  // Auto-clear highlight after 3 seconds
  useEffect(() => {
    if (isHighlighted) {
      const timer = setTimeout(() => {
        clearHighlightedMessage();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isHighlighted, clearHighlightedMessage]);

  // Scroll to highlighted message
  useEffect(() => {
    if (isHighlighted && messageRef.current) {
      messageRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [isHighlighted]);
  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [showQuickReactions, setShowQuickReactions] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef(null);

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getReactionUsers = (reaction) =>
    reaction?.users ?? reaction?.userIds ?? [];
  const hasReacted = (reaction, userId) =>
    getReactionUsers(reaction).some(
      (u) => u?.toString() === userId?.toString(),
    );
  const getReactionCount = (reaction) =>
    reaction?.count ?? getReactionUsers(reaction).length;

  const isOwn =
    message.authorId?._id === user?._id || message.authorId === user?._id;
  const isAdmin = user?.role === "admin";
  const canArchive = isOwn || isAdmin;
  const createdAtMs = message.createdAt
    ? new Date(message.createdAt).getTime()
    : Number.NaN;
  const withinEditWindow =
    !Number.isFinite(createdAtMs) || Date.now() - createdAtMs <= 15 * 60 * 1000;
  const canEdit = isOwn && withinEditWindow;
  const isSystem = message.contentType === "system" && !message.activityMeta;
  const authorName = message.authorId?.name || "FlowTask Bot";
  const authorData =
    typeof message.authorId === "object" ? message.authorId : null;
  const messageChannelId = message.channelId?._id || message.channelId;
  const time = format(new Date(message.createdAt), "h:mm a");

  const handleEdit = () => {
    if (editContent.trim() && editContent !== message.content) {
      editMessage(message._id, editContent);
    }
    setIsEditing(false);
  };

  const handleReaction = (emojiData) => {
    const rawEmoji =
      typeof emojiData === "string" ? emojiData : emojiData?.emoji;
    if (!rawEmoji || !user?._id) return;

    const normalized = normalizeReactionEmoji(rawEmoji);
    const canonical = REACTION_NORMALIZATION_MAP[normalized] || normalized;
    const emoji = canonical?.trim();
    if (!emoji) return;
    if (emoji.length > 32) {
      toast.error("Invalid reaction");
      return;
    }

    const existing = message.reactions?.find(
      (r) => r.emoji === emoji && hasReacted(r, user?._id),
    );
    if (existing) {
      removeReaction(message._id, emoji);
      removeReactionLocal(message._id, user?._id, emoji);
    } else {
      for (const r of message.reactions || []) {
        if (r.emoji !== emoji && hasReacted(r, user?._id)) {
          removeReactionLocal(message._id, user?._id, r.emoji);
        }
      }
      addReaction(message._id, emoji);
      addReactionLocal(message._id, user?._id, emoji);
    }
    setShowQuickReactions(false);
    setShowReactionPicker(false);
  };

  const handleCopy = () => {
    const text = message.content || message.text || "";
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    });
    setShowMenu(false);
  };

  if (isSystem) {
    return (
      <div className="flex items-center gap-3 py-2 px-5 my-1 animate-fade-in">
        <div
          className="flex-1 h-px"
          style={{ background: "var(--border-secondary)" }}
        />
        <p
          className="text-xs italic px-2"
          style={{ color: "var(--text-muted)" }}
        >
          {message.content}
        </p>
        <div
          className="flex-1 h-px"
          style={{ background: "var(--border-secondary)" }}
        />
      </div>
    );
  }

  return (
    <div
      ref={messageRef}
      className={`relative group ${isHighlighted ? "animate-message-highlight" : ""}`}
      style={{
        background: showActions
          ? "var(--bg-hover)"
          : isHighlighted
            ? "rgba(16, 185, 129, 0.15)"
            : "transparent",
        transition: "background var(--transition-fast)",
        borderLeft: isHighlighted
          ? "3px solid #10b981"
          : "3px solid transparent",
      }}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => {
        setShowActions(false);
        setShowMenu(false);
        setShowQuickReactions(false);
        setShowReactionPicker(false);
        setShowDeleteConfirm(false);
      }}
    >
      <div
        className={`flex gap-2.5 px-5 ${compact ? "py-0.5" : "pt-2 pb-0.5"}`}
      >
        {/* Avatar / Time gutter */}
        {!compact ? (
          <div
            className="cursor-pointer"
            onClick={() => onOpenProfile?.(authorData)}
          >
            <Avatar
              member={{
                name: authorName,
                avatar: authorData?.avatar,
              }}
              size={36}
            />
          </div>
        ) : (
          <div className="w-9 shrink-0 flex items-center justify-center">
            <span
              className="text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
              style={{ color: "var(--text-muted)" }}
            >
              {format(new Date(message.createdAt), "h:mm")}
            </span>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          {!compact && (
            <div className="flex items-baseline gap-2 mb-0.5 ">
              <span
                className="font-bold text-sm cursor-pointer hover:underline"
                style={{ color: "var(--text-black)" }}
                onClick={() => onOpenProfile?.(authorData)}
              >
                {authorName}
              </span>
              {message.contentType === "bot" && (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: "1px 5px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--accent-primary)",
                    color: "white",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  BOT
                </span>
              )}
              <span
                className="text-[11px] "
                style={{ color: "var(--text-muted)" }}
              >
                {time}
              </span>
              {message.isEdited && (
                <span
                  className="text-[10px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  (edited)
                </span>
              )}
              {message.isPinned && (
                <Pin size={11} style={{ color: "var(--accent-yellow)" }} />
              )}
              {message.isArchived && (
                <Archive size={12} className="text-emerald-400" />
              )}
            </div>
          )}

          {isEditing ? (
            <div className="mt-1">
              <input
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleEdit();
                  if (e.key === "Escape") setIsEditing(false);
                }}
                className="input-field"
                style={{ fontSize: 14, padding: "6px 10px" }}
                autoFocus
              />
              <p
                className="text-[11px] mt-1"
                style={{ color: "var(--text-muted)" }}
              >
                Enter to save · Escape to cancel
              </p>
            </div>
          ) : (
            <div
              className="message-content text-[15px] leading-relaxed text-black"
              style={{ color: "var(--text-primary)" }}
            >
              {renderMessageContent(message.content || message.text || "")}
            </div>
          )}

          {/* Attachments */}
          {message.attachments?.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {message.attachments.map((att, idx) =>
                isImage(att.mimeType) ? (
                  <div
                    key={att._id || idx}
                    className="rounded-lg overflow-hidden cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      border: "1px solid var(--border-primary)",
                      maxWidth: 320,
                    }}
                    onClick={() =>
                      onOpenFilePreview?.(att, message.attachments)
                    }
                  >
                    <img
                      src={
                        isCloudinaryUrl(att.thumbnailUrl || att.url)
                          ? getThumbnailUrl(att.thumbnailUrl || att.url)
                          : att.thumbnailUrl || att.url
                      }
                      alt={att.originalName}
                      className="max-h-60 object-cover"
                      loading="lazy"
                    />
                    <div
                      className="flex items-center gap-2 px-2 py-1 text-xs"
                      style={{
                        background: "var(--bg-secondary)",
                        color: "var(--text-muted)",
                      }}
                    >
                      <span className="truncate flex-1">
                        {att.originalName}
                      </span>
                      <span>{formatFileSize(att.fileSize)}</span>
                    </div>
                  </div>
                ) : isVideo(att.mimeType) ? (
                  <div
                    key={att._id || idx}
                    className="file-card"
                    onClick={() =>
                      onOpenFilePreview?.(att, message.attachments)
                    }
                  >
                    <Film
                      size={24}
                      style={{ color: "var(--accent-purple)", flexShrink: 0 }}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-sm font-medium truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {att.originalName}
                      </p>
                      <p
                        className="text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {formatFileSize(att.fileSize)}
                      </p>
                    </div>
                    <Download
                      size={14}
                      style={{ color: "var(--text-muted)" }}
                    />
                  </div>
                ) : isAudio(att.mimeType) ? (
                  <div
                    key={att._id || idx}
                    className="file-card"
                    onClick={() =>
                      onOpenFilePreview?.(att, message.attachments)
                    }
                  >
                    <Music
                      size={24}
                      style={{ color: "var(--accent-green)", flexShrink: 0 }}
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-sm font-medium truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {att.originalName}
                      </p>
                      <p
                        className="text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {formatFileSize(att.fileSize)}
                      </p>
                    </div>
                    <Download
                      size={14}
                      style={{ color: "var(--text-muted)" }}
                    />
                  </div>
                ) : (
                  <div
                    key={att._id || idx}
                    className="file-card"
                    onClick={() =>
                      onOpenFilePreview?.(att, message.attachments)
                    }
                  >
                    {(() => {
                      const FIcon = fileIcon(att.mimeType);
                      return (
                        <FIcon
                          size={24}
                          style={{
                            color: "var(--accent-primary)",
                            flexShrink: 0,
                          }}
                        />
                      );
                    })()}
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-sm font-medium truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {att.originalName}
                      </p>
                      <p
                        className="text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {formatFileSize(att.fileSize)}
                      </p>
                    </div>
                    <Download
                      size={14}
                      style={{ color: "var(--text-muted)" }}
                    />
                  </div>
                ),
              )}
            </div>
          )}

          {/* Reactions */}
          {message.reactions?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {message.reactions.map((reaction) => (
                <button
                  key={reaction.emoji}
                  onClick={() => handleReaction(reaction.emoji)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs cursor-pointer transition-all"
                  style={{
                    background: hasReacted(reaction, user?._id)
                      ? "rgba(18, 100, 163, 0.3)"
                      : "var(--bg-hover)",
                    border: `1px solid ${hasReacted(reaction, user?._id) ? "var(--accent-primary)" : "var(--border-secondary)"}`,
                    color: "var(--text-primary)",
                  }}
                >
                  {reaction.emoji} {getReactionCount(reaction)}
                </button>
              ))}
            </div>
          )}

          {/* Thread link */}
          {message.replyCount > 0 && (
            <button
              onClick={() =>
                onOpenThread?.({
                  rootMessageId: message._id,
                  channelId: messageChannelId,
                })
              }
              className="flex items-center gap-1.5 mt-1.5 text-xs cursor-pointer py-1 px-2 rounded-md transition-colors"
              style={{
                color: "var(--text-link)",
                background: "transparent",
                border: "none",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "var(--bg-hover)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = "transparent")
              }
            >
              <MessageSquare size={13} />
              <span className="font-medium">
                {message.replyCount}{" "}
                {message.replyCount === 1 ? "reply" : "replies"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Action Bar (hover) - Same as before */}
      {showActions && !isEditing && (
        <div className="absolute -top-3.5 right-5 z-10 animate-fade-in-scale flex flex-col items-end gap-1">
          <div
            className="flex items-center gap-0.5 px-1 py-0.5 rounded-lg"
            style={{
              background: "var(--bg-secondary)",
              border: "1px solid var(--border-primary)",
              boxShadow: "var(--shadow-md)",
            }}
          >
            <ActionButton
              icon={Smile}
              title="Add reaction"
              onClick={() => {
                setShowQuickReactions((prev) => !prev);
                setShowReactionPicker(false);
                setShowDeleteConfirm(false);
              }}
            />
            <ActionButton
              icon={MessageSquare}
              title="Reply in thread"
              onClick={() => {
                setShowDeleteConfirm(false);
                onOpenThread?.({
                  rootMessageId: message._id,
                  channelId: messageChannelId,
                });
              }}
            />
            {isOwn && (
              <ActionButton
                icon={Edit}
                title={
                  canEdit
                    ? "Edit"
                    : "You can edit messages only within 15 minutes"
                }
                disabled={!canEdit}
                onClick={() => {
                  if (!canEdit) {
                    toast.error("You can edit messages only within 15 minutes");
                    return;
                  }
                  setShowDeleteConfirm(false);
                  setEditContent(message.content);
                  setIsEditing(true);
                }}
              />
            )}
            {isOwn && (
              <ActionButton
                icon={Trash2}
                title="Delete"
                danger
                onClick={() => {
                  setShowDeleteConfirm((v) => !v);
                  setShowQuickReactions(false);
                  setShowReactionPicker(false);
                }}
              />
            )}
            {/* Three dots menu */}
            <ActionButton
              icon={MoreVertical}
              title="More"
              onClick={() => setShowMenu(!showMenu)}
            />
          </div>

          {/* Three dots popup menu */}
          {showMenu && (
            <div
              ref={menuRef}
              className="absolute right-0 top-10 min-w-[140px] rounded-lg py-1 animate-fade-in-scale z-20"
              style={{
                background: "var(--bg-secondary)",
                border: "1px solid var(--border-primary)",
                boxShadow: "var(--shadow-lg)",
              }}
            >
              <MenuButton
                icon={copied ? Check : Copy}
                label={copied ? "Copied!" : "Copy"}
                onClick={handleCopy}
              />
              {canArchive && (
                <MenuButton
                  icon={message.isArchived ? ArchiveRestore : Archive}
                  label={message.isArchived ? "Unsaved" : "Saved"}
                  onClick={() => {
                    setShowMenu(false);
                    if (message.isArchived) {
                      unarchiveMessage(message._id, message.channelId);
                    } else {
                      archiveMessage(message._id, message.channelId);
                    }
                  }}
                />
              )}
              <MenuButton
                icon={message.isPinned ? PinOff : Pin}
                label={message.isPinned ? "Unpin" : "Pin"}
                onClick={() => {
                  setShowMenu(false);
                  if (message.isPinned) {
                    unpinMessage(message._id, messageChannelId);
                  } else {
                    pinMessage(message._id, messageChannelId);
                  }
                }}
              />
            </div>
          )}

          {showDeleteConfirm && (
            <div
              className="animate-fade-in-scale"
              style={{
                background: "var(--bg-secondary)",
                border: "1px solid var(--border-primary)",
                boxShadow: "var(--shadow-lg)",
                borderRadius: "var(--radius-lg)",
                padding: 10,
                marginTop: 6,
                maxWidth: 240,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--text-primary)",
                  marginBottom: 8,
                }}
              >
                Delete this message?
              </div>
              <div
                style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}
              >
                <button
                  type="button"
                  className="btn-ghost"
                  style={{
                    padding: "6px 10px",
                    fontSize: 12,
                    borderRadius: "var(--radius-md)",
                  }}
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{
                    padding: "6px 10px",
                    fontSize: 12,
                    borderRadius: "var(--radius-md)",
                    background: "var(--accent-red)",
                  }}
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    deleteMessage(message._id, message.channelId);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          )}

          {showQuickReactions && (
            <div
              className="flex items-center gap-1 px-1.5 py-1 rounded-lg"
              style={{
                background: "var(--bg-secondary)",
                border: "1px solid var(--border-primary)",
                boxShadow: "var(--shadow-md)",
              }}
            >
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="h-7 min-w-7 px-1 rounded-md cursor-pointer transition-colors"
                  style={{ background: "transparent", border: "none" }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = "var(--bg-hover)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "transparent")
                  }
                  onClick={() => handleReaction(emoji)}
                  title={`React with ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                className="h-7 min-w-7 px-1 rounded-md cursor-pointer transition-colors text-xs font-semibold"
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--text-muted)",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "var(--bg-hover)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "transparent")
                }
                onClick={() => setShowReactionPicker((prev) => !prev)}
                title="More emojis"
              >
                +
              </button>
            </div>
          )}
        </div>
      )}

      {/* Reaction Picker */}
      {showReactionPicker && (
        <div
          className="absolute -top-3 right-5 z-20"
          style={{ position: "absolute" }}
        >
          <EmojiPicker
            onEmojiClick={(emoji) => handleReaction(emoji)}
            onClose={() => setShowReactionPicker(false)}
            skinTonesDisabled
            position="top"
          />
        </div>
      )}
    </div>
  );
}

function ActionButton({ icon: Icon, title, onClick, danger, disabled }) {
  return (
    <button
      className="p-1.5 rounded-md cursor-pointer transition-colors"
      style={{
        color: danger ? "var(--accent-red)" : "var(--text-muted)",
        background: "transparent",
        border: "none",
        opacity: disabled ? 0.45 : 1,
        cursor: disabled ? "not-allowed" : "pointer",
      }}
      onClick={disabled ? undefined : onClick}
      disabled={!!disabled}
      title={title}
      onMouseEnter={(e) =>
        (e.currentTarget.style.background = "var(--bg-hover)")
      }
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <Icon size={15} />
    </button>
  );
}

function MenuButton({ icon: Icon, label, onClick }) {
  return (
    <button
      className="w-full flex items-center gap-3 px-3 py-2 text-sm cursor-pointer transition-colors text-left"
      style={{
        color: "var(--text-primary)",
        background: "transparent",
        border: "none",
      }}
      onClick={onClick}
      onMouseEnter={(e) =>
        (e.currentTarget.style.background = "var(--bg-hover)")
      }
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <Icon size={16} />
      {label}
    </button>
  );
}
