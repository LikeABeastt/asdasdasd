import { useState, useEffect } from 'react'
import {
  collection, query, where, orderBy, limit,
  getDocs, doc, getDoc, setDoc, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import { levelFromXP } from '../lib/xp'
import Card  from '../components/ui/Card'
import Badge from '../components/ui/Badge'

const PERIODS = ['weekly', 'monthly', 'alltime']

/**
 * Leaderboard is built client-side from the users collection.
 * On free Spark plan we read the top 50 users — 50 reads total.
 * We cache the result in a leaderboard doc to avoid re-reading every time.
 */
export default function Leaderboard() {
  const { user }  = useAuthStore()
  const [period,  setPeriod]  = useState('weekly')
  const [entries, setEntries] = useState([])
  const [myRank,  setMyRank]  = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadLeaderboard() }, [period])

  const loadLeaderboard = async () => {
    setLoading(true)
    try {
      // Try reading cached leaderboard doc first (1 read)
      const cacheRef  = doc(db, 'leaderboard', period)
      const cacheSnap = await getDoc(cacheRef)

      let list = []

      if (cacheSnap.exists()) {
        const cached = cacheSnap.data()
        // Use cache if it's less than 1 hour old
        const age = Date.now() - (cached.updatedAt?.toMillis?.() || 0)
        if (age < 3600000) {
          list = cached.entries || []
        }
      }

      // Cache miss or stale — rebuild from users (up to 50 reads)
      if (list.length === 0) {
        const usersSnap = await getDocs(
          query(collection(db,'users'), orderBy('xp','desc'), limit(50))
        )
        list = usersSnap.docs.map((d, i) => {
          const u = d.data()
          return {
            uid:         d.id,
            displayName: u.displayName || 'Anonymous',
            xp:          u.xp || 0,
            level:       levelFromXP(u.xp || 0),
            rank:        i + 1,
          }
        })
        // Save to cache (1 write — only if admin or creator)
        await setDoc(cacheRef, {
          entries:   list,
          updatedAt: serverTimestamp(),
          period,
        }).catch(() => {}) // ignore permission errors for non-admin users
      }

      setEntries(list)

      // Find current user rank
      const myIdx = list.findIndex(e => e.uid === user?.uid)
      setMyRank(myIdx >= 0 ? myIdx + 1 : null)
    } catch (err) {
      console.error('Leaderboard load error:', err)
    } finally {
      setLoading(false)
    }
  }

  const RANK_COLORS = { 1: 'text-amber2', 2: 'text-text2', 3: 'text-amber' }
  const RANK_ICONS  = { 1: '🥇', 2: '🥈', 3: '🥉' }
  const AVATARS     = ['from-blue-500 to-purple-600','from-green-400 to-cyan-500',
    'from-orange-400 to-red-500','from-pink-500 to-rose-500',
    'from-violet-500 to-purple-500','from-teal-400 to-emerald-500']

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">🥇 Leaderboard</h1>
          <p className="text-text3 text-sm mt-0.5">Top students by XP earned</p>
        </div>
        {myRank && (
          <div className="text-right">
            <p className="text-2xl font-bold font-mono gradient-text">#{myRank}</p>
            <p className="text-xs text-text3">Your rank</p>
          </div>
        )}
      </div>

      {/* Period selector */}
      <div className="flex gap-2 bg-surface rounded-xl p-1">
        {PERIODS.map(p => (
          <button key={p} onClick={() => setPeriod(p)}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold capitalize
              transition-all
              ${period === p ? 'gradient-bg text-white' : 'text-text3 hover:text-text'}`}>
            {p === 'alltime' ? 'All Time' : p.charAt(0).toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>

      <Card>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-text3 text-sm">Loading leaderboard…</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-2">🏆</p>
            <p className="text-text3 text-sm">No data yet — be the first!</p>
          </div>
        ) : (
          <div className="space-y-1">
            {entries.map((e, i) => {
              const isMe = e.uid === user?.uid
              return (
                <div key={e.uid}
                  className={`flex items-center gap-3 p-3 rounded-xl transition-all
                    ${isMe ? 'bg-primary/10 border border-primary/30' : 'hover:bg-surface'}`}>
                  {/* Rank */}
                  <div className={`w-8 text-center font-bold font-mono text-sm flex-shrink-0
                    ${RANK_COLORS[e.rank] || 'text-text3'}`}>
                    {RANK_ICONS[e.rank] || e.rank}
                  </div>
                  {/* Avatar */}
                  <div className={`w-9 h-9 rounded-full bg-gradient-to-br
                    ${AVATARS[i % AVATARS.length]}
                    flex items-center justify-center text-white text-sm font-bold flex-shrink-0`}>
                    {(e.displayName || '?')[0].toUpperCase()}
                  </div>
                  {/* Name + level */}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-semibold truncate
                      ${isMe ? 'text-primary2' : 'text-text'}`}>
                      {e.displayName}
                      {isMe && <span className="text-xs text-text3 ml-1">(You)</span>}
                    </p>
                    <p className="text-xs text-text3">Level {e.level}</p>
                  </div>
                  {/* XP */}
                  <p className="font-mono font-bold text-sm text-primary2 flex-shrink-0">
                    {e.xp.toLocaleString()} XP
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {myRank && myRank > 10 && (
        <div className="p-3 bg-primary/8 border border-primary/20 rounded-xl text-center">
          <p className="text-xs text-text2">
            You're ranked <span className="font-bold text-primary2">#{myRank}</span>.
            Keep studying to climb the board! 🚀
          </p>
        </div>
      )}
    </div>
  )
}
