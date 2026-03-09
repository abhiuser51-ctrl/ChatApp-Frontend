import { useMemo } from "react";
import { Menu, Search, Info, Hash } from "lucide-react";
import { useChannelStore } from "../../stores/channelStore";
import { useChatStore } from "../../stores/chatStore";
import { useAuthStore } from "../../stores/authStore";

const EMPTY = {};

export default function ChatHeader({
  channel,
  onToggleSearch,
  onOpenMobileSidebar,
}) {
  const { membersByChannel, toggleInfoPanel } = useChannelStore();
  const { onlineUsers, typingByChannel } = useChatStore();
  const { user } = useAuthStore();
  const channelId = channel?._id;
  const typingMap = typingByChannel?.[channelId] ?? EMPTY;

  const typers = useMemo(
    () =>
      Object.entries(typingMap)
        .filter(([id]) => id !== user?._id)
        .map(([, name]) => name),
    [typingMap, user?._id],
  );

  const typingText =
    typers.length === 1
      ? `${typers[0]} is typing...`
      : typers.length === 2
        ? `${typers[0]} and ${typers[1]} are typing...`
        : typers.length > 2
          ? `${typers[0]} and ${typers.length - 1} others are typing...`
          : "";

  if (!channel) return null;

  const members = membersByChannel[channel._id] || [];
  const isDM = channel.type === "dm";
  const isOnline = isDM && onlineUsers?.has?.(channel.dmRecipientId);

  return (
    <header className="h-14 sm:h-16 shrink-0 bg-gray-100 border-b border-gray-200 px-3 sm:px-6 flex justify-between items-center transition-colors">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          onClick={onOpenMobileSidebar}
          className="md:hidden text-gray-500 hover:text-black transition-colors p-1"
        >
          <Menu size={24} />
        </button>

        <div
          className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center text-white font-bold shrink-0 overflow-hidden ${isDM ? "bg-pink-500" : "bg-emerald-500"}`}
        >
          {isDM && channel.avatar ? (
            <img
              src={channel.avatar}
              alt={channel.name}
              className="w-full h-full object-cover"
            />
          ) : (
            channel.name?.[0]?.toUpperCase() || <Hash size={18} />
          )}
        </div>

        <div className="truncate min-w-0">
          <h2
            className={`text-sm sm:text-base text-black font-semibold truncate ${!isDM ? "cursor-pointer hover:underline" : ""}`}
            onClick={!isDM ? toggleInfoPanel : undefined}
          >
            {channel.name}
          </h2>

          {isDM ? (
            <p className="text-xs text-gray-600 font-medium hidden sm:block">
              {typingText ? (
                <span className="text-emerald-600">{typingText}</span>
              ) : isOnline ? (
                <span className="text-emerald-600">Active Now</span>
              ) : (
                "Offline"
              )}
            </p>
          ) : (
            <p className="text-xs text-gray-600 font-medium hidden sm:block">
              {typingText || `Channel - ${members.length} members`}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-4 shrink-0">
        <button
          onClick={onToggleSearch}
          className="p-1.5 sm:p-2 text-gray-600 hover:text-black hover:bg-gray-200 rounded-full transition-all"
          title="Search"
        >
          <Search size={20} />
        </button>

        {!isDM && (
          <button
            onClick={toggleInfoPanel}
            className="p-1.5 sm:p-2 text-gray-600 hover:text-black hover:bg-gray-200 rounded-full transition-all hidden sm:flex"
            title="Channel Info"
          >
            <Info size={22} />
          </button>
        )}
      </div>
    </header>
  );
}
