import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { messageAPI, botAPI } from '../services/api'
import { useAuthStore } from './authStore'
import toast from 'react-hot-toast'

export const useChatStore = create(
  persist(
    (set, get) => ({
      // Messages keyed by channelId
      messagesByChannel: {},
      hasMore: {},
      isLoadingMessages: false,

      // Typing indicators keyed by channelId → { userId: name }
      typingByChannel: {},

      // Online users
      onlineUsers: new Map(),
      presenceReady: false,

      // Notifications
      notifications: [],

      // ─── Messages ────────────────────────────────────────────────────────
      fetchMessages: async (channelId, options = {}) => {
        if (!channelId) {
          console.warn("fetchMessages called without channelId");
          set({ isLoadingMessages: false });
          return;
        }

        set({ isLoadingMessages: true });
        try {
          console.log(
            `[ChatStore] Fetching messages for channel: ${channelId}`,
            options,
          );

          const response = await messageAPI.list(channelId, options);
          console.log(`[ChatStore] API Response:`, response.data);

          // Handle different response structures
          let messages = [];
          let hasMore = false;

          if (response.data?.data?.items) {
            // Standard pagination response: { success: true, data: { items: [], hasMore: boolean } }
            messages = response.data.data.items || [];
            hasMore = response.data.data.hasMore ?? false;
          } else if (Array.isArray(response.data?.data)) {
            // Direct array response: { success: true, data: [] }
            messages = response.data.data || [];
            hasMore = false;
          } else if (response.data?.data?.message) {
            // Single message response: { success: true, data: { message: {} } }
            messages = [response.data.data.message];
            hasMore = false;
          } else {
            console.warn(
              "[ChatStore] Unexpected response structure:",
              response.data,
            );
            messages = [];
          }

          set((state) => {
            const existingMessages = state.messagesByChannel[channelId] || [];

            const sortedIncoming = [...messages].sort(
              (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
            );

            let merged;
            if (options.cursor) {
              const existingIds = new Set(existingMessages.map((m) => m._id));
              const uniqueNew = sortedIncoming.filter(
                (m) => !existingIds.has(m._id),
              );
              merged = [...uniqueNew, ...existingMessages];
            } else {
              const freshIds = new Set(sortedIncoming.map((m) => m._id));
              const uniqueExisting = existingMessages.filter(
                (m) => !freshIds.has(m._id) && m.pending,
              );
              merged = [...sortedIncoming, ...uniqueExisting];
            }

            merged.sort(
              (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
            );

            return {
              messagesByChannel: {
                ...state.messagesByChannel,
                [channelId]: merged,
              },
              hasMore: { ...state.hasMore, [channelId]: hasMore },
              isLoadingMessages: false,
            };
          });
        } catch (error) {
          set({ isLoadingMessages: false });
          console.error("Failed to fetch messages:", error);
        }
      },

      sendMessage: async (channelId, content, options = {}) => {
        const user = useAuthStore.getState().user;
        if (!user) return;

        const tempId = `temp-${Date.now()}`;
        const optimisticMessage = {
          _id: tempId,
          channelId,
          content,
          authorId: {
            _id: user._id,
            name: user.name,
            avatar: user.avatar,
          },
          createdAt: new Date().toISOString(),
          pending: true,
          ...options,
        };

        try {
          if (content.trim().startsWith("/flowtask")) {
            const command = content.trim().replace(/^\/flowtask\s*/i, "");
            const { data } = await botAPI.command(command, channelId);
            return data.data;
          }

          // Step 1: Add optimistic message
          get().addMessage(optimisticMessage);

          const { data } = await messageAPI.send(channelId, {
            content,
            ...options,
          });

          const message = data.data.message;

          // Step 2: Replace optimistic message with real one
          set((state) => {
            const channelMsgs = state.messagesByChannel[channelId] || [];
            return {
              messagesByChannel: {
                ...state.messagesByChannel,
                [channelId]: channelMsgs.map((m) =>
                  m._id === tempId ? message : m,
                ),
              },
            };
          });

          return message;
        } catch (error) {
          // Step 3: Remove on failure
          get().removeMessage(tempId, channelId);
          toast.error("Failed to send message");
          throw error;
        }
      },

      editMessage: async (messageId, content) => {
        try {
          const { data } = await messageAPI.edit(messageId, content);
          const message = data.data.message;
          const channelId = message.channelId?.toString();
          if (!channelId) return;
          set((state) => {
            const channelMsgs = state.messagesByChannel[channelId] || [];
            return {
              messagesByChannel: {
                ...state.messagesByChannel,
                [channelId]: channelMsgs.map((m) =>
                  m._id === messageId ? message : m,
                ),
              },
            };
          });
        } catch (error) {
          const msg =
            error.response?.data?.error?.message || "Failed to edit message";
          toast.error(msg);
        }
      },

      deleteMessage: async (messageId, channelId) => {
        try {
          await messageAPI.delete(messageId);
          get().removeMessage(messageId, channelId);
        } catch (error) {
          toast.error("Failed to delete message");
        }
      },

      // ─── Archive ────────────────────────────────────────────────────────
      archiveMessage: async (messageId, channelId) => {
        try {
          const { data } = await messageAPI.archive(messageId);
          const archivedMessage = data.data.message;
          // Update the message in the store to reflect it's archived
          get().updateMessage(archivedMessage);
          // Refresh archived messages list instantly
          get().fetchArchivedMessages();
          toast.success("Message saved");
        } catch (error) {
          toast.error("Failed to archive message");
        }
      },

      unarchiveMessage: async (messageId, channelId) => {
        try {
          const { data } = await messageAPI.unarchive(messageId);
          const unarchivedMessage = data.data.message;
          // Update the message in the store
          get().updateMessage(unarchivedMessage);
          // Refresh archived messages list instantly
          get().fetchArchivedMessages();
          toast.success("Message unsaved");
        } catch (error) {
          toast.error("Failed to restore message");
        }
      },

      // ─── Pin ────────────────────────────────────────────────────────────
      pinMessage: async (messageId, channelId) => {
        try {
          // Optimistic update - update local state immediately
          get().patchMessageLocal(messageId, {
            isPinned: true,
            pinnedAt: new Date().toISOString(),
          });

          const { data } = await messageAPI.pin(messageId);
          const pinnedMessage = data.data.message;
          // Update the message in the store to reflect it's pinned
          get().updateMessage(pinnedMessage);
          toast.success("Message pinned");
        } catch (error) {
          // Revert on error
          get().patchMessageLocal(messageId, {
            isPinned: false,
            pinnedAt: null,
          });
          toast.error("Failed to pin message");
        }
      },

      unpinMessage: async (messageId, channelId) => {
        try {
          // Optimistic update - update local state immediately
          get().patchMessageLocal(messageId, {
            isPinned: false,
            pinnedAt: null,
          });

          const { data } = await messageAPI.unpin(messageId);
          const unpinnedMessage = data.data.message;
          // Update the message in the store
          get().updateMessage(unpinnedMessage);
          toast.success("Message unpinned");
        } catch (error) {
          // Revert on error
          get().patchMessageLocal(messageId, { isPinned: true });
          toast.error("Failed to unpin message");
        }
      },

      archivedMessages: [],
      fetchArchivedMessages: async () => {
        try {
          const { data } = await messageAPI.getArchived();
          set({ archivedMessages: data.data.messages || [] });
        } catch (error) {
          console.error("Failed to fetch archived messages:", error);
        }
      },

      addMessage: (message) => {
        set((state) => {
          const channelId = message.channelId?.toString();
          if (!channelId) return state;

          const existing = state.messagesByChannel[channelId] || [];
          
          // First, check if message already exists by _id - simple duplicate prevention
          if (existing.some((m) => m._id === message._id)) {
            // Message already exists, don't add duplicate
            return state;
          }
          
          // Check if there's a pending message from the same author that needs to be replaced
          // This handles the race condition where socket delivers message after API response
          // We look for pending messages with matching content and author
          const pendingMessage = existing.find(
            (m) => m.pending && 
                   m.authorId?._id === message.authorId?._id &&
                   m.content === message.content &&
                   // Only replace if the pending message is within reasonable time (30 seconds)
                   // to avoid replacing unrelated messages with same content
                   (new Date(message.createdAt) - new Date(m.createdAt)) < 30000
          );
          
          if (pendingMessage) {
            return {
              messagesByChannel: {
                ...state.messagesByChannel,
                [channelId]: existing.map((m) => 
                  m._id === pendingMessage._id ? message : m
                ),
              },
            };
          }
          
          // Add new message
          return {
            messagesByChannel: {
              ...state.messagesByChannel,
              [channelId]: [...existing, message],
            },
          };
        });
      },

      updateMessage: (message) => {
        set((state) => {
          const channelId = message.channelId?.toString();
          if (!channelId) return state;
          const existing = state.messagesByChannel[channelId] || [];
          return {
            messagesByChannel: {
              ...state.messagesByChannel,
              [channelId]: existing.map((m) =>
                m._id === message._id ? message : m,
              ),
            },
          };
        });
      },

      patchMessageLocal: (messageId, patch) => {
        if (!messageId || !patch) return;
        set((state) => {
          const next = { ...state.messagesByChannel };
          for (const channelId of Object.keys(next)) {
            next[channelId] = next[channelId].map((m) =>
              m._id === messageId ? { ...m, ...patch } : m,
            );
          }
          return { messagesByChannel: next };
        });
      },

      removeMessage: (messageId, channelId) => {
        set((state) => {
          // Normalize channelId to string to ensure consistency
          const normalizedChannelId = channelId?.toString();
          if (!normalizedChannelId) return state;
          const existing = state.messagesByChannel[normalizedChannelId] || [];
          return {
            messagesByChannel: {
              ...state.messagesByChannel,
              [normalizedChannelId]: existing.filter(
                (m) => m._id !== messageId,
              ),
            },
          };
        });
      },

      // ─── Reactions ──────────────────────────────────────────────────────
      addReaction: async (messageId, emoji) => {
        try {
          await messageAPI.addReaction(messageId, emoji);
        } catch (error) {
          toast.error("Failed to add reaction");
        }
      },

      removeReaction: async (messageId, emoji) => {
        try {
          await messageAPI.removeReaction(messageId, emoji);
        } catch (error) {
          toast.error("Failed to remove reaction");
        }
      },

      addReactionLocal: (messageId, userId, emoji) => {
        const normalizedMessageId = messageId?.toString();
        const normalizedUserId = userId?.toString();
        if (!normalizedMessageId || !normalizedUserId || !emoji) return;
        set((state) => {
          const newState = { ...state.messagesByChannel };
          for (const channelId of Object.keys(newState)) {
            newState[channelId] = newState[channelId].map((m) => {
              if (m._id !== normalizedMessageId) return m;
              const reactions = [...(m.reactions || [])].map((r) => ({
                ...r,
                users: r.users ?? r.userIds ?? [],
              }));
              const existing = reactions.find((r) => r.emoji === emoji);
              if (existing) {
                if (
                  !existing.users
                    .map((u) => u?.toString())
                    .includes(normalizedUserId)
                ) {
                  existing.users = [...existing.users, normalizedUserId];
                }
              } else {
                reactions.push({ emoji, users: [normalizedUserId] });
              }
              return { ...m, reactions };
            });
          }
          return { messagesByChannel: newState };
        });
      },

      removeReactionLocal: (messageId, userId, emoji) => {
        const normalizedMessageId = messageId?.toString();
        const normalizedUserId = userId?.toString();
        if (!normalizedMessageId || !normalizedUserId || !emoji) return;
        set((state) => {
          const newState = { ...state.messagesByChannel };
          for (const channelId of Object.keys(newState)) {
            newState[channelId] = newState[channelId].map((m) => {
              if (m._id !== normalizedMessageId) return m;
              const reactions = (m.reactions || [])
                .map((r) => ({ ...r, users: r.users ?? r.userIds ?? [] }))
                .map((r) => {
                  if (r.emoji !== emoji) return r;
                  return {
                    ...r,
                    users: r.users.filter(
                      (u) => u?.toString() !== normalizedUserId,
                    ),
                  };
                })
                .filter((r) => r.users.length > 0);
              return { ...m, reactions };
            });
          }
          return { messagesByChannel: newState };
        });
      },

      // ─── Typing ─────────────────────────────────────────────────────────
      setTyping: (channelId, userId, name) => {
        set((state) => ({
          typingByChannel: {
            ...state.typingByChannel,
            [channelId]: {
              ...state.typingByChannel[channelId],
              [userId]: name,
            },
          },
        }));
        // Auto-clear after 5s
        setTimeout(() => {
          get().clearTyping(channelId, userId);
        }, 5000);
      },

      clearTyping: (channelId, userId) => {
        set((state) => {
          const typing = { ...state.typingByChannel[channelId] };
          delete typing[userId];
          return {
            typingByChannel: { ...state.typingByChannel, [channelId]: typing },
          };
        });
      },

      // ─── Presence ───────────────────────────────────────────────────────
      setUserOnline: (userId) => {
        set((state) => {
          const users = new Map(state.onlineUsers);
          users.set(userId, true);
          return { onlineUsers: users, presenceReady: true };
        });
      },

      setUserOffline: (userId) => {
        set((state) => {
          const users = new Map(state.onlineUsers);
          users.delete(userId);
          return { onlineUsers: users, presenceReady: true };
        });
      },

      setOnlineUsersSnapshot: (items) => {
        const next = new Map();
        for (const item of items || []) {
          const id = item?.userId?.toString?.() || item?.userId;
          const flowTaskId =
            item?.flowTaskUserId?.toString?.() || item?.flowTaskUserId;
          if (id) next.set(id.toString(), true);
          if (flowTaskId) next.set(flowTaskId.toString(), true);
        }
        set({ onlineUsers: next, presenceReady: true });
      },

      // ─── Notifications ─────────────────────────────────────────────────
      addNotification: (notification) => {
        set((state) => ({
          notifications: [notification, ...state.notifications].slice(0, 50),
        }));
        if (notification.type === "mention") {
          toast(
            `${notification.authorName} mentioned you in #${notification.channelName}`,
          );
        }
      },

      clearNotifications: () => set({ notifications: [] }),
    }),
    {
      name: "flowtask-chat-storage",
      partialize: (state) => ({ messagesByChannel: state.messagesByChannel }),
    },
  ),
);
