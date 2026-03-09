import React, { useState, useRef, useEffect } from "react";
import {
  Hash,
  Home,
  MessageSquare,
  Bell,
  FileText,
  MoreVertical,
  Plus,
  Settings,
  User,
  HelpCircle,
  LogOut,
  Bookmark,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { useThemeStore } from "../../stores/themeStore";
import { useChatStore } from "../../stores/chatStore";
import { format } from "date-fns";

const LeftSidebar = ({
  activeTab,
  setActiveTab,
  setIsDmsExpanded,
  onOpenCreateGroup,
  onOpenProfile,
  onSelectChannel,
}) => {
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false);
  const [showArchivePopup, setShowArchivePopup] = useState(false);
  const moreMenuRef = useRef(null);
  const createMenuRef = useRef(null);
  const { user, logout } = useAuthStore();
  const { toggleTheme } = useThemeStore();
  const { onlineUsers, presenceReady, archivedMessages, fetchArchivedMessages } = useChatStore();
  const userIdKey = user?._id?.toString?.() || user?._id;
  const flowTaskKey =
    user?.flowTaskUserId?.toString?.() || user?.flowTaskUserId;
  const isOnline = presenceReady
    ? !!(onlineUsers?.has?.(userIdKey) || onlineUsers?.has?.(flowTaskKey))
    : user?.onlineStatus === "online";

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target)) {
        setIsMoreMenuOpen(false);
      }
      if (
        createMenuRef.current &&
        !createMenuRef.current.contains(event.target)
      ) {
        setIsCreateMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const moreOptions = [
    {
      icon: <User size={16} />,
      label: "Profile",
      action: () => onOpenProfile?.(),
    },
    {
      icon: <Settings size={16} />,
      label: "Toggle Theme",
      action: () => toggleTheme(),
    },
    {
      icon: <HelpCircle size={16} />,
      label: "Help",
      action: () => console.log("Help"),
    },
  ];

  const createOptions = [
    {
      icon: <Hash size={16} />,
      label: "New Channel",
      description: "Create a group chat",
      action: () => {
        onOpenCreateGroup?.();
        setIsCreateMenuOpen(false);
      },
    },
    {
      icon: <MessageSquare size={16} />,
      label: "Direct Message",
      description: "Chat with someone 1-on-1",
      action: () => {
        setIsDmsExpanded(true);
        setIsCreateMenuOpen(false);
      },
    },
    {
      icon: <FileText size={16} />,
      label: "Upload File",
      description: "Share a document",
      action: () => {
        setActiveTab("files");
        setIsCreateMenuOpen(false);
      },
    },
  ];

  return (
    <div className="w-14 sm:w-20 bg-fuchsia-950 flex flex-col items-center py-3 gap-4 sm:gap-6 border-r border-white/5 transition-all shrink-0">
      <div className="w-12 h-12  rounded-2xl bg-linear-to-tr from-emerald-500 to-emerald-400 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 mb-2 group cursor-pointer hover:rotate-6 transition-transform">
        <Hash
          size={22}
          className="group-hover:scale-110 transition-transform"
        />
      </div>

      <div className="flex flex-col gap-4 items-center flex-1 w-full px-2 relative font-sans">
        <div
          onClick={() => setActiveTab("home")}
          className="group cursor-pointer w-full relative"
        >
          <div
            className={`flex flex-col items-center gap-1 transition-all ${activeTab === "home" ? "scale-110" : "hover:scale-105"}`}
          >
            <div
              className={`p-3 rounded-2xl transition-all duration-300 ${activeTab === "home" ? "bg-emerald-500/10 text-white shadow-lg shadow-emerald-500/5" : "text-gray-400 group-hover:bg-white/5 group-hover:text-white"}`}
            >
              <Home size={18} />
            </div>
            <span
              className={`text-[10px] font-medium transition-colors ${activeTab === "home" ? "text-white" : "text-gray-200 group-hover:text-white"}`}
            >
              Home
            </span>
          </div>
          {activeTab === "home" && (
            <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-8 bg-white rounded-r-full shadow-[0_0_12px_rgba(16,185,129,0.5)]"></div>
          )}
        </div>

        <div
          onClick={() => {
            setActiveTab("dm");
            setIsDmsExpanded(true);
          }}
          className="group cursor-pointer w-full relative"
        >
          <div
            className={`flex flex-col items-center gap-1 transition-all ${activeTab === "dm" ? "scale-110" : "hover:scale-105"}`}
          >
            <div
              className={`p-3 rounded-2xl transition-all duration-300 ${activeTab === "dm" ? "bg-emerald-500/10 text-white shadow-lg shadow-emerald-500/5" : "text-gray-400 group-hover:bg-white/5 group-hover:text-white"}`}
            >
              <MessageSquare size={18} />
            </div>
            <span
              className={`text-[10px] font-medium transition-colors ${activeTab === "dm" ? "text-white" : "text-gray-200 group-hover:text-white"}`}
            >
              DM
            </span>
          </div>
          {activeTab === "dm" && (
            <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-8 bg-white rounded-r-full shadow-[0_0_12px_rgba(16,185,129,0.5)]"></div>
          )}
        </div>

        <div
          onClick={() => setActiveTab("activity")}
          className="group cursor-pointer w-full relative"
        >
          <div
            className={`flex flex-col items-center gap-1 transition-all ${activeTab === "activity" ? "scale-110" : "hover:scale-105"}`}
          >
            <div
              className={`p-3 rounded-2xl transition-all duration-300 ${activeTab === "activity" ? "bg-emerald-500/10 text-white shadow-lg shadow-emerald-500/5" : "text-gray-400 group-hover:bg-white/5 group-hover:text-white"}`}
            >
              <Bell size={18} />
            </div>
            <span
              className={`text-[10px] font-medium transition-colors ${activeTab === "activity" ? "text-white" : "text-gray-200 group-hover:text-white"}`}
            >
              Activity
            </span>
          </div>
          {activeTab === "activity" && (
            <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-8 bg-white rounded-r-full shadow-[0_0_12px_rgba(16,185,129,0.5)]"></div>
          )}
        </div>

        <div
          onClick={() => setActiveTab("files")}
          className="group cursor-pointer w-full relative"
        >
          <div
            className={`flex flex-col items-center gap-1 transition-all ${activeTab === "files" ? "scale-110" : "hover:scale-105"}`}
          >
            <div
              className={`p-3 rounded-2xl transition-all duration-300 ${activeTab === "files" ? "bg-emerald-500/10 text-white shadow-lg shadow-emerald-500/5" : "text-gray-400 group-hover:bg-white/5 group-hover:text-white"}`}
            >
              <FileText size={18} />
            </div>
            <span
              className={`text-[10px] font-medium transition-colors ${activeTab === "files" ? "text-white" : "text-gray-200 group-hover:text-white"}`}
            >
              Files
            </span>
          </div>
          {activeTab === "files" && (
            <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-1 h-8 bg-white rounded-r-full shadow-[0_0_12px_rgba(16,185,129,0.5)]"></div>
          )}
        </div>
        <div
          onClick={() => {
            fetchArchivedMessages();
            setShowArchivePopup(true);
          }}
          className="group cursor-pointer w-full relative"
        >
          <div className="flex flex-col items-center gap-1 transition-all hover:scale-105">
            <div className="p-3 rounded-2xl text-gray-400 group-hover:bg-white/5 group-hover:text-white transition-all duration-300">
              <Bookmark size={18} />
            </div>

            <span className="text-[10px] font-medium text-gray-200 group-hover:text-white">
              Later
            </span>
          </div>
        </div>
        {showArchivePopup && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowArchivePopup(false)}>
            <div className="bg-white w-[400px] rounded-xl p-4 shadow-xl max-h-[500px] flex flex-col" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-black font-semibold">Saved Messages</h2>
                <button
                  onClick={() => setShowArchivePopup(false)}
                  className="text-gray-500 hover:text-black"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 overflow-y-auto text-black">
                {archivedMessages && archivedMessages.length > 0 ? (
                  archivedMessages.map((msg) => {
                    const authorName = msg.authorId?.name || 'Unknown User';
                    const authorAvatar = msg.authorId?.avatar;
                    const channelName = msg.channelId?.name || 'Channel';
                    const channelId = msg.channelId?._id;
                    const messageTime = msg.createdAt ? format(new Date(msg.createdAt), 'MMM d, h:mm a') : '';

                    return (
                      <div 
                        key={msg._id} 
                        className="p-2 border-b border-gray-200 hover:bg-gray-100 cursor-pointer transition-colors"
                        onClick={() => {
                          if (onSelectChannel && channelId) {
                            onSelectChannel(channelId, msg._id);
                            setShowArchivePopup(false);
                          }
                        }}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          {/* User Avatar */}
                          <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center text-white text-xs font-medium overflow-hidden shrink-0">
                            {authorAvatar ? (
                              <img src={authorAvatar} alt={authorName} className="w-full h-full object-cover" />
                            ) : (
                              authorName.charAt(0).toUpperCase()
                            )}
                          </div>
                          {/* Author Name */}
                          <span className="font-semibold text-sm text-gray-900 truncate">{authorName}</span>
                          {/* Message Time */}
                          <span className="text-xs text-gray-400 ml-auto shrink-0">{messageTime}</span>
                        </div>
                        <p className="text-sm text-gray-700 truncate ml-8">{msg.content}</p>
                        <p className="text-xs text-gray-500 ml-8">
                          {channelName}
                        </p>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-gray-500 text-center py-4">No saved messages yet</p>
                )}
              </div>
            </div>
          </div>
        )}
        <div className="relative w-full" ref={moreMenuRef}>
          <div
            onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
            className="flex flex-col items-center gap-1 group cursor-pointer w-full"
          >
            <div
              className={`p-3 rounded-2xl transition-all duration-300 ${isMoreMenuOpen ? "bg-emerald-500/10 text-white shadow-lg shadow-emerald-500/5" : "text-gray-400 group-hover:bg-white/5 group-hover:text-white"}`}
            >
              <MoreVertical size={18} />
            </div>
            <span
              className={`text-[10px] font-medium transition-colors ${isMoreMenuOpen ? "text-white" : "text-gray-200 group-hover:text-white"}`}
            >
              More
            </span>
          </div>

          {isMoreMenuOpen && (
            <div className="absolute left-[calc(100%+12px)] bottom-0 w-48 bg-white border border-white/10 rounded-2xl shadow-2xl py-2 z-100 animate-in slide-in-from-left-2 duration-200">
              <div className="px-3 py-2 border-b border-white/5 mb-1">
                <p className="text-[15px] font-bold text-gray-900 uppercase tracking-wider">
                  Options
                </p>
              </div>
              {moreOptions.map((option, index) => (
                <button
                  key={index}
                  onClick={() => {
                    option.action();
                    setIsMoreMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2.5 flex items-center gap-3 text-[14px] transition-all hover:bg-gray-100 hover:text-black group/item ${option.color || "text-gray-600"}`}
                >
                  <span className="transition-transform group-hover/item:scale-110">
                    {option.icon}
                  </span>
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative w-full mt-auto" ref={createMenuRef}>
          <div
            onClick={() => setIsCreateMenuOpen(!isCreateMenuOpen)}
            className="flex flex-col items-center group w-full cursor-pointer"
          >
            <div
              className={`p-2 rounded-2xl transition-all duration-300 ${isCreateMenuOpen ? "bg-white text-slate-950 scale-110 rotate-45" : "text-white hover:text-white bg-white/5 hover:bg-white/10"}`}
            >
              <Plus size={18} />
            </div>
            <span className="absolute left-14 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-200 bg-black text-white text-[15px] px-3 py-1.5 rounded-md whitespace-nowrap shadow-lg z-50 pointer-events-none">
              Create
            </span>
          </div>

          {isCreateMenuOpen && (
            <div className="absolute left-[calc(100%+12px)] bottom-0 w-64 bg-white border border-black/10 rounded-2xl shadow-2xl overflow-hidden z-[100] animate-in slide-in-from-left-2 duration-200">
              <div className="px-4 py-3 border-b border-white/5 bg-white/5">
                <p className="text-[14px] font-bold text-black uppercase tracking-widest">
                  Quick Create
                </p>
              </div>
              <div className="p-2">
                {createOptions.map((option, index) => (
                  <button
                    key={index}
                    onClick={() => option.action()}
                    className="w-full p-3 flex items-start gap-3 rounded-xl transition-all hover:bg-emerald-500/10 group/item text-left"
                  >
                    <div className="p-2 rounded-lg bg-white/5 text-gray-800 group-hover/item:text-gray-900 group-hover/item:bg-gray-200 transition-all">
                      {option.icon}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-700 group-hover/item:text-black transition-colors uppercase tracking-tight">
                        {option.label}
                      </p>
                      <p className="text-[10px] text-gray-700 group-hover/item:text-gray-400 transition-colors">
                        {option.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="gap-3 pb-4 flex items-center justify-center">
          <div
            className="relative group cursor-pointer"
            onClick={() => onOpenProfile?.()}
          >
            <div className="w-11 h-11 rounded-2xl bg-slate-700 flex items-center justify-center font-bold text-white shrink-0 shadow-lg shadow-emerald-500/10 overflow-hidden">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                user?.name?.[0]?.toUpperCase() || "U"
              )}
            </div>
            {isOnline && (
              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-slate-950 rounded-full"></div>
            )}
            <div className="absolute left-14 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-200 bg-black text-white text-[12px] px-3 py-1.5 rounded-md whitespace-nowrap shadow-lg z-50 pointer-events-none">
              {user?.name || "User"}
            </div>
          </div>
        </div>

        <button
          onClick={logout}
          className="flex items-center gap-1 px-1.5 py-1 sm:px-2 sm:py-1.5
                           text-xs sm:text-sm text-red-400
                       hover:text-red-500
                           transition-colors duration-200"
          title="Logout"
        >
          <LogOut size={16} />
        </button>
      </div>
    </div>
  );
};

export default LeftSidebar;
