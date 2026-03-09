import { useState } from "react";
import { useChannelStore } from "../../stores/channelStore";
import { useChatStore } from "../../stores/chatStore";
import { useAuthStore } from "../../stores/authStore";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  X,
  HashIcon,
  Lock,
  Bell,
  FileText,
  Bot,
} from "lucide-react";
import LeftSidebar from "./LeftSidebar";

const isPriorityChannel = (channel) => {
  const name = channel.name?.toLowerCase() || "";
  return (
    name === "announcement" || name === "general" || name === "announcements"
  );
};

const isPrivateChannel = (channel) => {
  return channel.visibility === "private";
};

const ChannelIcon = ({ channel }) => {
  const isPrivate = isPrivateChannel(channel);
  return isPrivate ? <Lock size={12} /> : <HashIcon size={14} />;
};

export default function Sidebar({
  onClose,
  onOpenProfile,
  width,
  onOpenCreateChannel,
  onOpenCreateDm,
}) {
  const {
    channels,
    activeChannelId,
    setActiveChannel,
    setHighlightedMessage,
    unreads,
  } = useChannelStore();
  const { onlineUsers } = useChatStore();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState("home");
  const [isChannelsExpanded, setIsChannelsExpanded] = useState(true);
  const [isDmsExpanded, setIsDmsExpanded] = useState(true);
  const [isSystemExpanded, setIsSystemExpanded] = useState(true);
  const [isActivityAllSelected, setIsActivityAllSelected] = useState(true);

  // Dropdown states
  const [isChannelsDropdownOpen, setIsChannelsDropdownOpen] = useState(true);
  const [isSystemDropdownOpen, setIsSystemDropdownOpen] = useState(false);
  const [isBotExpanded, setIsBotExpanded] = useState(false);

  const projectChannels = channels.filter(
    (c) => c.type === "project" && !c.isArchived,
  );
  const dmChannels = channels.filter((c) => c.type === "dm" && !c.isArchived);
  const deptChannels = channels.filter(
    (c) => (c.type === "department" || c.type === "team") && !c.isArchived,
  );
  const systemChannels = channels.filter(
    (c) => c.type === "system" && !c.isArchived,
  );

  const regularGroups = [...projectChannels, ...deptChannels];

  // Sort regular groups to prioritize announcement/general
  const priorityRegularChannels = regularGroups.filter((c) =>
    isPriorityChannel(c),
  );
  const otherRegularChannels = regularGroups.filter(
    (c) => !isPriorityChannel(c),
  );

  // Sort system channels to prioritize announcement/general
  const prioritySystemChannels = systemChannels.filter((c) =>
    isPriorityChannel(c),
  );
  const otherSystemChannels = systemChannels.filter(
    (c) => !isPriorityChannel(c),
  );

  const handleSelectChannel = (channel) => {
    setActiveChannel(channel._id);
    if (window.innerWidth < 768) {
      onClose?.();
    }
  };

  // Render a single channel item
  const renderChannelItem = (channel, isCompact = false) => (
    <div
      key={channel._id}
      className={`group/item flex items-center gap-2 p-0.5 rounded-xl hover:bg-white/5 transition-all cursor-pointer relative ${activeChannelId === channel._id ? "bg-white/30" : ""} ${isCompact ? "py-1" : ""}`}
      onClick={() => handleSelectChannel(channel)}
    >
      <div className="relative shrink-0">
        <div
          className={`w-5 h-5 rounded-2xl flex items-center justify-center transition-colors ${activeChannelId === channel._id ? "text-shadow-white border-emerald-400" : "bg-emerald-500/10 text-white border-emerald-500/20 group-hover:border-emerald-500/50"}`}
        >
          <ChannelIcon channel={channel} />
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <p
          className={`text-sm font-medium truncate ${unreads[channel._id] > 0 ? "text-white font-bold" : "text-gray-200"}`}
        >
          {channel.name}
        </p>
      </div>
      {unreads[channel._id] > 0 && (
        <div className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
          {unreads[channel._id] > 99 ? "99+" : unreads[channel._id]}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex h-full shrink-0">
      <div className="hidden md:flex shrink-0">
        <LeftSidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          setIsDmsExpanded={setIsDmsExpanded}
          onOpenCreateGroup={() => onOpenCreateChannel?.()}
          onOpenProfile={() => onOpenProfile?.(user)}
          onSelectChannel={(channelId, messageId) => {
            setActiveChannel(channelId);
            setActiveTab("home");
            if (messageId) {
              setHighlightedMessage(messageId);
            }
          }}
        />
      </div>

      <div
        className="h-screen bg-fuchsia-950/90 text-white flex flex-col border-r border-white/10 transition-all overflow-hidden w-full"
        style={{ width }}
      >
        <div className="h-14 sm:h-16 flex items-center px-3 sm:px-6 border-b border-white/10 gap-2 sm:gap-3 shrink-0">
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-wider truncate">
            Flow Task
          </h2>
          {onClose && (
            <button
              onClick={onClose}
              className="ml-auto md:hidden text-white/70 hover:text-white"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <div
          className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-6"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {activeTab === "home" && (
            <>
              {systemChannels.length > 0 && (
                <div>
                  <span
                    onClick={() => setIsSystemExpanded(!isSystemExpanded)}
                    className="flex items-center justify-between w-full px-2 mb-2 text-white transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      {isSystemExpanded ? (
                        <ChevronDown size={14} />
                      ) : (
                        <ChevronRight size={14} />
                      )}
                      <span className="text-[14px] font-bold"># System</span>
                    </div>
                  </span>

                  {isSystemExpanded && (
                    <div className="space-y-1">
                      {prioritySystemChannels.map((channel) =>
                        renderChannelItem(channel),
                      )}

                      {otherSystemChannels.length > 0 && (
                        <div className="relative">
                          <div
                            className="flex items-center gap-2 p-0.5 rounded-xl hover:bg-white/5 transition-all cursor-pointer"
                            onClick={() =>
                              setIsSystemDropdownOpen(!isSystemDropdownOpen)
                            }
                          ></div>

                          {isSystemDropdownOpen && (
                            <div className="ml-0.5 mt-1 space-y-1 border-l border-white/10 pl-2">
                              {otherSystemChannels.map((channel) =>
                                renderChannelItem(channel, true),
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Regular Channels Section - Priority: Announcement/General */}
              <div className="relative">
                <div className="flex items-center justify-between w-40 px-2 mb-2 text-white transition-colors group">
                  <div
                    className="flex items-center gap-2 cursor-pointer"
                    onClick={() => setIsChannelsExpanded(!isChannelsExpanded)}
                  >
                    {isChannelsExpanded ? (
                      <ChevronDown size={14} />
                    ) : (
                      <ChevronRight size={14} />
                    )}
                    <span className="text-[14px] font-bold"># Channels</span>
                  </div>
                  <button
                    type="button"
                    className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-white/10 transition-all cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenCreateChannel?.();
                    }}
                  >
                    <Plus
                      size={16}
                      className="text-gray-400 hover:text-white"
                    />
                  </button>
                </div>

                {isChannelsExpanded && (
                  <div className="space-y-1">
                    {priorityRegularChannels.map((channel) =>
                      renderChannelItem(channel),
                    )}

                    {otherRegularChannels.length > 0 && (
                      <div className="relative">
                        <div
                          className="flex items-center gap-2 p-0.5 rounded-xl hover:bg-white/5 transition-all cursor-pointer"
                          onClick={() =>
                            setIsChannelsDropdownOpen(!isChannelsDropdownOpen)
                          }
                        >
                          <div className="w-5 h-5 rounded-2xl flex items-center justify-center bg-emerald-500/10 text-white border-emerald-500/20">
                            {isChannelsDropdownOpen ? (
                              <ChevronDown size={12} />
                            ) : (
                              <ChevronRight size={12} />
                            )}
                          </div>
                          <span className="text-sm text-gray-400 italic">
                            {otherRegularChannels.length} more{" "}
                            {otherRegularChannels.length === 1
                              ? "channel"
                              : "channels"}
                          </span>
                        </div>

                        {isChannelsDropdownOpen && (
                          <div className="ml-2 mt-1 space-y-1 border-l border-white/10 pl-2">
                            {otherRegularChannels.map((channel) =>
                              renderChannelItem(channel, true),
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {regularGroups.length === 0 && (
                      <div className="px-2 py-4 text-sm text-gray-400 italic">
                        No channels yet
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* DMs Section */}
              <div>
                <span
                  onClick={() => setIsDmsExpanded(!isDmsExpanded)}
                  className="flex items-center justify-between w-full px-2 mb-2 text-white transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {isDmsExpanded ? (
                      <ChevronDown size={14} />
                    ) : (
                      <ChevronRight size={14} />
                    )}
                    <span className="text-[14px] font-bold">
                      # Direct Message
                    </span>

                    <Plus
                      size={16}
                      className="opacity-0 group-hover:opacity-100 transition-opacity hover:text-white cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCreateDm?.();
                      }}
                    />
                  </div>
                </span>

                {isDmsExpanded && (
                  <div className="space-y-1">
                    {dmChannels.map((dm) => {
                      const isOnline = onlineUsers?.has?.(dm.dmRecipientId);
                      return (
                        <div
                          key={dm._id}
                          onClick={() => handleSelectChannel(dm)}
                          className={`flex items-center gap-2 p-0.5 rounded-2xl hover:bg-white/5 transition-all cursor-pointer group ${activeChannelId === dm._id ? "bg-white/30 shadow-lg" : ""}`}
                        >
                          <div className="relative shrink-0">
                            <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-gray-400 border border-white/10 group-hover:border-emerald-500/50 transition-colors overflow-hidden">
                              {dm.avatar ? (
                                <img
                                  src={dm.avatar}
                                  alt={dm.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (dm.name || "U")[0].toUpperCase()
                              )}
                            </div>
                            {isOnline && (
                              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-slate-950 rounded-full"></div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 flex items-center justify-between">
                            <p
                              className={`text-sm font-medium truncate ${unreads[dm._id] > 0 ? "text-white font-bold" : "text-gray-200"}`}
                            >
                              {dm.name}
                            </p>
                            {unreads[dm._id] > 0 && (
                              <div className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full mr-2">
                                {unreads[dm._id]}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {dmChannels.length === 0 && (
                      <div className="px-2 py-4 text-sm text-gray-400 italic">
                        No direct messages
                      </div>
                    )}
                  </div>
                )}
                <br></br>
                <span
                  onClick={() => setIsBotExpanded(!isBotExpanded)}
                  className="flex items-center justify-between w-full px-2 mb-2 text-white transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {isBotExpanded ? (
                      <ChevronDown size={14} />
                    ) : (
                      <ChevronRight size={14} />
                    )}
                    <span className="text-[14px] font-bold"># Apps</span>
                  </div>
                </span>

                {isBotExpanded && (
                  <div className="space-y-1 ml-2 border-l border-white/10 pl-2">
                    {(() => {
                      // Find FlowTask Bot channel by slug
                      const botChannel = channels.find(
                        (c) => c.slug === "flowtask-bot",
                      );
                      if (botChannel) {
                        return (
                          <div
                            className="group/item flex items-center gap-2 p-0.5 rounded-xl hover:bg-white/5 transition-all cursor-pointer"
                            onClick={() => handleSelectChannel(botChannel)}
                          >
                            <div className="w-5 h-5 rounded-2xl flex items-center justify-center bg-emerald-500/10 text-white border-emerald-500/20">
                              <Bot size={14} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate text-gray-200 group-hover/item:text-white">
                                FlowTask Bot
                              </p>
                              <p className="text-[11px] text-gray-400 truncate">
                                Auto notifications from FlowTask
                              </p>
                            </div>
                          </div>
                        );
                      }
                      // If no bot channel exists, show disabled state
                      return (
                        <div className="group/item flex items-center gap-2 p-0.5 rounded-xl opacity-50 cursor-not-allowed">
                          <div className="w-5 h-5 rounded-2xl flex items-center justify-center bg-emerald-500/10 text-white border-emerald-500/20">
                            <Bot size={14} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate text-gray-200">
                              FlowTask Bot
                            </p>
                            <p className="text-[11px] text-gray-400 truncate">
                              Bot channel initializing...
                            </p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Apps Section */}
            </>
          )}

          {activeTab === "activity" && (
            <div className="space-y-4">
              {/* Sub-tabs for Activity */}
              <div className="flex items-center pl-6">
                <div className="flex gap-1 w-full max-w-[220px] flex-wrap">
                  {" "}
                  <button
                    onClick={() => setIsActivityAllSelected(true)}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                      isActivityAllSelected
                        ? "bg-emerald-500 text-white"
                        : "bg-white/5 text-gray-400 hover:text-white"
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setIsActivityAllSelected(false)}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                      !isActivityAllSelected
                        ? "bg-emerald-500 text-white"
                        : "bg-white/5 text-gray-400 hover:text-white"
                    }`}
                  >
                    DMs
                  </button>
                </div>
              </div>

              {/* All - Shows channels and users without labels */}
              {isActivityAllSelected && (
                <div className="space-y-1">
                  {dmChannels.map((dm) => (
                    <div
                      key={dm._id}
                      onClick={() => {
                        handleSelectChannel(dm);
                        setActiveTab("home");
                      }}
                      className="flex items-center gap-1 p-0.5 rounded-xl hover:bg-white/5 transition-all cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-gray-400 border border-white/10 overflow-hidden shrink-0">
                        {dm.avatar ? (
                          <img
                            src={dm.avatar}
                            alt={dm.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          (dm.name || "U")[0].toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {dm.name}
                        </p>
                        <p className="text-xs text-gray-400 truncate">
                          Direct Message
                        </p>
                      </div>
                    </div>
                  ))}

                  {regularGroups.map((channel) => (
                    <div
                      key={channel._id}
                      onClick={() => {
                        handleSelectChannel(channel);
                        setActiveTab("home");
                      }}
                      className="flex items-center gap-1 p-0.5  rounded-xl hover:bg-white/5 transition-all cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-white border border-emerald-500/20 shrink-0">
                        <HashIcon size={15} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {channel.name}
                        </p>
                        <p className="text-xs text-gray-400 truncate">
                          Channel
                        </p>
                      </div>
                    </div>
                  ))}

                  {dmChannels.length === 0 && regularGroups.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-40 text-center">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 mb-3">
                        <Bell size={24} />
                      </div>
                      <p className="text-sm text-gray-400">No activity yet</p>
                    </div>
                  )}
                </div>
              )}

              {/* DM Only - Shows only DM users */}
              {!isActivityAllSelected && (
                <div className="space-y-1">
                  {dmChannels.map((dm) => (
                    <div
                      key={dm._id}
                      onClick={() => {
                        handleSelectChannel(dm);
                        setActiveTab("home");
                      }}
                      className="flex items-center gap-1 p-0.5  rounded-xl hover:bg-white/5 transition-all cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-gray-400 border border-white/10 overflow-hidden shrink-0">
                        {dm.avatar ? (
                          <img
                            src={dm.avatar}
                            alt={dm.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          (dm.name || "U")[0].toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {dm.name}
                        </p>
                        <p className="text-xs text-gray-400 truncate">Online</p>
                      </div>
                    </div>
                  ))}

                  {dmChannels.length === 0 && (
                    <div className="flex flex-col items-center justify-center h-40 text-center">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 mb-3">
                        <Bell size={24} />
                      </div>
                      <p className="text-sm text-gray-400">
                        No direct messages
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "dm" && (
            <div>
              <span
                onClick={() => setIsDmsExpanded(!isDmsExpanded)}
                className="flex items-center justify-between w-full px-2 mb-2 text-white transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  {isDmsExpanded ? (
                    <ChevronDown size={14} />
                  ) : (
                    <ChevronRight size={14} />
                  )}
                  <span className="text-[14px] font-bold">
                    # Direct Message
                  </span>

                  <Plus
                    size={16}
                    className="opacity-0 group-hover:opacity-100 transition-opacity hover:text-white cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenCreateDm?.();
                    }}
                  />
                </div>
              </span>

              {isDmsExpanded && (
                <div className="space-y-1">
                  {dmChannels.map((dm) => {
                    const isOnline = onlineUsers?.has?.(dm.dmRecipientId);
                    return (
                      <div
                        key={dm._id}
                        onClick={() => handleSelectChannel(dm)}
                        className={`flex items-center gap-2 p-0.5 rounded-2xl hover:bg-white/5 transition-all cursor-pointer group ${activeChannelId === dm._id ? "bg-white/30 shadow-lg" : ""}`}
                      >
                        <div className="relative shrink-0">
                          <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-gray-400 border border-white/10 group-hover:border-emerald-500/50 transition-colors overflow-hidden">
                            {dm.avatar ? (
                              <img
                                src={dm.avatar}
                                alt={dm.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (dm.name || "U")[0].toUpperCase()
                            )}
                          </div>
                          {isOnline && (
                            <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-slate-950 rounded-full"></div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 flex items-center justify-between">
                          <p
                            className={`text-sm font-medium truncate ${unreads[dm._id] > 0 ? "text-white font-bold" : "text-gray-200"}`}
                          >
                            {dm.name}
                          </p>
                          {unreads[dm._id] > 0 && (
                            <div className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full mr-2">
                              {unreads[dm._id]}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {dmChannels.length === 0 && (
                    <div className="px-2 py-4 text-sm text-gray-400 italic">
                      No direct messages
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === "files" && (
            <div className="flex items-center h-full text-center space-y-4 animate-in fade-in duration-300">
              <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                <FileText size={32} />
              </div>
              <div>
                <h3 className="text-white font-semibold">Files & Documents</h3>
                <p className="text-xs text-gray-400 mt-1">
                  File manager coming soon.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
