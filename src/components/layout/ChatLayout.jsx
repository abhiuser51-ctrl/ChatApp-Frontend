import { useEffect, useRef, useState, useCallback } from "react";
import { useChannelStore } from "../../stores/channelStore";
import { useChatStore } from "../../stores/chatStore";
import Sidebar from "./Sidebar";
import ChatPanel from "../chat/ChatPanel";
import ThreadPanel from "../chat/ThreadPanel";
import ChannelInfoPanel from "../chat/ChannelInfoPanel";
import SearchPanel from "../chat/SearchPanel";
import ProfileSidePanel from "../chat/ProfileSidePanel";
import FilePreviewModal from "../chat/FilePreviewModal";
import ChatIcon from "../common/ChatIcon";
import CreateChannelModal from "../chat/CreateChannelModal";
import CreateDmModal from "../chat/CreateDmModal";

const SIDEBAR_WIDTH_KEY = "chatapp-sidebar-width";

const getStoredSidebarWidth = () => {
  try {
    const stored = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    if (stored) {
      const width = parseInt(stored, 10);
      if (width >= 220 && width <= 500) return width;
    }
  } catch (e) {
    console.error("Error reading sidebar width from localStorage:", e);
  }
  return 280; // slightly smaller default for better tablet/mobile fit
};

const getInitialWidth = () => {
  // On mobile/tablet, reset or clamp it
  if (typeof window !== "undefined") {
    if (window.innerWidth < 768) {
      return 280; // Mobile overlay width
    } else if (window.innerWidth < 1024) {
      return 260; // Tablet fixed width
    }
  }
  return getStoredSidebarWidth();
};

export default function ChatLayout() {
  const { fetchChannels, activeChannelId, channels, showInfoPanel } =
    useChannelStore();
  const { fetchArchivedMessages } = useChatStore();
  const [showThread, setShowThread] = useState(false);
  const [activeThread, setActiveThread] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [profileUser, setProfileUser] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const [previewFiles, setPreviewFiles] = useState([]);
  const [showMobileSidebar, setShowMobileSidebar] = useState(false);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [showCreateDm, setShowCreateDm] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(() => getInitialWidth());
  const isResizing = useRef(false);

  // Save sidebar width to localStorage whenever it changes
  const saveSidebarWidth = useCallback((width) => {
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, width.toString());
    } catch (e) {
      console.error("Error saving sidebar width to localStorage:", e);
    }
  }, []);

  useEffect(() => {
    fetchChannels();
    fetchArchivedMessages();
  }, [fetchChannels, fetchArchivedMessages]);

  // Close mobile sidebar when channel is selected
  useEffect(() => {
    setShowMobileSidebar(false);
  }, [activeChannelId]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing.current) return;

      const newWidth = e.clientX;

      if (newWidth < 220) return setSidebarWidth(220);
      if (newWidth > 500) return setSidebarWidth(500);

      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      if (isResizing.current) {
        // Save width on mouse up
        saveSidebarWidth(sidebarWidth);
      }
      isResizing.current = false;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [sidebarWidth, saveSidebarWidth]);

  const openThread = (thread) => {
    setActiveThread(thread);
    setShowThread(true);
    setProfileUser(null);
  };

  const closeThread = () => {
    setShowThread(false);
    setActiveThread(null);
  };

  const openProfile = (user) => {
    setProfileUser(user);
    setShowThread(false);
    useChannelStore.getState().setShowInfoPanel(false);
  };

  const openFilePreview = (file, allFiles = []) => {
    setPreviewFile(file);
    setPreviewFiles(allFiles.length > 0 ? allFiles : [file]);
  };

  const activeChannel = channels.find((c) => c._id === activeChannelId) || null;

  // Determine if we should show the resizer based on screen size
  const showResizer =
    typeof window !== "undefined" && window.innerWidth >= 1024;

  return (
    <div className="h-full flex" style={{ background: "var(--bg-primary)" }}>
      {/* Desktop Sidebar - hidden on mobile */}
      <div
        className="hidden md:flex shrink-0 overflow-hidden"
        style={{ width: sidebarWidth }}
      >
        <Sidebar
          width={sidebarWidth}
          onOpenProfile={openProfile}
          onOpenCreateChannel={() => setShowCreateChannel(true)}
          onOpenCreateDm={() => setShowCreateDm(true)}
        />
      </div>

      {/* Drag Resizer - hidden on mobile and tablet, only show on desktop */}
      {showResizer && (
        <div
          className="w-1 cursor-col-resize bg-white/10 hover:bg-emerald-500/50 transition flex-shrink-0"
          onMouseDown={() => (isResizing.current = true)}
        />
      )}

      {/* Mobile Sidebar Overlay */}
      {showMobileSidebar && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden transition-opacity"
            onClick={() => setShowMobileSidebar(false)}
          />
          <div className="fixed inset-y-0 left-0 w-[280px] max-w-[85vw] z-50 md:hidden animate-slide-in-right overflow-hidden shadow-2xl">
            <Sidebar
              onClose={() => setShowMobileSidebar(false)}
              onOpenProfile={openProfile}
              width={280}
              onOpenCreateChannel={() => setShowCreateChannel(true)}
              onOpenCreateDm={() => setShowCreateDm(true)}
            />
          </div>
        </>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 flex min-w-0 relative">
        {activeChannelId ? (
          <ChatPanel
            channelId={activeChannelId}
            onOpenThread={openThread}
            onToggleSearch={() => setShowSearch((s) => !s)}
            onOpenProfile={openProfile}
            onOpenFilePreview={openFilePreview}
            onOpenMobileSidebar={() => setShowMobileSidebar(true)}
          />
        ) : (
          <ChatIcon onOpenMobileSidebar={() => setShowMobileSidebar(true)} />
        )}

        {/* Create Modals isolated to the right pane */}
        {showCreateChannel && (
          <CreateChannelModal onClose={() => setShowCreateChannel(false)} />
        )}
        {showCreateDm && (
          <CreateDmModal onClose={() => setShowCreateDm(false)} />
        )}
      </div>

      {/* Thread Panel */}
      {showThread && activeThread && (
        <ThreadPanel thread={activeThread} onClose={closeThread} />
      )}

      {/* Channel Info Panel */}
      {showInfoPanel &&
        activeChannel &&
        !showThread &&
        !showSearch &&
        !profileUser && (
          <ChannelInfoPanel
            channel={activeChannel}
            onOpenProfile={openProfile}
          />
        )}

      {/* Profile Side Panel */}
      {profileUser && (
        <ProfileSidePanel
          user={profileUser}
          onClose={() => setProfileUser(null)}
        />
      )}

      {/* Search Panel */}
      {showSearch && (
        <SearchPanel
          channelId={activeChannelId}
          onClose={() => setShowSearch(false)}
          onJumpToMessage={(msg) => {
            if (msg.channelId !== activeChannelId) {
              useChannelStore.getState().setActiveChannel(msg.channelId);
            }
            setShowSearch(false);
          }}
        />
      )}

      {/* File Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          files={previewFiles}
          onClose={() => {
            setPreviewFile(null);
            setPreviewFiles([]);
          }}
        />
      )}
    </div>
  );
}
