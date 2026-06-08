import { useState, useEffect } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import { ACHIEVEMENTS } from '../lib/achievements'
import Card     from '../components/ui/Card'
import Badge    from '../components/ui/Badge'
import Progress from '../components/ui/Progress'
import { motion } from 'framer-motion'

export default function Achievements() {
  const { user }  = useAuthStore()
  const [earned,  setEarned]  = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    if (!user) return
    const snap = await getDoc(doc(db, 'achievements', user.uid))
    if (snap.exists()) setEarned(snap.data().earned || [])
    setLoading(false)
  }

  const unlockedCount = earned.length
  const totalCount    = ACHIEVEMENTS.length
  const pct           = Math.round((unlockedCount / totalCount) * 100)

  // Group by category
  const categories = {
    '📤 Uploads':     ACHIEVEMENTS.filter(a => ['first_upload','bookworm'].includes(a.id)),
    '🧠 Quizzes':     ACHIEVEMENTS.filter(a => ['first_reviewer','quiz_master','perfect_score','exam_warrior'].includes(a.id)),
    '🔥 Streaks':     ACHIEVEMENTS.filter(a => a.id.startsWith('streak')),
    '🃏 Study':       ACHIEVEMENTS.filter(a => ['flashcard_expert'].includes(a.id)),
    '🏅 Levels':      ACHIEVEMENTS.filter(a => a.id.startsWith('level')),
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <p className="text-text3">Loading…</p>
    </div>
  )

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">🏆 Achievements</h1>
          <p className="text-text3 text-sm mt-0.5">
            {unlockedCount} of {totalCount} unlocked
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold font-mono gradient-text">{pct}%</p>
          <p className="text-xs text-text3">Complete</p>
        </div>
      </div>

      {/* Progress */}
      <Card>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-bold text-text">Overall Progress</p>
          <Badge variant="amber">{unlockedCount} / {totalCount}</Badge>
        </div>
        <Progress value={pct} color="amber" height="h-2.5" />
      </Card>

      {/* Achievement groups */}
      {Object.entries(categories).map(([cat, achs]) => (
        <div key={cat}>
          <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-2">
            {cat}
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            {achs.map((a, i) => {
              const unlocked = earned.includes(a.id)
              return (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={`flex items-center gap-3 p-3 rounded-xl border
                    transition-all
                    ${unlocked
                      ? 'bg-amber/5 border-amber/30'
                      : 'bg-bg2 border-border opacity-50'}`}
                >
                  <span
                    className="text-3xl flex-shrink-0"
                    style={{
                      filter: unlocked
                        ? 'drop-shadow(0 0 8px rgba(245,158,11,0.5))'
                        : 'grayscale(1)',
                    }}
                  >
                    {a.icon}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-semibold
                      ${unlocked ? 'text-text' : 'text-text3'}`}>
                      {a.name}
                    </p>
                    <p className="text-xs text-text3">{a.desc}</p>
                  </div>
                  {unlocked
                    ? <Badge variant="amber">+{a.xp} XP</Badge>
                    : <span className="text-text3 text-xl">🔒</span>
                  }
                </motion.div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
