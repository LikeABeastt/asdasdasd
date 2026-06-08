import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import {
  getNotifications,
  markAllRead,
  markRead,
} from '../lib/notifications'
import Card   from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge  from '../components/ui/Badge'
import { motion, AnimatePresence } from 'framer-motion'

const TYPE_CONFIG = {
  streak_warning: { icon: '🔥', color: 'border-red/40  bg-red/5'    },
  achievement:    { icon: '🏆', color: 'border-amber/40 bg-amber/5'  },
  xp_milestone:   { icon: '⚡', color: 'border-primary/40 bg-primary/5' },
  quiz_reminder:  { icon: '❓', color: 'border-purple/40 bg-purple/5' },
  flashcard_due:  { icon: '🃏', color: 'border-cyan/40 bg-cyan/5'    },
  default:        { icon: '🔔', color: 'border-border bg-surface'    },
}

function timeAgo(timestamp) {
  if (!timestamp) return ''
  const secs = Math.floor((Date.now() - timestamp.toMillis()) / 1000)
  if (secs < 60)   return 'just now'
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`
  if (secs < 86400)return `${Math.floor(secs / 3600)}h ago`
  return `${Math.floor(secs / 86400)}d ago`
}

export default function Notifications() {
  const { user }     = useAuthStore()
  const navigate     = useNavigate()
  const [items, setItems]   = useState([])
  const [loading, setLoading] = useState(true)
  const [marking, setMarking] = useState(false)

  useEffect(() => { loadNotifs() }, [])

  const loadNotifs = async () => {
    if (!user) return
    const list = await getNotifications(user.uid)
    setItems(list)
    setLoading(false)
  }

  const handleMarkAll = async () => {
    setMarking(true)
    await markAllRead(user.uid)
    setItems(prev => prev.map(n => ({ ...n, read: true })))
    setMarking(false)
  }

  const handleRead = async (id, actionUrl) => {
    await markRead(user.uid, id)
    setItems(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    if (actionUrl) navigate(actionUrl)
  }

  const unread = items.filter(n => !n.read).length

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">🔔 Notifications</h1>
          <p className="text-text3 text-sm mt-0.5">
            {unread > 0 ? `${unread} unread` : 'All caught up!'}
          </p>
        </div>
        {unread > 0 && (
          <Button size="sm" variant="ghost" onClick={handleMarkAll} loading={marking}>
            Mark all read
          </Button>
        )}
      </div>

      <Card>
        {loading ? (
          <div className="text-center py-10">
            <p className="text-text3 text-sm">Loading…</p>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-14">
            <p className="text-5xl mb-3">🔔</p>
            <p className="text-text3 text-sm">No notifications yet</p>
            <p className="text-text3 text-xs mt-1">
              We'll notify you about streaks, achievements, and more.
            </p>
          </div>
        ) : (
          <AnimatePresence>
            <div className="space-y-2">
              {items.map((n, i) => {
                const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.default
                return (
                  <motion.div
                    key={n.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => handleRead(n.id, n.actionUrl)}
                    className={`flex items-start gap-3 p-3 rounded-xl border
                      cursor-pointer transition-all
                      ${n.read
                        ? 'border-border bg-bg3 opacity-60'
                        : `${cfg.color} border`}
                      hover:opacity-100`}
                  >
                    <span className="text-2xl flex-shrink-0 mt-0.5">{cfg.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-sm font-semibold text-text">{n.title}</p>
                        {!n.read && (
                          <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0"/>
                        )}
                      </div>
                      <p className="text-xs text-text2 leading-relaxed">{n.body}</p>
                      <p className="text-[10px] text-text3 mt-1">{timeAgo(n.createdAt)}</p>
                    </div>
                    {n.actionUrl && (
                      <span className="text-text3 text-xs flex-shrink-0">→</span>
                    )}
                  </motion.div>
                )
              })}
            </div>
          </AnimatePresence>
        )}
      </Card>
    </div>
  )
}
