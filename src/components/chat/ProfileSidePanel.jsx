import { useRef, useState } from 'react'
import { X, Mail, Building2, Shield, Clock, Camera } from 'lucide-react'
import { Avatar } from './MemberAvatarGroup'
import { useAuthStore } from '../../stores/authStore'
import { useChatStore } from '../../stores/chatStore'
import toast from 'react-hot-toast'

export default function ProfileSidePanel({ user, onClose }) {
  const { user: authUser, updateAvatar } = useAuthStore()
  const { onlineUsers, presenceReady } = useChatStore()
  const fileInputRef = useRef(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadPercent, setUploadPercent] = useState(0)

  if (!user) return null

  const isSelf =
    (authUser?._id && user?._id && authUser._id === user._id) ||
    (authUser?.flowTaskUserId && user?.flowTaskUserId && authUser.flowTaskUserId === user.flowTaskUserId)

  const displayUser = isSelf ? (authUser || user) : user

  const statusColors = {
    online: 'var(--status-online)',
    away: 'var(--status-away)',
    dnd: 'var(--status-dnd)',
    offline: 'var(--status-offline)',
  }

  const statusLabels = {
    online: 'Active',
    away: 'Away',
    dnd: 'Do Not Disturb',
    offline: 'Offline',
  }

  const displayStatus = displayUser.onlineStatus
  const idKey = displayUser?._id?.toString?.() || displayUser?._id
  const flowTaskKey = displayUser?.flowTaskUserId?.toString?.() || displayUser?.flowTaskUserId
  const isCurrentlyOnline = presenceReady
    ? !!(onlineUsers?.has?.(idKey) || onlineUsers?.has?.(flowTaskKey))
    : displayStatus === 'online'

  const status =
    displayStatus === 'away' || displayStatus === 'dnd'
      ? displayStatus
      : (isCurrentlyOnline ? 'online' : 'offline')

  return (
    <div 
      className="profile-panel fixed inset-y-0 right-0 md:relative md:inset-auto animate-slide-in-right"
      style={{
        width: 'var(--profile-panel-width)',
        minWidth: 'var(--profile-panel-width)',
        maxWidth: '100vw md:var(--profile-panel-width)',
        background: 'var(--bg-secondary)',
        zIndex: 35,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid var(--border-secondary)',
          height: 'var(--header-height)',
        }}
      >
        <h3 style={{ color: 'var(--text-black)', fontSize: 15, fontWeight: 700 }}>Profile</h3>
        <button
          onClick={onClose}
          style={{
            width: 28, height: 28, borderRadius: 'var(--radius-md)',
            background: 'transparent', border: 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: 'var(--text-muted)',
            transition: 'background var(--transition-fast)',
          }}
          onMouseEnter={(e) => e.currentTarget.style.background = 'var(--bg-hover)'}
          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
        >
          <X size={16} />
        </button>
      </div>

      {/* Avatar Section */}
      <div style={{ padding: '24px 16px 16px', textAlign: 'center' }}>
        <div style={{ display: 'inline-block', position: 'relative' }}>
          <Avatar
            member={{
              name: displayUser.name || '?',
              avatar: displayUser.avatar,
              onlineStatus: status,
            }}
            size={80}
            showStatus={true}
          />

          {isSelf && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  if (!file.type?.startsWith('image/')) {
                    toast.error('Please select an image file')
                    return
                  }
                  setIsUploading(true)
                  setUploadPercent(0)
                  try {
                    await updateAvatar(file, {
                      onUploadProgress: (evt) => {
                        const total = evt?.total || 0
                        const loaded = evt?.loaded || 0
                        if (total > 0) {
                          const raw = Math.min(100, Math.max(0, Math.round((loaded * 100) / total)))
                          setUploadPercent(Math.min(90, raw))
                        }
                      },
                    })
                    setUploadPercent(100)
                  } catch (error) {
                    const msg = error.response?.data?.error?.message || 'Failed to update avatar'
                    toast.error(msg)
                  } finally {
                    setTimeout(() => {
                      setIsUploading(false)
                      setUploadPercent(0)
                    }, 250)
                    if (fileInputRef.current) fileInputRef.current.value = ''
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  position: 'absolute',
                  bottom: -2,
                  right: -2,
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: 'var(--text-black)',
                  boxShadow: 'var(--shadow-sm)',
                }}
                title="Change photo"
              >
                <Camera size={16} />
              </button>

              {isUploading && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '50%',
                    background: 'rgba(0,0,0,0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'column',
                    gap: 6,
                    color: 'white',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 6,
                      background: 'rgba(255,255,255,0.25)',
                      borderRadius: 999,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${uploadPercent}%`,
                        background: 'white',
                        transition: 'width 120ms linear',
                      }}
                    />
                  </div>
                  <div>{uploadPercent}%</div>
                </div>
              )}
            </>
          )}
        </div>
        <h2 style={{
          color: 'var(--text-black)',
          fontSize: 20,
          fontWeight: 700,
          marginTop: 12,
        }}>
          {displayUser.name || 'Unknown User'}
        </h2>
        {displayUser.title && (
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            {displayUser.title}
          </p>
        )}

        {/* Status Indicator */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            marginTop: 8,
            padding: '4px 12px',
            borderRadius: 'var(--radius-full)',
            background: 'var(--bg-hover)',
          }}
        >
          <span
            style={{
              width: 8, height: 8,
              borderRadius: '50%',
              background: statusColors[status],
            }}
          />
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>
            {statusLabels[status]}
          </span>
        </div>
      </div>

      {/* Divider */}
      <div style={{ height: 1, background: 'var(--border-secondary)', margin: '0 16px' }} />

      {/* Info Fields */}
      <div style={{ padding: '16px' }}>
        <InfoRow
          icon={Mail}
          label="Email"
          value={displayUser.email}
        />
        <InfoRow
          icon={Shield}
          label="Role"
          value={displayUser.role ? displayUser.role.charAt(0).toUpperCase() + displayUser.role.slice(1) : 'Employee'}
        />
        {displayUser.departmentNames && displayUser.departmentNames.length > 0 && (
          <InfoRow
            icon={Building2}
            label="Department"
            value={displayUser.departmentNames.join(', ')}
          />
        )}
        {displayUser.department && typeof displayUser.department === 'string' && (
          <InfoRow
            icon={Building2}
            label="Department"
            value={displayUser.department}
          />
        )}
        {displayUser.lastSeen && (
          <InfoRow
            icon={Clock}
            label="Last Active"
            value={formatLastSeen(displayUser.lastSeen)}
          />
        )}
      </div>

      {/* Divider */}
      <div style={{ height: 1, background: 'var(--border-secondary)', margin: '0 16px' }} />

      {/* Footer note */}
      <div style={{ padding: '12px 16px' }}>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' }}>
          Profile information is synced from FlowTask
        </p>
      </div>
    </div>
  )
}

function InfoRow({ icon: Icon, label, value }) {
  if (!value) return null

  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
      <div
        style={{
          width: 28, height: 28, borderRadius: 'var(--radius-md)',
          background: 'var(--bg-hover)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0, marginTop: 1,
        }}
      >
        <Icon size={14} style={{ color: 'var(--text-muted)' }} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500, marginBottom: 1 }}>
          {label}
        </p>
        <p style={{
          fontSize: 14, color: 'var(--text-primary)', fontWeight: 500,
          wordBreak: 'break-word',
        }}>
          {value}
        </p>
      </div>
    </div>
  )
}

function formatLastSeen(dateStr) {
  const d = new Date(dateStr)
  const now = new Date()
  const diff = now - d
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return d.toLocaleDateString()
}
