import { useState, useEffect } from 'react'
import { X, Search, UserPlus, Check } from 'lucide-react'
import { useChannelStore } from '../../stores/channelStore'
import { useAuthStore } from '../../stores/authStore'

export default function AddMemberModal({ channel, onClose }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [users, setUsers] = useState([])
  const [selectedUsers, setSelectedUsers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [isAdding, setIsAdding] = useState(false)

  const { searchUsersToAdd, getAvailableUsers, addMemberToChannel } = useChannelStore()
  const { user } = useAuthStore()

  // Get current member IDs to filter out
  const currentMemberIds = (channel?.members || []).map(m => 
    m._id || m.userId?._id || m.userId
  )

  useEffect(() => {
    loadUsers()
  }, [])

  useEffect(() => {
    if (searchQuery.trim()) {
      searchUsers(searchQuery)
    } else {
      loadUsers()
    }
  }, [searchQuery])

  const loadUsers = async () => {
    setIsLoading(true)
    try {
      const availableUsers = await getAvailableUsers()
      // Filter out current members and self
      const filtered = availableUsers.filter(u => 
        !currentMemberIds.includes(u._id) && 
        u._id !== user?._id
      )
      setUsers(filtered)
    } catch (error) {
      console.error('Failed to load users:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const searchUsers = async (query) => {
    setIsLoading(true)
    try {
      const results = await searchUsersToAdd(query)
      // Filter out current members and self
      const filtered = results.filter(u => 
        !currentMemberIds.includes(u._id) && 
        u._id !== user?._id
      )
      setUsers(filtered)
    } catch (error) {
      console.error('Failed to search users:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const toggleUserSelection = (userId) => {
    setSelectedUsers(prev => 
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    )
  }

  const handleAddMembers = async () => {
    if (selectedUsers.length === 0) return

    setIsAdding(true)
    try {
      for (const userId of selectedUsers) {
        await addMemberToChannel(channel._id, userId)
      }
      onClose()
    } catch (error) {
      console.error('Failed to add members:', error)
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Modal */}
      <div 
        className="relative bg-white rounded-lg shadow-xl w-full max-w-md mx-4 max-h-[80vh] flex flex-col"
        style={{ background: 'var(--bg-secondary)' }}
      >
        {/* Header */}
        <div 
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: 'var(--border-secondary)' }}
        >
          <div className="flex items-center gap-2">
            <UserPlus size={20} style={{ color: 'var(--accent-primary)' }} />
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Add Members
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-gray-100 transition-colors"
            style={{ color: 'var(--text-muted)' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3">
          <div 
            className="flex items-center gap-2 px-3 py-2 rounded-lg border"
            style={{ 
              background: 'var(--bg-primary)',
              borderColor: 'var(--border-secondary)'
            }}
          >
            <Search size={18} style={{ color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent outline-none text-sm"
              style={{ color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        {/* User List */}
        <div className="flex-1 overflow-y-auto px-4 pb-4" style={{ maxHeight: '300px' }}>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div 
                className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
                style={{ borderColor: 'var(--accent-primary)', borderTopColor: 'transparent' }}
              />
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                No users found
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {users.map(u => (
                <button
                  key={u._id}
                  onClick={() => toggleUserSelection(u._id)}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors hover:bg-gray-100"
                  style={{ 
                    background: selectedUsers.includes(u._id) ? 'var(--bg-hover)' : 'transparent'
                  }}
                >
                  <div 
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white font-medium shrink-0"
                    style={{ background: 'var(--accent-primary)' }}
                  >
                    {u.name?.[0]?.toUpperCase() || u.email?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                      {u.name || 'Unknown'}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {u.email}
                    </p>
                  </div>
                  {selectedUsers.includes(u._id) && (
                    <Check size={18} style={{ color: 'var(--accent-primary)' }} />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {selectedUsers.length > 0 && (
          <div 
            className="px-4 py-3 border-t flex items-center justify-between"
            style={{ borderColor: 'var(--border-secondary)' }}
          >
            <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {selectedUsers.length} member{selectedUsers.length > 1 ? 's' : ''} selected
            </span>
            <button
              onClick={handleAddMembers}
              disabled={isAdding}
              className="px-4 py-2 rounded-lg text-white font-medium text-sm transition-colors disabled:opacity-50"
              style={{ background: 'var(--accent-primary)' }}
            >
              {isAdding ? 'Adding...' : 'Add Members'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

