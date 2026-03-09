
import { useState } from 'react'
import { X, Users, Hash, Lock, Settings, UserPlus, LogOut, Shield, Trash2 } from 'lucide-react'
import { useChannelStore } from '../../stores/channelStore'
import { useChatStore } from '../../stores/chatStore'
import { useAuthStore } from '../../stores/authStore'
import { Avatar } from './MemberAvatarGroup'
import AddMemberModal from './AddMemberModal'

export default function ChannelInfoPanel({ channel, onOpenProfile }) {
  const { membersByChannel, isMembersLoading, setShowInfoPanel, leaveChannel, deleteChannel } = useChannelStore()
  const { onlineUsers, presenceReady } = useChatStore()
  const { user } = useAuthStore()
  const [showAddMemberModal, setShowAddMemberModal] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  if (!channel) return null

  const members = membersByChannel[channel._id] || []
  const isMemberOnline = (m) => {
    if (!presenceReady) return m.onlineStatus === 'online'
    const id = m?._id || m?.userId
    return !!(onlineUsers?.has?.(id?.toString?.() || id) || onlineUsers?.has?.(m?.flowTaskUserId?.toString?.() || m?.flowTaskUserId))
  }
  const onlineMembers = members.filter(isMemberOnline)
  const offlineMembers = members.filter((m) => !isMemberOnline(m))
  
  // Check if user is owner from the members array
  const currentUserMember = members.find(m => 
    m._id === user?._id || 
    m.userId === user?._id ||
    m.userId?._id === user?._id
  )
  const isOwner = currentUserMember?.channelRole === 'owner' || currentUserMember?.role === 'owner'
  
  // Check visibility - handle various cases
  const isPrivate = channel.visibility === 'private' || channel.visibility === 'Private'
  const isDM = channel.type === 'dm'
  
  // Debug logging (can be removed in production)
 
  const handleLeaveChannel = async () => {
    if (!confirm('Are you sure you want to leave this channel?')) return
    
    setIsLeaving(true)
    try {
      await leaveChannel(channel._id)
      setShowInfoPanel(false)
    } catch (error) {
      console.error('Failed to leave channel:', error)
      alert('Failed to leave channel. Please try again.')
    } finally {
      setIsLeaving(false)
    }
  }

  const handleDeleteChannel = async () => {
    if (!confirm(`Are you sure you want to delete "${channel.name}"? This action cannot be undone.`)) return
    
    setIsDeleting(true)
    try {
      await deleteChannel(channel._id)
      setShowInfoPanel(false)
    } catch (error) {
      console.error('Failed to delete channel:', error)
      alert(error.response?.data?.error?.message || 'Failed to delete channel. Only channel owners can delete private channels.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div
      className="flex flex-col h-full animate-slide-in-right fixed inset-y-0 right-0 md:relative md:inset-auto"
      style={{
        width: 'var(--profile-panel-width)',
        minWidth: 'var(--profile-panel-width)',
        maxWidth: '100vw md:var(--profile-panel-width)',
        borderLeft: '1px solid var(--border-primary)',
        background: 'var(--bg-secondary)',
        zIndex: 34,
      }}
    >
      <div
        className="flex items-center justify-between px-4 shrink-0"
        style={{
          height: 'var(--header-height)',
          borderBottom: '1px solid var(--border-secondary)',
        }}
      >
        <div className="flex items-center gap-2">
          <Hash size={14} style={{ color: 'var(--text-muted)' }} />
          <span
            className="font-bold text-sm truncate text-black"
          >
            {channel.name}
          </span>
        </div>
        <button
          onClick={() => setShowInfoPanel(false)}
          className="p-1.5 rounded-md cursor-pointer transition-colors"
          style={{ color: 'var(--text-muted)', background: 'transparent', border: 'none' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="px-4 py-4" style={{ borderBottom: '1px solid var(--border-secondary)' }}>
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center mb-3"
            style={{ background: 'var(--bg-gray-700)' }}
          >
            <Hash size={24} style={{ color: 'var(--text-muted)' }} />
          </div>

          <h3 className="text-lg font-bold mb-1" style={{ color: 'var(--text-black)' }}>
            {channel.name}
          </h3>

          {channel.description && (
            <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {channel.description}
            </p>
          )}

          {channel.topic && (
            <div className="mb-3">
              <p
                className="text-[10px] font-semibold uppercase tracking-wider mb-1"
                style={{ color: 'var(--text-muted)' }}
              >
                Topic
              </p>
              <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
                {channel.topic}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-gray-500)' }}>
            <span className="flex items-center gap-1.5">
              <Users size={12} />
              {members.length} members
            </span>
            {channel.visibility === 'private' && (
              <span className="flex items-center gap-1.5">
                <Lock size={12} />
                Private
              </span>
            )}
            {channel.type && (
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-medium uppercase"
                style={{ background: 'var(--bg-hover)', color: 'var(--text-secondary)' }}
              >
                {channel.type}
              </span>
            )}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="flex items-center justify-between mb-3">
            <p
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              Members — {members.length}
            </p>
            {isMembersLoading && (
              <div
                className="w-4 h-4 border-2 border-t-transparent rounded-full animate-spin"
                style={{ borderColor: 'var(--accent-primary)', borderTopColor: 'transparent' }}
              />
            )}
          </div>

          {onlineMembers.length > 0 && (
            <div className="mb-3">
              <p
                className="text-[10px] font-medium uppercase tracking-wider mb-2"
                style={{ color: 'var(--status-online)' }}
              >
                Online — {onlineMembers.length}
              </p>
              <div className="flex flex-col gap-0.5">
                {onlineMembers.map((member) => (
                  <MemberRow
                    key={member._id || member.flowTaskUserId}
                    member={member}
                    onOpenProfile={onOpenProfile}
                  />
                ))}
              </div>
            </div>
          )}

          {offlineMembers.length > 0 && (
            <div>
              {onlineMembers.length > 0 && (
                <p
                  className="text-[10px] font-medium uppercase tracking-wider mb-2"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Offline — {offlineMembers.length}
                </p>
              )}
              <div className="flex flex-col gap-0.5">
                {offlineMembers.map((member) => (
                  <MemberRow
                    key={member._id || member.flowTaskUserId}
                    member={member}
                    onOpenProfile={onOpenProfile}
                  />
                ))}
              </div>
            </div>
          )}

          {members.length === 0 && !isMembersLoading && (
            <div className="text-center py-6">
              <Users size={24} style={{ color: 'var(--text-muted)', margin: '0 auto 8px' }} />
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                No members found
              </p>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        {!isDM && (
          <div className="px-4 py-3" style={{ borderTop: '1px solid var(--border-secondary)' }}>
        
            
            {/* Add Member Button - for private channels, owner only */}
            {isPrivate && isOwner && (
              <button
                onClick={() => setShowAddMemberModal(true)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg mb-2 transition-colors"
                style={{ 
                  background: 'var(--accent-primary)', 
                  color: 'white',
                  border: 'none'
                }}
              >
                <UserPlus size={16} />
                <span className="text-sm font-medium">Add Member</span>
              </button>
            )}

            {/* Delete Channel Button - for private channels, owner only */}
            {isPrivate && isOwner && (
              <button
                onClick={handleDeleteChannel}
                disabled={isDeleting}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg mb-2 transition-colors disabled:opacity-50"
                style={{ 
                  background: 'transparent', 
                  color: '#dc2626',
                  border: '1px solid #dc2626'
                }}
              >
                <Trash2 size={16} />
                <span className="text-sm font-medium">
                  {isDeleting ? 'Deleting...' : 'Delete Channel'}
                </span>
              </button>
            )}

            {/* Leave Channel Button - for all channels except DM */}
            <button
              onClick={handleLeaveChannel}
              disabled={isLeaving}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg transition-colors disabled:opacity-50"
              style={{ 
                background: 'transparent', 
                color: '#dc2626',
                border: '1px solid var(--border-secondary)'
              }}
            >
              <LogOut size={16} />
              <span className="text-sm font-medium">
                {isLeaving ? 'Leaving...' : 'Leave Channel'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Add Member Modal */}
      {showAddMemberModal && (
        <AddMemberModal 
          channel={channel} 
          onClose={() => setShowAddMemberModal(false)} 
        />
      )}
    </div>
  )
}

function MemberRow({ member, onOpenProfile }) {
  const isOnline = member.onlineStatus === 'online'
  const isAway = member.onlineStatus === 'away'

  return (
    <button
      onClick={() => onOpenProfile?.(member)}
      className="flex items-center gap-2.5 px-2 py-1.5 rounded-md transition-colors w-full text-left cursor-pointer"
      style={{ background: 'transparent', border: 'none' }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      <Avatar member={member} size={32} showStatus={true} />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate" style={{ color: 'var(--text-black)' }}>
          {member.name}
        </p>
        <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
          {member.role
            ? member.role.charAt(0).toUpperCase() + member.role.slice(1)
            : member.email}
        </p>
      </div>

      {member.channelRole === 'owner' && (
        <span
          className="text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0"
          style={{ background: 'rgba(236,178,46,0.15)', color: 'var(--accent-yellow)' }}
        >
          Owner
        </span>
      )}
      {member.channelRole === 'admin' && (
        <span
          className="text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0"
          style={{ background: 'rgba(124,58,237,0.15)', color: 'var(--accent-purple)' }}
        >
          Admin
        </span>
      )}
    </button>
  )
}

