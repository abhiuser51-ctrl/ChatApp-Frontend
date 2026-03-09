import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { channelAPI, readReceiptAPI, authAPI } from '../services/api'

export const useChannelStore = create(
  persist(
    (set, get) => ({
  channels: [],
  activeChannelId: null,
  unreads: {},
  isLoading: false,
  highlightedMessageId: null,

  membersByChannel: {},
  isMembersLoading: false,

  showInfoPanel: false,

  fetchChannels: async () => {
    set({ isLoading: true })
    try {
      const { data } = await channelAPI.list()
      set({ channels: data.data.channels, isLoading: false })
      get().fetchUnreads()
    } catch (error) {
      set({ isLoading: false })
      console.error('Failed to fetch channels:', error)
    }
  },

  fetchUnreads: async () => {
    try {
      const { data } = await readReceiptAPI.getUnread()
      const unreads = {}
      for (const item of data.data.unreads) {
        unreads[item.channelId || item._id] = item.unreadCount || 0
      }
      set({ unreads })
    } catch (error) {
      console.error('Failed to fetch unreads:', error)
    }
  },

  setActiveChannel: (channelId) => {
    set({ activeChannelId: channelId, showInfoPanel: false })
    if (channelId) {
      readReceiptAPI.markRead(channelId).catch(() => {})
      set((state) => ({
        unreads: { ...state.unreads, [channelId]: 0 },
      }))
      get().fetchMembers(channelId)
    }
  },

  fetchMembers: async (channelId) => {
    if (!channelId) return
    set({ isMembersLoading: true })
    try {
      const { data } = await channelAPI.getMembers(channelId)
      set((state) => ({
        membersByChannel: {
          ...state.membersByChannel,
          [channelId]: data.data.members,
        },
        isMembersLoading: false,
      }))
    } catch (error) {
      set({ isMembersLoading: false })
      console.error('Failed to fetch members:', error)
    }
  },

  toggleInfoPanel: () => {
    set((state) => ({ showInfoPanel: !state.showInfoPanel }))
  },

  setShowInfoPanel: (show) => {
    set({ showInfoPanel: show })
  },

  setHighlightedMessage: (messageId) => {
    set({ highlightedMessageId: messageId })
  },

  clearHighlightedMessage: () => {
    set({ highlightedMessageId: null })
  },

  addChannel: (channel) => {
    set((state) => {
      if (state.channels.some((c) => c._id === channel._id)) return state
      return { channels: [...state.channels, channel] }
    })
  },

  removeChannel: (channelId) => {
    set((state) => ({
      channels: state.channels.filter((c) => c._id !== channelId),
      activeChannelId: state.activeChannelId === channelId ? null : state.activeChannelId,
    }))
  },

  updateChannel: (channelId, updates) => {
    set((state) => ({
      channels: state.channels.map((c) =>
        c._id === channelId ? { ...c, ...updates } : c,
      ),
    }))
  },

  updateUnread: (channelId, count) => {
    set((state) => ({
      unreads: { ...state.unreads, [channelId]: count },
    }))
  },

  updateMembersForChannel: (channelId, members) => {
    set((state) => ({
      membersByChannel: {
        ...state.membersByChannel,
        [channelId]: members,
      },
    }))
  },

  getActiveChannel: () => {
    const { channels, activeChannelId } = get()
    return channels.find((c) => c._id === activeChannelId) || null
  },

  getChannelsByType: (type) => {
    return get().channels.filter((c) => c.type === type)
  },

  createChannel: async (data) => {
    const { data: res } = await channelAPI.create(data)
    set((state) => ({ channels: [...state.channels, res.data.channel] }))
    return res.data.channel
  },

  createDM: async (targetUserId) => {
    const { data: res } = await channelAPI.createDM(targetUserId)
    const channel = res.data.channel
    set((state) => {
      if (state.channels.some((c) => c._id === channel._id)) return state
      return { channels: [...state.channels, channel] }
    })
    return channel
  },

  // Add a member to a channel
  addMemberToChannel: async (channelId, userId) => {
    try {
      await channelAPI.addMember(channelId, userId)
      // Refresh members after adding
      get().fetchMembers(channelId)
      return true
    } catch (error) {
      console.error('Failed to add member:', error)
      throw error
    }
  },

  // Leave a channel
  leaveChannel: async (channelId) => {
    try {
      await channelAPI.leave(channelId)
      // Remove channel from list
      get().removeChannel(channelId)
      return true
    } catch (error) {
      console.error('Failed to leave channel:', error)
      throw error
    }
  },

  // Delete a channel (owner only, private channels)
  deleteChannel: async (channelId) => {
    try {
      await channelAPI.delete(channelId)
      // Remove channel from list
      get().removeChannel(channelId)
      return true
    } catch (error) {
      console.error('Failed to delete channel:', error)
      throw error
    }
  },

  // Search users to add to channel
  searchUsersToAdd: async (query) => {
    try {
      const { data } = await authAPI.searchUsers(query)
      return data.data.users || []
    } catch (error) {
      console.error('Failed to search users:', error)
      return []
    }
  },

  // Get all available users
  getAvailableUsers: async () => {
    try {
      const { data } = await authAPI.getFlowTaskUsers()
      return data.data.users || []
    } catch (error) {
      console.error('Failed to get users:', error)
      return []
    }
  },
}),
{
  name: 'flowtask-channel-storage',
  partialize: (state) => ({ activeChannelId: state.activeChannelId }),
}
)
)
