import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  collection, query, where, orderBy, limit,
  getDocs, addDoc, doc, getDoc, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore }     from '../store/authStore'
import { useRateLimit }     from '../hooks/useRateLimit'
import { getFileText }      from '../hooks/useFileText'
import { generateStudyPlan } from '../lib/ai'
import { motion, AnimatePresence } from 'framer-motion'
import Card   from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge  from '../components/ui/Badge'

const TYPE_ICON  = { review:'📖', flashcards:'🃏', quiz:'❓', practice:'✏️', exam:'📝' }
const PRIO_COLOR = { high:'red', medium:'amber', low:'green' }
const DAY_COLOR  = ['border-primary','border-purple','border-cyan','border-green',
                    'border-amber','border-pink','border-text3']

export default function StudyPlan() {
  const { user }                   = useAuthStore()
  const { checkLimit, consumeOne } = useRateLimit()
  const navigate                   = useNavigate()

  const [files,       setFiles]       = useState([])
  const [plans,       setPlans]       = useState([])
  const [activePlan,  setActivePlan]  = useState(null)
  const [activeFile,  setActiveFile]  = useState(null)
  const [dailyMins,   setDailyMins]   = useState(60)
  const [weakTopics,  setWeakTopics]  = useState('')
  const [difficulty,  setDifficulty]  = useState('medium')
  const [generating,  setGenerating]  = useState(false)
  const [error,       setError]       = useState('')
  const [expandedDay, setExpandedDay] = useState(0)

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    if (!user) return
    const [fSnap, pSnap] = await Promise.all([
      getDocs(query(collection(db,'files'),      where('userId','==',user.uid), orderBy('uploadedAt','desc'), limit(20))),
      getDocs(query(collection(db,'studyPlans'), where('userId','==',user.uid), orderBy('createdAt','desc'),  limit(5))),
    ])
    setFiles(fSnap.docs.map(d  => ({ id: d.id, ...d.data() })))
    const planList = pSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    setPlans(planList)
    if (planList.length > 0) setActivePlan(planList[0])
  }

  const handleGenerate = async () => {
    if (!activeFile) { setError('Select a file first'); return }
    const lim = await checkLimit()
    if (!lim.allowed) { setError('Daily limit reached. Resets tomorrow.'); return }
    setGenerating(true); setError('')
    try {
      const fileDoc = files.find(f => f.id === activeFile)
      if (!fileDoc) throw new Error('File not found')
      const text   = getFileText(fileDoc)
      const result = await generateStudyPlan(text, {
        difficulty,
        dailyMinutes: dailyMins,
        weakTopics:   weakTopics || 'not specified',
      })

      const docRef = await addDoc(collection(db,'studyPlans'), {
        userId:    user.uid,
        fileId:    activeFile,
        title:     fileDoc.fileName.replace(/\.[^.]+$/,'') + ' — 7-Day Plan',
        plan:      result.plan || [],
        weekGoal:  result.weekGoal || '',
        estimatedTotalHours: result.estimatedTotalHours || 0,
        createdAt: serverTimestamp(),
      })
      await consumeOne()

      const newPlan = {
        id: docRef.id,
        title:     fileDoc.fileName.replace(/\.[^.]+$/,'') + ' — 7-Day Plan',
        plan:      result.plan || [],
        weekGoal:  result.weekGoal || '',
        estimatedTotalHours: result.estimatedTotalHours || 0,
        createdAt: new Date(),
      }
      setPlans(p => [newPlan, ...p])
      setActivePlan(newPlan)
      setExpandedDay(0)
    } catch (err) {
      setError(err.message)
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-bold text-text">🧠 Study Plan</h1>
        <p className="text-text3 text-sm mt-0.5">
          AI-generated 7-day personalized study plan
        </p>
      </div>

      <div className="grid md:grid-cols-5 gap-4">
        {/* ── Left: generate + past plans ── */}
        <div className="md:col-span-2 space-y-3">
          <Card>
            <p className="text-sm font-bold text-text mb-3">⚙️ Generate Plan</p>
            <div className="space-y-3">
              {/* File picker */}
              <div>
                <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-1.5">
                  Source Material
                </p>
                {files.length === 0 ? (
                  <Button size="sm" className="w-full" onClick={() => navigate('/upload')}>
                    Upload File First
                  </Button>
                ) : (
                  <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                    {files.map(f => (
                      <button key={f.id} onClick={() => setActiveFile(f.id)}
                        className={`w-full flex items-center gap-2 p-2 rounded-lg text-xs
                          text-left transition-all
                          ${activeFile === f.id
                            ? 'bg-primary/15 border border-primary/40 text-primary2'
                            : 'bg-surface hover:bg-surface2 text-text2'}`}>
                        <span>{f.fileType==='pdf'?'📄':'📊'}</span>
                        <span className="truncate font-medium">{f.fileName}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Daily goal */}
              <div>
                <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-1.5">
                  Daily Study Time
                </p>
                <div className="flex gap-1.5">
                  {[30, 60, 90, 120].map(m => (
                    <button key={m} onClick={() => setDailyMins(m)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold
                        transition-all border
                        ${dailyMins === m
                          ? 'gradient-bg text-white border-transparent'
                          : 'bg-surface text-text3 border-border hover:text-text'}`}>
                      {m < 60 ? `${m}m` : `${m/60}h`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty */}
              <div>
                <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-1.5">
                  Difficulty
                </p>
                <div className="flex gap-1.5">
                  {['easy','medium','hard'].map(d => (
                    <button key={d} onClick={() => setDifficulty(d)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold capitalize
                        transition-all border
                        ${difficulty === d
                          ? 'gradient-bg text-white border-transparent'
                          : 'bg-surface text-text3 border-border hover:text-text'}`}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weak topics */}
              <div>
                <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-1.5">
                  Weak Topics (optional)
                </p>
                <input
                  value={weakTopics}
                  onChange={e => setWeakTopics(e.target.value)}
                  placeholder="e.g. meiosis, cell checkpoints"
                  className="w-full bg-surface border border-border rounded-lg
                    px-3 py-2 text-xs text-text outline-none focus:border-primary"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-red bg-red/10 border border-red/30
                rounded-lg p-2 mt-2">{error}</p>
            )}
            <Button className="w-full mt-3" loading={generating}
              disabled={!activeFile} onClick={handleGenerate}>
              {generating ? 'Generating Plan…' : '✨ Generate 7-Day Plan'}
            </Button>
          </Card>

          {/* Past plans */}
          {plans.length > 0 && (
            <Card>
              <p className="text-sm font-bold text-text mb-2">📋 My Plans</p>
              <div className="space-y-1.5">
                {plans.map(p => (
                  <button key={p.id} onClick={() => { setActivePlan(p); setExpandedDay(0) }}
                    className={`w-full text-left p-2.5 rounded-lg transition-all
                      ${activePlan?.id === p.id
                        ? 'bg-primary/15 border border-primary/40'
                        : 'bg-surface hover:bg-surface2'}`}>
                    <p className="text-xs font-semibold text-text truncate">{p.title}</p>
                    <p className="text-[10px] text-text3">
                      {p.plan?.length || 0} days · ~{p.estimatedTotalHours}h total
                    </p>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* ── Right: plan viewer ── */}
        <div className="md:col-span-3">
          {!activePlan ? (
            <Card className="flex flex-col items-center justify-center min-h-[300px]">
              <p className="text-5xl mb-3">🧠</p>
              <p className="text-text3 text-sm text-center">
                Select a file and generate your personalized study plan
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {/* Plan header */}
              <Card>
                <h2 className="text-sm font-bold text-text mb-1">{activePlan.title}</h2>
                {activePlan.weekGoal && (
                  <p className="text-xs text-text2 leading-relaxed">{activePlan.weekGoal}</p>
                )}
                <div className="flex gap-3 mt-2">
                  <div className="flex items-center gap-1.5 text-xs text-text3">
                    <span>📅</span>
                    <span>{activePlan.plan?.length || 0} days</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-text3">
                    <span>⏱️</span>
                    <span>~{activePlan.estimatedTotalHours}h total</span>
                  </div>
                </div>
              </Card>

              {/* Day cards */}
              <div className="space-y-2">
                {(activePlan.plan || []).map((day, i) => (
                  <div
                    key={i}
                    className={`border-l-4 ${DAY_COLOR[i % DAY_COLOR.length]}
                      bg-bg2 border border-border rounded-xl overflow-hidden`}
                  >
                    {/* Day header */}
                    <button
                      className="w-full flex items-center justify-between p-3
                        hover:bg-surface transition-colors"
                      onClick={() => setExpandedDay(expandedDay === i ? -1 : i)}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold font-mono text-text3 w-6">
                          D{day.day}
                        </span>
                        <div className="text-left">
                          <p className="text-sm font-semibold text-text">{day.label}</p>
                          {day.focus && (
                            <p className="text-xs text-text3">{day.focus}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="blue">
                          {(day.tasks || []).reduce((s, t) => s + (t.durationMin || 0), 0)} min
                        </Badge>
                        <span className="text-text3 text-xs">
                          {expandedDay === i ? '▲' : '▼'}
                        </span>
                      </div>
                    </button>

                    {/* Tasks */}
                    <AnimatePresence>
                      {expandedDay === i && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <div className="px-3 pb-3 space-y-2">
                            {(day.tasks || []).map((task, j) => (
                              <div key={j}
                                className="flex items-start gap-3 p-2.5 bg-surface rounded-lg">
                                <span className="text-base flex-shrink-0">
                                  {TYPE_ICON[task.type] || '📌'}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <p className="text-xs font-medium text-text">{task.label}</p>
                                    <Badge variant={PRIO_COLOR[task.priority] || 'gray'}>
                                      {task.priority}
                                    </Badge>
                                  </div>
                                  {task.topic && (
                                    <p className="text-[10px] text-text3 mt-0.5">{task.topic}</p>
                                  )}
                                </div>
                                <span className="text-xs text-text3 flex-shrink-0 font-mono">
                                  {task.durationMin}m
                                </span>
                              </div>
                            ))}
                            {day.tip && (
                              <div className="flex gap-2 p-2.5 bg-amber/5
                                border border-amber/20 rounded-lg">
                                <span className="text-sm">💡</span>
                                <p className="text-xs text-text2 italic">{day.tip}</p>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
