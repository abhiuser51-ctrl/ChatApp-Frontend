import { useState, useRef, useCallback, useEffect } from "react";
import { useChatStore } from "../../stores/chatStore";
import { messageAPI } from "../../services/api";
import { emitTypingStart, emitTypingStop } from "../../services/socket";
import {
  Send,
  Plus,
  Smile,
  Bold,
  Italic,
  Underline,
  Type,
  Paperclip,
  Image as ImageIcon,
  Mic,
  X,
  FileText,
  Baseline,
  AtSign,
  ListOrdered,
  List,
} from "lucide-react";
import toast from "react-hot-toast";
import EmojiPicker from "emoji-picker-react";
import { isCloudinaryUrl, getPreviewUrl } from "../../config/cloudinary";
import ReactMarkdown from "react-markdown";

export default function MessageInput({ channelId, threadId, placeholder }) {
  const [content, setContent] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadingFiles, setUploadingFiles] = useState([]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showFormatting, setShowFormatting] = useState(true);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showLinkPopup, setShowLinkPopup] = useState(false);

  const { sendMessage } = useChatStore();
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const linkPopupRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const handleTyping = useCallback(() => {
    emitTypingStart(channelId);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStop(channelId);
    }, 3000);
  }, [channelId]);

  useEffect(() => {
    return () => {
      emitTypingStop(channelId);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [channelId]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        emojiPickerRef.current &&
        !emojiPickerRef.current.contains(event.target)
      ) {
        setShowEmoji(false);
      }
      if (
        linkPopupRef.current &&
        !linkPopupRef.current.contains(event.target)
      ) {
        setShowLinkPopup(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (pendingFiles.length + files.length > 50) {
      toast.error("Maximum 50 files per message");
      return;
    }

    const locals = files.map((f) => ({
      id: `${f.name}-${f.size}-${f.lastModified}`,
      originalName: f.name,
      mimeType: f.type,
      fileSize: f.size,
      previewUrl: f.type?.startsWith("image/") ? URL.createObjectURL(f) : null,
    }));
    setUploadingFiles(locals);
    setUploadPercent(0);

    setIsUploading(true);
    try {
      // Upload sequentially so progress increases per file (e.g., 1/5 => 20%, 2/5 => 40%, etc.).
      const totalFiles = files.length;
      const uploaded = [];

      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        const localId = locals[index]?.id;
        const base = Math.round((index / totalFiles) * 100);

        const formData = new FormData();
        formData.append("files", file);

        const { data } = await messageAPI.uploadFiles(channelId, formData, {
          onUploadProgress: (evt) => {
            const total = evt?.total || 0;
            const loaded = evt?.loaded || 0;
            if (total > 0) {
              const raw = Math.min(
                100,
                Math.max(0, Math.round((loaded * 100) / total)),
              );
              // Cap current file at 90% until server returns for that file.
              const current = Math.min(90, raw);
              const overall = Math.min(
                99,
                Math.round(base + (current / 100) * (100 / totalFiles)),
              );
              setUploadPercent(overall);
            }
          },
        });

        const returnedFiles = data?.data?.files || [];
        if (returnedFiles.length > 0) {
          uploaded.push(...returnedFiles);
        }

        // Mark this file fully done in the overall percentage.
        const done = Math.round(((index + 1) / totalFiles) * 100);
        setUploadPercent(Math.min(99, done));

        // Don't remove files here - keep them visible
        // We'll handle cleanup in finally block
      }

      setUploadPercent(100);
      if (uploaded.length > 0) {
        setPendingFiles((prev) => [...prev, ...uploaded]);
      }
    } catch (error) {
      toast.error(error.response?.data?.error?.message || "Upload failed");
    } finally {
      // Keep files visible for 2 seconds after upload completes
      setTimeout(() => {
        setIsUploading(false);
        setUploadPercent(0);
        for (const f of locals) {
          if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        }
        setUploadingFiles([]);
      }, 2000); // Increased from 250ms to 2000ms (2 seconds)

      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removePendingFile = (index) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const trimmed = content.trim();
    if (!trimmed && pendingFiles.length === 0) return;
    if (isSending) return;

    setIsSending(true);
    try {
      const attachments = pendingFiles.map((f) => ({
        fileName: f.fileName,
        originalName: f.originalName,
        mimeType: f.mimeType,
        fileSize: f.fileSize,
        url: f.url,
        thumbnailUrl: f.thumbnailUrl,
        source: f.source || "chat_upload",
      }));
      await sendMessage(channelId, trimmed || " ", {
        threadId,
        attachments: attachments.length > 0 ? attachments : undefined,
      });
      setContent("");
      setPendingFiles([]);
      emitTypingStop(channelId);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    } catch {
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  };

  const formatList = (type) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    let start = textarea.selectionStart;
    let end = textarea.selectionEnd;

    start = content.lastIndexOf("\n", start - 1) + 1;
    const nextBreak = content.indexOf("\n", end);
    end = nextBreak === -1 ? content.length : nextBreak;

    const before = content.substring(0, start);
    const block = content.substring(start, end);
    const after = content.substring(end);

    const lines = block.split("\n");
    let counter = 1;
    const formatted = lines.map((line) => {
      const clean = line.replace(/^\d+\.\s|^(•|-)\s/, "");
      if (type === "ordered") return `${counter++}. ${clean}`;
      if (type === "bullet") return `• ${clean}`;
      return line;
    });

    const newText = before + formatted.join("\n") + after;
    setContent(newText);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start, start + formatted.join("\n").length);
    }, 0);
  };

  const handleFormat = (prefix, suffix = prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = content.substring(start, end);
    const isWrapped =
      selectedText.startsWith(prefix) && selectedText.endsWith(suffix);

    let newValue;
    let newSelectionStart, newSelectionEnd;

    if (isWrapped) {
      const unwrappedText = selectedText.substring(
        prefix.length,
        selectedText.length - suffix.length,
      );
      newValue =
        content.substring(0, start) + unwrappedText + content.substring(end);
      newSelectionStart = start;
      newSelectionEnd = start + unwrappedText.length;
    } else {
      newValue =
        content.substring(0, start) +
        prefix +
        selectedText +
        suffix +
        content.substring(end);
      newSelectionStart = start + prefix.length;
      newSelectionEnd = newSelectionStart + selectedText.length;
    }

    setContent(newValue);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(newSelectionStart, newSelectionEnd);
    }, 0);
  };

  const handleTextareaChange = (e) => {
    const nextValue = e.target.value;
    setContent(nextValue);
    if (nextValue.trim()) {
      handleTyping();
    } else {
      emitTypingStop(channelId);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    }
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
  };

  const handleKeyDown = (e) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const cursorPos = textarea.selectionStart;

    if (e.key === "Enter" && !e.shiftKey) {
      const textBeforeCursor = content.substring(0, cursorPos);
      const lineStart = textBeforeCursor.lastIndexOf("\n") + 1;
      const currentLine = content.substring(lineStart, cursorPos);

      const orderedMatch = currentLine.match(/^(\d+)\.\s/);
      const bulletMatch = currentLine.match(/^(•|-)\s/);

      if (orderedMatch && currentLine.trim() === `${orderedMatch[1]}.`) {
        e.preventDefault();
        setContent(
          content.substring(0, lineStart) + content.substring(cursorPos),
        );
        return;
      }
      if (bulletMatch && currentLine.trim() === "•") {
        e.preventDefault();
        setContent(
          content.substring(0, lineStart) + content.substring(cursorPos),
        );
        return;
      }
      if (orderedMatch) {
        e.preventDefault();
        const nextNumber = parseInt(orderedMatch[1], 10) + 1;
        const insertText = `\n${nextNumber}. `;
        setContent(
          content.substring(0, cursorPos) +
            insertText +
            content.substring(cursorPos),
        );
        setTimeout(() => {
          textarea.selectionStart = textarea.selectionEnd =
            cursorPos + insertText.length;
        }, 0);
        return;
      }
      if (bulletMatch) {
        e.preventDefault();
        const insertText = `\n• `;
        setContent(
          content.substring(0, cursorPos) +
            insertText +
            content.substring(cursorPos),
        );
        setTimeout(() => {
          textarea.selectionStart = textarea.selectionEnd =
            cursorPos + insertText.length;
        }, 0);
        return;
      }

      e.preventDefault();
      handleSubmit(e);
    }

    if (e.ctrlKey || e.metaKey) {
      if (e.key === "b") {
        e.preventDefault();
        handleFormat("**");
      } else if (e.key === "i") {
        e.preventDefault();
        handleFormat("_");
      } else if (e.key === "u") {
        e.preventDefault();
        handleFormat("<u>", "</u>");
      }
    }
  };

  const insertEmoji = (emojiData) => {
    const emoji = emojiData.emoji;
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const newText =
        content.substring(0, start) +
        emoji +
        content.substring(textarea.selectionEnd);
      setContent(newText);
      setShowEmoji(false);
      setTimeout(() => {
        textarea.selectionStart = start + emoji.length;
        textarea.selectionEnd = start + emoji.length;
        textarea.focus();
      }, 0);
    } else {
      setContent((prev) => prev + emoji);
      setShowEmoji(false);
    }
  };

  <div className="message">
    <ReactMarkdown>{content}</ReactMarkdown>
  </div>;

  const handleInsertLink = (url, text) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = content.substring(start, end);

    const linkText = selectedText || text || url;

    const insertText = `[${linkText}](${url})`;

    const newText =
      content.substring(0, start) + insertText + content.substring(end);

    setContent(newText);
    setShowLinkPopup(false);

    setTimeout(() => {
      textarea.focus();
      const newCursorPos = start + insertText.length;
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  const LinkModal = ({ onInsert, onClose, selectedText = "" }) => {
    const [url, setUrl] = useState("https://");
    const [text, setText] = useState(selectedText);
    const [urlError, setUrlError] = useState("");
    const inputRef = useRef(null);
    const textInputRef = useRef(null);

    useEffect(() => {
      // Focus URL input if no text is selected, otherwise focus text input
      if (selectedText) {
        textInputRef.current?.focus();
        textInputRef.current?.select();
      } else {
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }, [selectedText]);

    const validateUrl = (url) => {
      if (!url || url === "https://") {
        return "URL link is required";
      }

      // Basic URL validation
      try {
        new URL(url);
        return "";
      } catch {
        return "Please enter a valid URL";
      }
    };

    const handleSubmit = (e) => {
      e?.preventDefault?.();

      const error = validateUrl(url);
      if (error) {
        setUrlError(error);
        return;
      }

      onInsert(url, text);
      onClose();
    };

    const handleUrlChange = (e) => {
      setUrl(e.target.value);
      if (urlError) setUrlError("");
    };

    const handleKeyDown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit(e);
      }
    };

    return (
      <div
        ref={linkPopupRef}
        className="absolute bottom-full left-0 z-50 w-[320px] mb-2 rounded-xl border border-gray-200 bg-white p-4 shadow-xl"
      >
        <div className="space-y-4">
          {/* Text Field */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Text
            </label>

            <input
              ref={textInputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm shadow-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
            />

            {selectedText && (
              <p className="mt-1 text-xs italic text-gray-400">
                Using selected text: "{selectedText}"
              </p>
            )}
          </div>

          {/* Link Field */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Link
            </label>

            <input
              ref={inputRef}
              type="url"
              value={url}
              onChange={handleUrlChange}
              onKeyDown={handleKeyDown}
              placeholder="https://example.com"
              className={`w-full rounded-md border px-3 py-2 text-sm shadow-sm outline-none transition
        ${
          urlError
            ? "border-red-400 focus:ring-red-200 focus:border-red-400"
            : "border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200"
        }`}
            />

            {urlError && (
              <p className="mt-1 flex items-center gap-1 text-xs text-red-500">
                ⚠️ {urlError}
              </p>
            )}
          </div>

          {/* Buttons */}
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 transition"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              className="rounded-md bg-emerald-500 px-3 py-1.5 text-sm text-white shadow hover:bg-emerald-600 transition"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Usage in your main component:
  const YourEditor = () => {
    const [showLinkPopup, setShowLinkPopup] = useState(false);
    const [selectedText, setSelectedText] = useState("");
    const textareaRef = useRef(null);

    const handleLinkClick = () => {
      const textarea = textareaRef.current;
      if (textarea) {
        const selected = textarea.value.substring(
          textarea.selectionStart,
          textarea.selectionEnd,
        );
        setSelectedText(selected);
      }
      setShowLinkPopup(true);
    };

    return (
      <div>
        {/* Your editor content */}
        <button onClick={handleLinkClick}> Save </button>

        {showLinkPopup && (
          <LinkModal
            onInsert={handleInsertLink}
            onClose={() => setShowLinkPopup(false)}
            selectedText={selectedText}
          />
        )}
      </div>
    );
  };

  return (
    <div className="relative w-full px-2 sm:px-4 pb-2 sm:pb-4 mt-auto flex flex-col gap-2 sm:gap-3">
      <input
        type="file"
        ref={fileInputRef}
        multiple
        onChange={handleFileSelect}
        className="hidden"
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,.zip,.rar,.gz,.json,.xml"
      />

      <div className="relative flex flex-col gap-2">
        {/* Pending Files Preview */}
        {pendingFiles.length > 0 && (
          <div className="w-full bg-slate-100 backdrop-blur-2xl border border-white/10 rounded-2xl p-2 sm:p-3 shadow-sm flex flex-wrap gap-2">
            {pendingFiles.map((file, index) => (
              <div
                key={index}
                className="flex items-center gap-2 sm:gap-3 bg-white pr-2 rounded-xl overflow-hidden shadow-sm border border-gray-100"
              >
                <div className="relative w-12 h-12 bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
                  {file.mimeType?.startsWith("image/") ? (
                    <img
                      src={
                        isCloudinaryUrl(file.url)
                          ? getPreviewUrl(file.url)
                          : file.url
                      }
                      alt="preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <FileText size={20} />
                  )}
                </div>
                <div className="flex-1 min-w-0 pr-4 py-1">
                  <p className="text-black text-xs sm:text-sm font-semibold truncate max-w-30">
                    {file.originalName}
                  </p>
                  <p className="text-slate-400 text-[10px] mt-0.5">
                    {(file.fileSize / 1024).toFixed(1)} KB
                  </p>
                </div>
                <button
                  onClick={() => removePendingFile(index)}
                  className="text-gray-400 hover:text-red-500 transition-colors p-1"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        {isUploading && (
          <div className="w-full bg-slate-100 backdrop-blur-2xl border border-white/10 rounded-2xl p-2 sm:p-3 shadow-sm">
            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="text-black text-xs sm:text-sm font-semibold">
                Uploading
                {uploadingFiles.length > 0
                  ? ` ${uploadingFiles.length} file${uploadingFiles.length === 1 ? "" : "s"}`
                  : ""}
              </p>
              <p className="text-slate-500 text-xs font-semibold">
                {uploadPercent}%
              </p>
            </div>
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${uploadPercent}%` }}
              />
            </div>
            {uploadingFiles.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {uploadingFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-2 sm:gap-3 bg-white pr-2 rounded-xl overflow-hidden shadow-sm border border-gray-100 relative"
                  >
                    <div className="relative w-12 h-12 bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
                      {file.mimeType?.startsWith("image/") &&
                      file.previewUrl ? (
                        <>
                          <img
                            src={file.previewUrl}
                            alt="preview"
                            className="w-full h-full object-cover opacity-50" // Added opacity to show loader better
                          />
                          {/* Loader overlay */}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                            <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                          </div>
                        </>
                      ) : (
                        <FileText size={20} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 pr-4 py-1">
                      <p className="text-black text-xs sm:text-sm font-semibold truncate max-w-30">
                        {file.originalName}
                      </p>
                      <p className="text-slate-400 text-[10px] mt-0.5">
                        {(file.fileSize / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="relative flex flex-col w-full bg-white rounded-lg sm:rounded-xl transition-all duration-300 border border-gray-200 hover:border-gray-300 focus-within:border-gray-200 focus-within:ring-1 focus-within:ring-gray-200 shadow-sm"
      >
        {showFormatting && (
          <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 border-b border-gray-200 animate-in slide-in-from-top-2 duration-200 bg-gray-100/40">
            {[
              { icon: Bold, label: "Bold", tag: "**" },
              { icon: Italic, label: "Italic", tag: "_" },
              { icon: Underline, label: "Underline", tag: "<u>", end: "</u>" },
              { icon: Type, label: "Strikethrough", tag: "~~" },
            ].map((btn, i) => (
              <span
                key={i}
                type="button"
                onClick={() => handleFormat(btn.tag, btn.end)}
                className="p-1.5 text-gray-700 hover:text-gray-900 hover:bg-gray-200 rounded transition-all cursor-pointer"
                title={btn.label}
              >
                <btn.icon size={16} />
              </span>
            ))}

            <div className="w-px h-4 bg-gray-300 mx-1"></div>

            <span
              type="button"
              onClick={() => setShowLinkPopup(true)}
              className="p-1.5 text-gray-700 hover:bg-gray-200 hover:text-gray-900 rounded transition-all cursor-pointer"
              title="Add link"
            >
              <Paperclip size={16} />
            </span>

            <span
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 text-gray-700 hover:text-gray-900 hover:bg-gray-200 rounded transition-all cursor-pointer"
              title="Upload image/file"
            >
              <ImageIcon size={16} />
            </span>

            <span
              onClick={() => formatList("ordered")}
              className="p-1.5 text-gray-700 hover:bg-gray-200 hover:text-gray-900 rounded transition-all cursor-pointer"
            >
              <ListOrdered size={16} />
            </span>

            <span
              onClick={() => formatList("bullet")}
              className="p-1.5 text-gray-700 hover:bg-gray-200 hover:text-gray-900 rounded transition-all cursor-pointer"
            >
              <List size={16} />
            </span>
          </div>
        )}
        <div className="flex flex-col gap-1 px-2 sm:px-3 py-2">
          <div className="flex items-end gap-2 pr-1">
            <textarea
              ref={textareaRef}
              value={content}
              onChange={handleTextareaChange}
              placeholder={placeholder || "Message"}
              rows="1"
              className={`flex-1 appearance-none text-gray-800 placeholder:text-gray-500 py-1.5 px-0 resize-none max-h-32 text-sm leading-relaxed scrollbar-hide selection:bg-gray-300 border-0 outline-none focus:outline-none focus:ring-0 focus:ring-offset-0 focus:border-0 focus-visible:outline-none focus-visible:ring-0 ${isSending ? "bg-gray-50 text-gray-500" : "bg-transparent"}`}
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
              onKeyDown={handleKeyDown}
              disabled={isSending}
            />
          </div>

          {showUploadModal && (
            <div className="absolute bottom-10 left-0 bg-white border border-gray-200 rounded-lg shadow-lg w-56 py-2 z-50">
              <div
                onClick={() => {
                  setShowUploadModal(false);
                  fileInputRef.current?.click();
                }}
                className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-sm"
              >
                Upload from your computer
              </div>
              <div
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-sm text-red-500"
              >
                Cancel
              </div>
            </div>
          )}

          {showLinkPopup && (
            <LinkModal
              onInsert={handleInsertLink}
              onClose={() => setShowLinkPopup(false)}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-1 w-full mt-1">
            <div className="flex flex-wrap items-center gap-1">
              {isSending && (
                <span className="text-xs text-gray-500 font-medium mr-1">
                  Sending...
                </span>
              )}
              <span
                onClick={() => setShowUploadModal((prev) => !prev)}
                className="p-1.5 text-gray-500 hover:text-black hover:bg-gray-100 rounded transition-all cursor-pointer"
                title="Add file"
              >
                <Plus size={18} />
              </span>

              <span
                type="button"
                onClick={() => {
                  setShowFormatting(!showFormatting);
                  setShowEmoji(false);
                }}
                className={`p-1.5 rounded transition-all cursor-pointer ${
                  showFormatting
                    ? "text-gray-800 bg-emerald-50"
                    : "text-gray-500 hover:text-black hover:bg-gray-100"
                }`}
                title="Formatting"
              >
                <Baseline size={18} strokeWidth={2} />
              </span>

              <div className="flex items-center gap-1 relative ">
                <span
                  type="button"
                  onClick={() => {
                    setShowEmoji(!showEmoji);
                    setShowFormatting(true);
                  }}
                  className={`p-1.5 rounded transition-all cursor-pointer ${
                    showEmoji
                      ? "text-black bg-emerald-50"
                      : "text-gray-500 hover:text-black hover:bg-gray-100"
                  }`}
                  title="Add emoji"
                >
                  <Smile size={18} />
                </span>

                {showEmoji && (
                  <div
                    ref={emojiPickerRef}
                    className="absolute bottom-full right-auto mb-2 z-50 shadow-lg border border-gray-100 rounded-lg"
                  >
                    <EmojiPicker
                      onEmojiClick={insertEmoji}
                      onClose={() => setShowEmoji(false)}
                      position="top"
                    />
                  </div>
                )}

                <span
                  className="p-1.5 rounded transition-all text-gray-500 hover:text-black hover:bg-gray-100 cursor-pointer"
                  title="Mention"
                >
                  <AtSign size={18} />
                </span>

                <span
                  type="button"
                  className="p-1.5 rounded transition-all flex items-center justify-center text-gray-500 hover:text-black hover:bg-gray-100 cursor-pointer"
                  title="Voice note (coming soon)"
                >
                  <Mic size={18} />
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={
                (!content.trim() && pendingFiles.length === 0) || isSending
              }
              className={`ml-auto p-1 rounded transition-all flex items-center justify-center shadow-sm w-8 h-8 ${
                (!content.trim() && pendingFiles.length === 0) || isSending
                  ? "bg-gray-100 text-gray-400"
                  : "bg-emerald-500 hover:bg-emerald-600 text-white"
              }`}
              title="Send message"
            >
              <Send
                size={15}
                className={`${content.trim() || pendingFiles.length > 0 ? "translate-x-px -translate-y-px" : ""}`}
              />
            </button>
          </div>
        </div>
      </form>

      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-[85%] h-6 bg-emerald-500/10 blur-3xl -z-10 rounded-full pointer-events-none"></div>
    </div>
  );
}
