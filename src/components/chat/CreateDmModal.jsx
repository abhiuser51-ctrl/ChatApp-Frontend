import { useEffect, useMemo, useState } from 'react'
import { X, Search, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { authAPI } from '../../services/api'
import { useAuthStore } from '../../stores/authStore'
import { useChatStore } from '../../stores/chatStore'
import { useChannelStore } from '../../stores/channelStore'

export default function CreateDmModal({ onClose }) {
  const { user } = useAuthStore()
  const { onlineUsers } = useChatStore()
  const { presenceReady } = useChatStore()
  const { channels, createDM, setActiveChannel } = useChannelStore()

  const [query, setQuery] = useState('')
  const [allUsers, setAllUsers] = useState([])
  const [users, setUsers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [isCreatingFor, setIsCreatingFor] = useState(null)

  useEffect(() => {
    const fetchUsers = async () => {
      setIsLoading(true)
      try {
        // Try to fetch from FlowTask API first, fallback to local search
        try {
          const { data } = await authAPI.getFlowTaskUsers()
          const foundUsers = (data?.data?.users || []).filter(
            (u) => u?._id && u._id !== user?._id,
          )
          setAllUsers(foundUsers)
          setUsers(foundUsers)
        } catch (flowTaskError) {
          // Fallback to local user search if FlowTask fails
          const { data } = await authAPI.searchUsers('')
          const foundUsers = (data?.data?.users || []).filter(
            (u) => u?._id && u._id !== user?._id,
          )
          setAllUsers(foundUsers)
          setUsers(foundUsers)
        }
      } catch (error) {
        toast.error('Failed to fetch users')
      } finally {
        setIsLoading(false)
      }
    }

    fetchUsers()
  }, [user?._id])

  useEffect(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      setUsers(allUsers)
      return
    }

    const filtered = allUsers.filter((member) => {
      const name = member?.name?.toLowerCase() || ''
      const email = member?.email?.toLowerCase() || ''
      return name.includes(q) || email.includes(q)
    })

    setUsers(filtered)
  }, [query, allUsers])

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      // Check online status using both _id and flowTaskUserId for FlowTask users
      const aOnline = presenceReady
        ? (onlineUsers?.has?.(a._id) || onlineUsers?.has?.(a.flowTaskUserId))
        : a.onlineStatus === 'online'
      const bOnline = presenceReady
        ? (onlineUsers?.has?.(b._id) || onlineUsers?.has?.(b.flowTaskUserId))
        : b.onlineStatus === 'online'
      if (aOnline !== bOnline) return aOnline ? -1 : 1
      return (a.name || '').localeCompare(b.name || '')
    })
  }, [users, onlineUsers, presenceReady])

  const handleCreateDm = async (targetUser) => {
    if (!targetUser?._id) return

    const targetRef = targetUser.flowTaskUserId || targetUser._id
    setIsCreatingFor(targetUser._id)
    try {
      const existingDm = channels.find(
        (c) =>
          c.type === 'dm' &&
          (c.dmRecipientId === targetUser._id ||
            c.dmRecipientId === targetRef ||
            c.dmParticipants?.includes?.(targetUser._id) ||
            c.dmParticipants?.includes?.(targetRef)),
      )

      if (existingDm) {
        setActiveChannel(existingDm._id)
        onClose?.()
        return
      }

      const channel = await createDM(targetRef)
      setActiveChannel(channel._id)
      onClose?.()
    } catch (error) {
      const msg = error.response?.data?.error?.message || 'Failed to create DM'
      toast.error(msg)
    } finally {
      setIsCreatingFor(null)
    }
  }

  return (
    <div
      className="absolute inset-0 bg-black/10 z-50 flex items-center justify-start p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full h-auto max-w-md ml-2 bg-white rounded-xl flex flex-col shadow-2xl overflow-hidden animate-fade-in-up" style={{ maxHeight: '90vh', background: 'var(--bg-primary)' }}>
        <div
          className="flex items-center justify-between px-5 py-4 flex-shrink-0"
          style={{ borderBottom: '1px solid var(--border-secondary)' }}
        >
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--text-black)' }}>
              New direct message
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-gray-600)' }}>
              Search teammates and start chatting
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md cursor-pointer transition-colors"
            style={{ color: 'var(--text-muted)', background: 'transparent', border: 'none' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3 flex-1 flex flex-col min-h-0">
          <div
            className="flex items-center gap-2 rounded-md px-3 py-2 flex-shrink-0"
            style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border-primary)',
            }}
          >
            <Search size={16} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email"
              autoFocus
              className="flex-1 bg-transparent border-none outline-none text-sm"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>

          <div 
            className="flex-1 overflow-y-auto scrollbar-hide space-y-1 pr-1 min-h-0"
            style={{
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
            }}
          >
            <style>{`
              .scrollbar-hide::-webkit-scrollbar {
                display: none;
              }
            `}</style>
            
            {isLoading && (
              <div className="flex items-center gap-2 px-2 py-3 text-sm" style={{ color: 'var(--text-muted)' }}>
                <Loader2 size={16} className="animate-spin" />
                Loading users...
              </div>
            )}

            {!isLoading && sortedUsers.length === 0 && (
              <p className="text-xs px-1 py-2" style={{ color: 'var(--text-muted)' }}>
                No users found.
              </p>
            )}

            {!isLoading &&
              sortedUsers.map((member) => {
                // Check online status using both _id and flowTaskUserId for FlowTask users
                const isOnline = presenceReady
                  ? (onlineUsers?.has?.(member._id) || onlineUsers?.has?.(member.flowTaskUserId))
                  : member.onlineStatus === 'online'
                const firstLetter = (member.name || 'U')[0].toUpperCase()
                const isCreating = isCreatingFor === member._id

                return (
                  <button
                    key={member._id}
                    type="button"
                    disabled={isCreating}
                    onClick={() => handleCreateDm(member)}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left transition-colors cursor-pointer disabled:opacity-60"
                    style={{ background: 'transparent', border: 'none' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-gray-300 overflow-hidden">
                        {member.avatar ? (
                          <img
                            src={member.avatar}
                            alt={member.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          firstLetter
                        )}
                      </div>
                      <div
                        className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 border-2 rounded-full"
                        style={{
                          background: isOnline ? '#10b981' : '#6b7280',
                          borderColor: 'var(--bg-primary)',
                        }}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                        {member.name}
                      </p>
                      <p className="text-xs truncate" style={{ color: isOnline ? '#10b981' : 'var(--text-muted)' }}>
                        {isOnline ? 'Online' : 'Offline'}
                      </p>
                    </div>

                    {isCreating && <Loader2 size={15} className="animate-spin" style={{ color: 'var(--text-muted)' }} />}
                  </button>
                )
              })}
          </div>
        </div>
      </div>
    </div>
  )
}
