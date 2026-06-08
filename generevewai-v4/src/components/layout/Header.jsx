import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { collection, query, where, getDocs, limit } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { useAuthStore } from '../../store/authStore'

const PAGE_TITLES = {
  '/':               '🏠 Dashboard',
  '/upload':         '📤 Upload Files',
  '/reviewer':       '📖 AI Reviewer',
  '/flashcards':     '🃏 Flashcards',
  '/quiz':           '❓ Practice Quiz',
  '/mock-exam':      '📝 Mock Exam',
  '/study-plan':     '🧠 Study Plan',
  '/analytics':      '📊 Analytics',
  '/achievements':   '🏆 Achievements',
  '/leaderboard':    '🥇 Leaderboard',
  '/notifications':  '🔔 Notifications',
  '/subscription':   '💎 Subscription',
  '/settings':       '⚙️ Settings',
}

export default function Header() {
  const { user }        = useAuthStore()
  const navigate        = useNavigate()
  const { pathname }    = useLocation()
  const [unread, setUnread] = useState(0)
  const streak          = user?.currentStreak || 0
  const title           = PAGE_TITLES[pathname] || 'GeneReviewAI'

  useEffect(() => {
    if (!user) return
    // Count unread notifications — 1 read, small query
    getDocs(
      query(
        collection(db, 'notifications', user.uid, 'items'),
        where('read', '==', false),
        limit(10)
      )
    ).then(snap => setUnread(snap.size)).catch(() => {})
  }, [user, pathname])

  return (
    <header className="sticky top-0 z-10 bg-bg2 border-b border-border
      h-14 flex items-center px-4 md:px-6 gap-3">
      {/* Mobile logo */}
      <div className="lg:hidden flex items-center gap-2">
        <div className="w-7 h-7 gradient-bg rounded-lg flex items-center
          justify-center text-white font-bold text-xs flex-shrink-0">G</div>
      </div>

      <p className="text-sm font-bold text-text hidden md:block">{title}</p>

      <div className="flex-1" />

      {/* Streak */}
      {streak > 0 && (
        <div className="flex items-center gap-1.5 bg-amber/10 border border-amber/30
          rounded-full px-3 py-1 text-xs font-semibold text-amber2">
          🔥 {streak}d
        </div>
      )}

      {/* XP */}
      <div className="hidden sm:flex items-center gap-1.5 bg-primary/10 border
        border-primary/20 rounded-full px-3 py-1 text-xs font-semibold text-primary2">
        ⚡ {(user?.xp || 0).toLocaleString()} XP
      </div>

      {/* Notifications bell */}
      <button
        onClick={() => navigate('/notifications')}
        className="relative w-8 h-8 flex items-center justify-center
          text-text2 hover:text-text transition-colors"
      >
        🔔
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full
            bg-red text-white text-[9px] font-bold flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Avatar */}
      <button
        onClick={() => navigate('/settings')}
        className="w-8 h-8 gradient-bg rounded-full flex items-center
          justify-center text-white text-xs font-bold flex-shrink-0
          hover:opacity-90 transition-opacity"
      >
        {(user?.displayName || 'U')[0].toUpperCase()}
      </button>
    </header>
  )
}
