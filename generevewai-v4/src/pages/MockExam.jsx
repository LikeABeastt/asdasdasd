import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  collection, query, where, orderBy, limit,
  getDocs, addDoc, doc, updateDoc, increment, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore }   from '../store/authStore'
import { useXP }          from '../hooks/useXP'
import { useRateLimit }   from '../hooks/useRateLimit'
import { getFileText }    from '../hooks/useFileText'
import { generateMockExam } from '../lib/ai'
import { motion, AnimatePresence } from 'framer-motion'
import Card     from '../components/ui/Card'
import Button   from '../components/ui/Button'
import Badge    from '../components/ui/Badge'
import Progress from '../components/ui/Progress'

const Q_COUNTS  = [10, 25, 50]
const DIFFS     = ['easy', 'medium', 'hard', 'mixed']

function fmtTime(s) {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
  return `${m}:${String(sec).padStart(2,'0')}`
}

export default function MockExam() {
  const { user }                    = useAuthStore()
  const { awardXP }                 = useXP()
  const { checkLimit, consumeOne }  = useRateLimit()
  const navigate                    = useNavigate()

  const [files,      setFiles]      = useState([])
  const [pastExams,  setPastExams]  = useState([])
  const [phase,      setPhase]      = useState('setup') // setup | exam | result
  const [activeFile, setActiveFile] = useState(null)
  const [qCount,     setQCount]     = useState(25)
  const [difficulty, setDifficulty] = useState('mixed')
  const [questions,  setQuestions]  = useState([])
  const [answers,    setAnswers]    = useState({})   // { index: selectedVal }
  const [qIndex,     setQIndex]     = useState(0)
  const [flagged,    setFlagged]    = useState(new Set())
  const [generating, setGenerating] = useState(false)
  const [submitted,  setSubmitted]  = useState(false)
  const [error,      setError]      = useState('')
  const [timer,      setTimer]      = useState(0)
  const [timeLimit,  setTimeLimit]  = useState(0)  // 0 = no limit
  const timerRef                    = useRef(null)
  const [examTitle,  setExamTitle]  = useState('')

  useEffect(() => { loadData() }, [])

  useEffect(() => {
    if (phase === 'exam') {
      timerRef.current = setInterval(() => {
        setTimer(t => {
          const next = t + 1
          if (timeLimit > 0 && next >= timeLimit) {
            clearInterval(timerRef.current)
            handleSubmit()
          }
          return next
        })
      }, 1000)
    } else {
      clearInterval(timerRef.current)
    }
    return () => clearInterval(timerRef.current)
  }, [phase, timeLimit])

  const loadData = async () => {
    if (!user) return
    const [fSnap, eSnap] = await Promise.all([
      getDocs(query(collection(db,'files'),     where('userId','==',user.uid), orderBy('uploadedAt','desc'), limit(20))),
      getDocs(query(collection(db,'mockExams'), where('userId','==',user.uid), orderBy('createdAt','desc'),  limit(5))),
    ])
    setFiles(fSnap.docs.map(d   => ({ id: d.id, ...d.data() })))
    setPastExams(eSnap.docs.map(d => ({ id: d.id, ...d.data() })))
  }

  const handleGenerate = async () => {
    if (!activeFile) { setError('Select a file first'); return }
    const lim = await checkLimit()
    if (!lim.allowed) { setError('Daily limit reached. Resets tomorrow.'); return }
    setGenerating(true); setError('')
    try {
      const fileDoc = files.find(f => f.id === activeFile)
      if (!fileDoc) throw new Error('File not found')
      const text    = getFileText(fileDoc)
      const result  = await generateMockExam(text, { count: qCount, difficulty })
      const qs      = result.questions || []
      if (qs.length === 0) throw new Error('AI returned no questions')

      await addDoc(collection(db,'mockExams'), {
        userId: user.uid, fileId: activeFile,
        title: result.examTitle || fileDoc.fileName.replace(/\.[^.]+$/,''),
        questions: qs, difficulty, qCount, createdAt: serverTimestamp(),
      })
      await consumeOne()

      setExamTitle(result.examTitle || fileDoc.fileName.replace(/\.[^.]+$/,''))
      setQuestions(qs)
      setAnswers({})
      setQIndex(0)
      setFlagged(new Set())
      setSubmitted(false)
      setTimer(0)
      setTimeLimit(qCount * 60) // 1 min per question
      setPhase('exam')
    } catch (err) {
      setError(err.message)
    } finally {
      setGenerating(false)
    }
  }

  const selectAnswer = (val) => {
    if (submitted) return
    setAnswers(a => ({ ...a, [qIndex]: val }))
  }

  const toggleFlag = () => {
    setFlagged(f => {
      const next = new Set(f)
      next.has(qIndex) ? next.delete(qIndex) : next.add(qIndex)
      return next
    })
  }

  const handleSubmit = async () => {
    clearInterval(timerRef.current)
    setSubmitted(true)
    setPhase('result')
    const correct = questions.filter((q, i) => answers[i] === q.correctIndex).length
    const xp      = Math.round(150 + (correct / questions.length) * 100)
    await updateDoc(doc(db,'analytics', user.uid), { mockExamsCompleted: increment(1) })
    await awardXP(xp, `Mock exam: ${correct}/${questions.length} 📝`)
  }

  // ── Result ────────────────────────────────────────────────────────────────
  if (phase === 'result') {
    const answered = Object.keys(answers).length
    const correct  = questions.filter((q, i) => answers[i] === q.correctIndex).length
    const pct      = Math.round((correct / questions.length) * 100)

    // Topic breakdown
    const topicMap = {}
    questions.forEach((q, i) => {
      const t = q.topic || 'General'
      if (!topicMap[t]) topicMap[t] = { total: 0, correct: 0 }
      topicMap[t].total++
      if (answers[i] === q.correctIndex) topicMap[t].correct++
    })
    const topics = Object.entries(topicMap).map(([name, d]) => ({
      name,
      pct: Math.round((d.correct / d.total) * 100),
      total: d.total,
      correct: d.correct,
    })).sort((a, b) => a.pct - b.pct)

    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <Card className="text-center py-8">
          <motion.p className="text-6xl mb-3"
            animate={{ scale: [0.5, 1.2, 1] }} transition={{ duration: 0.5 }}>
            {pct >= 90 ? '🏆' : pct >= 75 ? '🎉' : pct >= 60 ? '👍' : '💪'}
          </motion.p>
          <h2 className="text-2xl font-bold text-text mb-1">{examTitle}</h2>
          <p className="text-text3 text-sm mb-6">
            {questions.length} questions · {fmtTime(timer)} · {difficulty}
          </p>
          <div className="grid grid-cols-4 gap-3 mb-5">
            {[
              { label: 'Score',    value: `${pct}%`,      color: 'text-primary2' },
              { label: 'Correct',  value: correct,         color: 'text-green2'  },
              { label: 'Wrong',    value: questions.length - correct, color: 'text-red' },
              { label: 'Skipped',  value: questions.length - answered, color: 'text-amber2' },
            ].map(s => (
              <div key={s.label} className="p-3 bg-surface rounded-xl">
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[10px] text-text3 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
          <Progress value={pct}
            color={pct >= 75 ? 'green' : pct >= 50 ? 'amber' : 'red'}
            height="h-3" className="mb-6"/>
        </Card>

        {/* Topic breakdown */}
        <Card>
          <p className="text-sm font-bold text-text mb-3">📊 Topic Breakdown</p>
          <div className="space-y-3">
            {topics.map(t => (
              <div key={t.name}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-text2">{t.name}</span>
                  <span className={`font-semibold ${t.pct < 60 ? 'text-red' : t.pct < 80 ? 'text-amber2' : 'text-green2'}`}>
                    {t.correct}/{t.total} ({t.pct}%)
                  </span>
                </div>
                <Progress value={t.pct}
                  color={t.pct < 60 ? 'red' : t.pct < 80 ? 'amber' : 'green'} />
              </div>
            ))}
          </div>
          {topics.filter(t => t.pct < 60).length > 0 && (
            <div className="mt-4 p-3 bg-amber/8 border border-amber/30 rounded-lg">
              <p className="text-xs font-bold text-amber2 mb-1">⚠️ Weak topics to review:</p>
              <p className="text-xs text-text2">
                {topics.filter(t => t.pct < 60).map(t => t.name).join(', ')}
              </p>
            </div>
          )}
        </Card>

        {/* Mistake review */}
        {questions.some((q, i) => answers[i] !== q.correctIndex) && (
          <Card>
            <p className="text-sm font-bold text-text mb-3">🔍 Review Mistakes</p>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {questions.map((q, i) => answers[i] !== q.correctIndex && (
                <div key={i} className="p-3 bg-red/5 border border-red/20 rounded-lg">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Badge variant="gray">Q{i + 1}</Badge>
                    <Badge variant="purple">{q.topic}</Badge>
                  </div>
                  <p className="text-xs font-medium text-text mb-1.5">{q.text}</p>
                  <p className="text-xs text-red mb-0.5">
                    ✗ Your answer: {q.type === 'id' ? (answers[i] || 'Skipped') : (q.options?.[answers[i]] || 'Skipped')}
                  </p>
                  <p className="text-xs text-green2 mb-1">
                    ✓ Correct: {q.type === 'id' ? q.answer : q.options?.[q.correctIndex]}
                  </p>
                  {q.explanation && <p className="text-xs text-text3 italic">{q.explanation}</p>}
                </div>
              ))}
            </div>
          </Card>
        )}

        <div className="flex gap-2">
          <Button onClick={() => { setPhase('setup'); setSubmitted(false) }} className="flex-1">
            New Exam
          </Button>
          <Button variant="ghost" onClick={() => navigate('/analytics')} className="flex-1">
            View Analytics
          </Button>
        </div>
      </div>
    )
  }

  // ── Exam ──────────────────────────────────────────────────────────────────
  if (phase === 'exam') {
    const q           = questions[qIndex]
    const answered    = Object.keys(answers).length
    const timePct     = timeLimit > 0 ? (timer / timeLimit) * 100 : 0
    const isRunningOut= timeLimit > 0 && timer > timeLimit * 0.8

    return (
      <div className="max-w-3xl mx-auto space-y-3">
        {/* Top bar */}
        <div className="flex items-center gap-3 bg-bg2 border border-border
          rounded-xl p-3 sticky top-16 z-10">
          <div className="flex-1">
            <Progress value={(answered / questions.length) * 100} color="blue" height="h-1.5"/>
            <p className="text-[10px] text-text3 mt-1">
              {answered}/{questions.length} answered · {flagged.size} flagged
            </p>
          </div>
          <div className={`font-mono font-bold text-sm flex-shrink-0
            ${isRunningOut ? 'text-red animate-pulse' : 'text-amber2'}`}>
            {timeLimit > 0 ? fmtTime(timeLimit - timer) : fmtTime(timer)}
          </div>
          <Button size="sm" variant="danger" onClick={handleSubmit}>
            Submit Exam
          </Button>
        </div>

        <div className="grid md:grid-cols-4 gap-3">
          {/* Question grid navigator */}
          <div className="md:col-span-1">
            <Card className="p-3">
              <p className="text-xs font-bold text-text mb-2">Questions</p>
              <div className="grid grid-cols-5 md:grid-cols-4 gap-1">
                {questions.map((_, i) => (
                  <button key={i} onClick={() => setQIndex(i)}
                    className={`w-7 h-7 rounded-md text-[10px] font-bold transition-all
                      ${i === qIndex ? 'gradient-bg text-white' :
                        answers[i] !== undefined ? 'bg-green/20 text-green2' :
                        flagged.has(i) ? 'bg-amber/20 text-amber2' :
                        'bg-surface text-text3 hover:bg-surface2'}`}>
                    {i + 1}
                  </button>
                ))}
              </div>
              <div className="mt-3 space-y-1 text-[10px]">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-green/20"/>
                  <span className="text-text3">Answered</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-amber/20"/>
                  <span className="text-text3">Flagged</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded bg-surface"/>
                  <span className="text-text3">Not answered</span>
                </div>
              </div>
            </Card>
          </div>

          {/* Question */}
          <div className="md:col-span-3">
            <Card>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Badge variant="blue">Q {qIndex + 1}</Badge>
                  <Badge variant="gray">{q.type === 'mc' ? 'Multiple Choice' : q.type === 'tf' ? 'True/False' : 'Identification'}</Badge>
                  {q.topic && <Badge variant="purple">{q.topic}</Badge>}
                </div>
                <button onClick={toggleFlag}
                  className={`text-sm px-2 py-1 rounded-lg transition-all
                    ${flagged.has(qIndex) ? 'bg-amber/20 text-amber2' : 'text-text3 hover:text-amber2'}`}>
                  {flagged.has(qIndex) ? '🚩 Flagged' : '🏳 Flag'}
                </button>
              </div>

              <p className="text-base font-medium text-text mb-5 leading-relaxed">{q.text}</p>

              {(q.type === 'mc' || q.type === 'tf') && (
                <div className="space-y-2">
                  {(q.options || []).map((opt, i) => (
                    <button key={i} onClick={() => selectAnswer(i)}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border
                        transition-all text-left text-sm
                        ${answers[qIndex] === i
                          ? 'bg-primary/15 border-primary text-primary2'
                          : 'bg-surface border-border text-text2 hover:border-primary/50'}`}>
                      <span className="w-7 h-7 rounded-full border border-current
                        flex items-center justify-center text-xs font-bold flex-shrink-0">
                        {['A','B','C','D'][i] || i + 1}
                      </span>
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {q.type === 'id' && (
                <input
                  value={answers[qIndex] || ''}
                  onChange={e => selectAnswer(e.target.value)}
                  placeholder="Type your answer…"
                  className="w-full bg-surface border border-border rounded-lg
                    px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
                />
              )}

              <div className="flex justify-between mt-5">
                <Button variant="ghost" size="sm"
                  disabled={qIndex === 0}
                  onClick={() => setQIndex(i => i - 1)}>← Previous</Button>
                <Button variant="ghost" size="sm"
                  disabled={qIndex === questions.length - 1}
                  onClick={() => setQIndex(i => i + 1)}>Next →</Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  // ── Setup ─────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-bold text-text">📝 Mock Exam</h1>
        <p className="text-text3 text-sm mt-0.5">
          Full-length timed exam with topic breakdown and mistake review
        </p>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <p className="text-sm font-bold text-text mb-4">⚙️ Exam Settings</p>
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-2">Source File</p>
              {files.length === 0 ? (
                <Button size="sm" className="w-full" onClick={() => navigate('/upload')}>
                  Upload a File First
                </Button>
              ) : (
                <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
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
            <div>
              <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-2">
                Number of Questions
              </p>
              <div className="flex gap-2">
                {Q_COUNTS.map(n => (
                  <button key={n} onClick={() => setQCount(n)}
                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold
                      transition-all border
                      ${qCount === n
                        ? 'gradient-bg text-white border-transparent'
                        : 'bg-surface text-text3 border-border hover:text-text'}`}>
                    {n}
                    <span className="block text-[10px] font-normal opacity-70">
                      ~{n} min
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-2">Difficulty</p>
              <div className="flex gap-1.5">
                {DIFFS.map(d => (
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
          </div>
          {error && (
            <p className="text-xs text-red bg-red/10 border border-red/30 rounded-lg p-2 mt-3">
              {error}
            </p>
          )}
          <Button className="w-full mt-4" loading={generating}
            disabled={!activeFile} onClick={handleGenerate}>
            {generating ? 'Generating Exam…' : '🚀 Start Mock Exam'}
          </Button>
          <p className="text-xs text-text3 text-center mt-2">
            Timer: 1 minute per question
          </p>
        </Card>

        <div className="space-y-3">
          <Card>
            <p className="text-sm font-bold text-text mb-3">📋 Past Exams</p>
            {pastExams.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-3xl mb-2">📝</p>
                <p className="text-text3 text-sm">No exams yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {pastExams.map(e => (
                  <div key={e.id} className="p-3 bg-surface rounded-lg">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-semibold text-text truncate flex-1">
                        {e.title}
                      </p>
                      <Badge variant={e.difficulty==='easy'?'green':e.difficulty==='hard'?'red':'amber'}>
                        {e.difficulty}
                      </Badge>
                    </div>
                    <p className="text-[10px] text-text3">
                      {e.qCount || e.questions?.length || 0} questions
                    </p>
                    <Button size="sm" variant="ghost" className="mt-2"
                      onClick={() => {
                        setQuestions(e.questions || [])
                        setAnswers({}); setQIndex(0); setFlagged(new Set())
                        setSubmitted(false); setTimer(0)
                        setExamTitle(e.title)
                        setTimeLimit((e.questions?.length || 10) * 60)
                        setPhase('exam')
                      }}>
                      Retake
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <p className="text-sm font-bold text-text mb-2">💡 Exam Tips</p>
            <ul className="space-y-1.5 text-xs text-text2">
              <li className="flex gap-2"><span className="text-primary2">→</span>Read every question carefully</li>
              <li className="flex gap-2"><span className="text-primary2">→</span>Flag uncertain questions and revisit</li>
              <li className="flex gap-2"><span className="text-primary2">→</span>Answer every question — no penalty for wrong</li>
              <li className="flex gap-2"><span className="text-primary2">→</span>Review your mistakes after submission</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
