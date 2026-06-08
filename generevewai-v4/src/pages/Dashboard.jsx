import { useEffect, useState } from 'react'
import {
  collection, query, where, orderBy, limit,
  getDocs, doc, getDoc,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore }       from '../store/authStore'
import { useStreak }          from '../hooks/useStreak'
import { useStudySession }    from '../hooks/useStudySession'
import { levelFromXP, levelProgress, xpToNextLevel } from '../lib/xp'
import { checkStreakWarning } from '../lib/notifications'
import Card     from '../components/ui/Card'
import Button   from '../components/ui/Button'
import Badge    from '../components/ui/Badge'
import Progress from '../components/ui/Progress'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts'

const TOOLTIP_STYLE = {
  contentStyle: { background:'#1f2340', border:'1px solid #2e3460', borderRadius:8, fontSize:12 },
  labelStyle: { color:'#e8eaf6' },
  cursor: { fill:'rgba(79,110,247,0.08)' },
}

export default function Dashboard() {
  const { user }           = useAuthStore()
  const { checkAndUpdate } = useStreak()
  const { active, elapsedSec, start } = useStudySession()
  const navigate           = useNavigate()

  const [recentFiles, setRecentFiles] = useState([])
  const [analytics,   setAnalytics]   = useState({})
  const [loading,     setLoading]     = useState(true)

  const xp       = user?.xp    || 0
  const level    = levelFromXP(xp)
  const progress = levelProgress(xp) * 100
  const toNext   = xpToNextLevel(xp)
  const streak   = user?.currentStreak || 0

  useEffect(() => {
    checkAndUpdate()
    loadData()
    if (user) checkStreakWarning(user.uid).catch(() => {})
  }, [])

  const loadData = async () => {
    if (!user) return
    try {
      const [filesSnap, anaSnap] = await Promise.all([
        getDocs(query(
          collection(db,'files'), where('userId','==',user.uid),
          orderBy('uploadedAt','desc'), limit(3)
        )),
        getDoc(doc(db,'analytics', user.uid)),
      ])
      setRecentFiles(filesSnap.docs.map(d => ({ id:d.id, ...d.data() })))
      if (anaSnap.exists()) setAnalytics(anaSnap.data())
    } catch(e) { console.error(e) }
    finally { setLoading(false) }
  }

  // Mock weekly data
  const weekData = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day, i) => ({
    day, xp: [80,150,60,220,100,180,120][i] || 0,
  }))

  const QUICK = [
    { icon:'📤', label:'Upload',    path:'/upload'    },
    { icon:'✨', label:'Reviewer',  path:'/reviewer'  },
    { icon:'🃏', label:'Flashcards',path:'/flashcards'},
    { icon:'📝', label:'Mock Exam', path:'/mock-exam' },
  ]

  const STATS = [
    { icon:'⚡', label:'XP',       value: xp.toLocaleString(),                        color:'text-primary2' },
    { icon:'🏅', label:'Level',    value: level,                                       color:'text-purple2'  },
    { icon:'📖', label:'Reviewers',value: analytics.reviewersCreated   || 0,           color:'text-green2'   },
    { icon:'🔥', label:'Streak',   value: `${streak}d`,                               color:'text-amber2'   },
    { icon:'❓', label:'Quizzes',  value: analytics.quizzesCompleted   || 0,           color:'text-cyan'     },
    { icon:'⏱️', label:'Hours',   value: `${Math.round((analytics.totalStudyMinutes||0)/60)}h`, color:'text-text' },
  ]

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Welcome banner */}
      <motion.div
        initial={{ opacity:0, y:-8 }}
        animate={{ opacity:1, y:0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-xl font-bold text-text">
            Hey {user?.displayName?.split(' ')[0] || 'Student'} 👋
          </h1>
          <p className="text-text3 text-sm mt-0.5">
            {streak > 0
              ? `🔥 ${streak}-day streak — keep it up!`
              : 'Start studying to build your streak!'}
          </p>
        </div>
        <div className="flex gap-2">
          {!active && (
            <Button size="sm" variant="ghost" onClick={start}>
              ⏱️ Start Session
            </Button>
          )}
          {active && (
            <Badge variant="green" className="animate-pulse">
              ⏱️ Session active — {Math.floor(elapsedSec/60)}:{String(elapsedSec%60).padStart(2,'0')}
            </Badge>
          )}
          <Button size="sm" onClick={() => navigate('/upload')}>+ New Study</Button>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {STATS.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity:0, y:10 }}
            animate={{ opacity:1, y:0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className="text-center p-3">
              <div className="text-2xl mb-1">{s.icon}</div>
              <div className={`text-xl font-bold font-mono ${s.color}`}>{s.value}</div>
              <div className="text-[10px] text-text3 uppercase tracking-wide mt-0.5">{s.label}</div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Level + Quick actions */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs text-text3 uppercase tracking-wide">Level Progress</p>
              <p className="text-3xl font-bold font-mono gradient-text">{level}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-text3">Next</p>
              <p className="text-2xl font-bold font-mono text-text3">{level+1}</p>
            </div>
          </div>
          <Progress value={progress} color="blue" height="h-2" />
          <div className="flex justify-between text-xs text-text3 mt-1.5">
            <span>{xp.toLocaleString()} XP</span>
            <span>{toNext.toLocaleString()} to next level</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-3 text-center">
            <div className="p-2 bg-surface rounded-lg">
              <p className="text-sm font-bold font-mono">{analytics.quizzesCompleted||0}</p>
              <p className="text-[10px] text-text3">Quizzes</p>
            </div>
            <div className="p-2 bg-surface rounded-lg">
              <p className="text-sm font-bold font-mono">
                {Math.round((analytics.totalStudyMinutes||0)/60)}h
              </p>
              <p className="text-[10px] text-text3">Studied</p>
            </div>
            <div className="p-2 bg-surface rounded-lg">
              <p className="text-sm font-bold font-mono">{analytics.filesUploaded||0}</p>
              <p className="text-[10px] text-text3">Files</p>
            </div>
          </div>
        </Card>

        <Card>
          <p className="text-sm font-bold text-text mb-3">⚡ Quick Actions</p>
          <div className="grid grid-cols-2 gap-2">
            {QUICK.map(a => (
              <button
                key={a.path}
                onClick={() => navigate(a.path)}
                className="flex flex-col items-center gap-1.5 p-3 bg-bg3
                  border border-border rounded-xl cursor-pointer
                  hover:border-primary hover:bg-surface transition-all duration-150"
              >
                <span className="text-2xl">{a.icon}</span>
                <span className="text-xs font-medium text-text2">{a.label}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Weekly chart + recent files */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <p className="text-sm font-bold text-text mb-4">📈 Weekly XP</p>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={weekData} margin={{ top:0, right:0, left:-25, bottom:0 }}>
              <XAxis dataKey="day" tick={{ fill:'#5c6488', fontSize:10 }}
                axisLine={false} tickLine={false}/>
              <YAxis tick={{ fill:'#5c6488', fontSize:9 }} axisLine={false} tickLine={false}/>
              <Tooltip {...TOOLTIP_STYLE}/>
              <Bar dataKey="xp" fill="url(#g)" radius={[3,3,0,0]} name="XP"/>
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6b86ff"/>
                  <stop offset="100%" stopColor="#8b5cf6"/>
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-text">📂 Recent Files</p>
            <Button variant="ghost" size="sm" onClick={() => navigate('/upload')}>
              View All
            </Button>
          </div>
          {loading ? (
            <p className="text-text3 text-sm text-center py-4">Loading…</p>
          ) : recentFiles.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-3xl mb-2">📁</p>
              <p className="text-text3 text-xs mb-2">No files yet</p>
              <Button size="sm" onClick={() => navigate('/upload')}>Upload First</Button>
            </div>
          ) : (
            <div className="space-y-2">
              {recentFiles.map(f => (
                <div key={f.id}
                  className="flex items-center gap-3 p-2.5 bg-surface rounded-lg">
                  <span className="text-xl">
                    {f.fileType==='pdf'?'📄':f.fileType==='pptx'?'📊':'📝'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-text truncate">{f.fileName}</p>
                    <p className="text-[10px] text-text3">
                      {f.wordCount?.toLocaleString() || '?'} words
                    </p>
                  </div>
                  <Badge variant="green">✓</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
