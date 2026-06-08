import { useState, useEffect } from 'react'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import { levelFromXP, levelProgress, xpToNextLevel } from '../lib/xp'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, RadarChart, PolarGrid,
  PolarAngleAxis, Radar,
} from 'recharts'
import Card     from '../components/ui/Card'
import Badge    from '../components/ui/Badge'
import Progress from '../components/ui/Progress'

const TOOLTIP_STYLE = {
  contentStyle: {
    background: '#1f2340', border: '1px solid #2e3460',
    borderRadius: 8, fontSize: 12,
  },
  labelStyle: { color: '#e8eaf6' },
  cursor: { fill: 'rgba(79,110,247,0.08)' },
}

export default function Analytics() {
  const { user }    = useAuthStore()
  const [analytics, setAnalytics] = useState({})
  const [loading,   setLoading]   = useState(true)

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    if (!user) return
    const snap = await getDoc(doc(db, 'analytics', user.uid))
    if (snap.exists()) setAnalytics(snap.data())
    setLoading(false)
  }

  const xp       = user?.xp || 0
  const level    = levelFromXP(xp)
  const progress = levelProgress(xp) * 100
  const toNext   = xpToNextLevel(xp)

  // Weekly chart data (mock — real data in future version)
  const weekData = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day, i) => ({
    day,
    xp:      [80, 150, 60, 220, 100, 180, 120][i],
    quizzes: [1, 2, 0, 3, 1, 2, 1][i],
  }))

  const subjects = [
    { subject: 'Biology',   score: 88 },
    { subject: 'Chemistry', score: 75 },
    { subject: 'Physics',   score: 71 },
    { subject: 'History',   score: 62 },
    { subject: 'Math',      score: 80 },
  ]

  const radarData = subjects.map(s => ({ subject: s.subject, score: s.score, fullMark: 100 }))

  const STATS = [
    { icon:'⚡', label:'Total XP',         value: xp.toLocaleString(),                         color:'text-primary2' },
    { icon:'🏅', label:'Level',            value: level,                                        color:'text-purple2'  },
    { icon:'📖', label:'Reviewers',        value: analytics.reviewersCreated   || 0,            color:'text-green2'   },
    { icon:'❓', label:'Quizzes',          value: analytics.quizzesCompleted   || 0,            color:'text-cyan'     },
    { icon:'📝', label:'Mock Exams',       value: analytics.mockExamsCompleted || 0,            color:'text-amber2'   },
    { icon:'⏱️', label:'Study Hours',     value: `${Math.round((analytics.totalStudyMinutes||0)/60)}h`, color:'text-text' },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-text3">Loading analytics…</p>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <h1 className="text-xl font-bold text-text">📊 Analytics</h1>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {STATS.map(s => (
          <Card key={s.label} className="text-center p-3">
            <div className="text-2xl mb-1">{s.icon}</div>
            <div className={`text-xl font-bold font-mono ${s.color}`}>{s.value}</div>
            <div className="text-[10px] text-text3 uppercase tracking-wide mt-0.5">{s.label}</div>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Level progress */}
        <Card>
          <p className="text-sm font-bold text-text mb-3">⚡ Level Progress</p>
          <div className="flex items-end justify-between mb-2">
            <div>
              <p className="text-4xl font-bold font-mono gradient-text">Lv.{level}</p>
              <p className="text-xs text-text3">{xp.toLocaleString()} XP total</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-text3">{toNext.toLocaleString()} XP to</p>
              <p className="text-lg font-bold text-text3">Lv.{level + 1}</p>
            </div>
          </div>
          <Progress value={progress} color="blue" height="h-2.5" />
          <div className="grid grid-cols-3 gap-2 mt-3 text-center">
            <div className="p-2 bg-surface rounded-lg">
              <p className="text-sm font-bold font-mono text-green2">
                {analytics.quizzesCompleted || 0}
              </p>
              <p className="text-[10px] text-text3">Quizzes</p>
            </div>
            <div className="p-2 bg-surface rounded-lg">
              <p className="text-sm font-bold font-mono text-purple2">
                {analytics.filesUploaded || 0}
              </p>
              <p className="text-[10px] text-text3">Files</p>
            </div>
            <div className="p-2 bg-surface rounded-lg">
              <p className="text-sm font-bold font-mono text-amber2">
                {user?.currentStreak || 0}
              </p>
              <p className="text-[10px] text-text3">Streak</p>
            </div>
          </div>
        </Card>

        {/* Subject performance */}
        <Card>
          <p className="text-sm font-bold text-text mb-3">📚 Subject Performance</p>
          <div className="space-y-3">
            {subjects.map(s => (
              <div key={s.subject}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-text2">{s.subject}</span>
                  <span className={`font-semibold ${
                    s.score >= 80 ? 'text-green2' : s.score >= 65 ? 'text-amber2' : 'text-red'
                  }`}>{s.score}%</span>
                </div>
                <Progress
                  value={s.score}
                  color={s.score >= 80 ? 'green' : s.score >= 65 ? 'amber' : 'red'}
                  height="h-1.5"
                />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Weekly XP bar chart */}
      <Card>
        <p className="text-sm font-bold text-text mb-4">📈 Weekly Activity</p>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={weekData} margin={{ top:0, right:0, left:-20, bottom:0 }}>
            <XAxis dataKey="day"
              tick={{ fill:'#5c6488', fontSize:11 }} axisLine={false} tickLine={false}/>
            <YAxis tick={{ fill:'#5c6488', fontSize:10 }} axisLine={false} tickLine={false}/>
            <Tooltip {...TOOLTIP_STYLE} />
            <Bar dataKey="xp" name="XP" fill="url(#barGrad)" radius={[4,4,0,0]}/>
            <defs>
              <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6b86ff"/>
                <stop offset="100%" stopColor="#8b5cf6"/>
              </linearGradient>
            </defs>
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Radar chart */}
      <Card>
        <p className="text-sm font-bold text-text mb-4">🎯 Subject Radar</p>
        <ResponsiveContainer width="100%" height={220}>
          <RadarChart data={radarData} margin={{ top:10, right:30, bottom:10, left:30 }}>
            <PolarGrid stroke="#2e3460"/>
            <PolarAngleAxis dataKey="subject" tick={{ fill:'#9ca3c8', fontSize:11 }}/>
            <Radar name="Score" dataKey="score" stroke="#6b86ff"
              fill="#4f6ef7" fillOpacity={0.2}/>
            <Tooltip {...TOOLTIP_STYLE} />
          </RadarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  )
}
