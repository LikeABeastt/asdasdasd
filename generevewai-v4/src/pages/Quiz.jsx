import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  collection, query, where, orderBy, limit,
  getDocs, addDoc, doc, updateDoc, increment, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore }  from '../store/authStore'
import { useXP }         from '../hooks/useXP'
import { useRateLimit }  from '../hooks/useRateLimit'
import { getFileText }   from '../hooks/useFileText'
import { generateQuiz }  from '../lib/ai'
import { calcQuizXP }    from '../lib/xp'
import { motion, AnimatePresence } from 'framer-motion'
import Card     from '../components/ui/Card'
import Button   from '../components/ui/Button'
import Badge    from '../components/ui/Badge'
import Progress from '../components/ui/Progress'

const DIFFS  = ['easy', 'medium', 'hard', 'mixed']
const COUNTS = [5, 10, 15, 20]

function fmtTime(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Quiz() {
  const { user }                    = useAuthStore()
  const { awardXP }                 = useXP()
  const { checkLimit, consumeOne }  = useRateLimit()
  const navigate                    = useNavigate()

  const [files,      setFiles]      = useState([])
  const [quizzes,    setQuizzes]    = useState([])
  const [phase,      setPhase]      = useState('setup') // setup | playing | result
  const [activeFile, setActiveFile] = useState(null)
  const [difficulty, setDifficulty] = useState('medium')
  const [qCount,     setQCount]     = useState(10)
  const [questions,  setQuestions]  = useState([])
  const [qIndex,     setQIndex]     = useState(0)
  const [answers,    setAnswers]    = useState([])
  const [revealed,   setRevealed]   = useState(false)
  const [idInput,    setIdInput]    = useState('')
  const [generating, setGenerating] = useState(false)
  const [error,      setError]      = useState('')
  const [timer,      setTimer]      = useState(0)
  const timerRef                    = useRef(null)

  useEffect(() => { loadData() }, [])

  useEffect(() => {
    if (phase === 'playing') {
      timerRef.current = setInterval(() => setTimer(t => t + 1), 1000)
    } else {
      clearInterval(timerRef.current)
    }
    return () => clearInterval(timerRef.current)
  }, [phase])

  const loadData = async () => {
    if (!user) return
    const [filesSnap, quizSnap] = await Promise.all([
      getDocs(query(collection(db,'files'),   where('userId','==',user.uid), orderBy('uploadedAt','desc'), limit(20))),
      getDocs(query(collection(db,'quizzes'), where('userId','==',user.uid), orderBy('createdAt','desc'),  limit(10))),
    ])
    setFiles(filesSnap.docs.map(d  => ({ id: d.id, ...d.data() })))
    setQuizzes(quizSnap.docs.map(d => ({ id: d.id, ...d.data() })))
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
      const result = await generateQuiz(text, { count: qCount, difficulty })
      const qs     = result.questions || []
      if (qs.length === 0) throw new Error('AI returned no questions — try a different file')

      await addDoc(collection(db,'quizzes'), {
        userId: user.uid, fileId: activeFile,
        title: fileDoc.fileName.replace(/\.[^.]+$/, ''),
        questions: qs, difficulty, createdAt: serverTimestamp(),
      })
      await consumeOne()

      startQuiz(qs)
    } catch (err) {
      setError(err.message)
    } finally {
      setGenerating(false)
    }
  }

  const startQuiz = (qs) => {
    setQuestions(qs)
    setAnswers(new Array(qs.length).fill(null))
    setQIndex(0); setRevealed(false); setTimer(0); setIdInput('')
    setPhase('playing')
  }

  const q = questions[qIndex]

  const submitAnswer = (val) => {
    if (revealed) return
    const updated = [...answers]
    updated[qIndex] = val
    setAnswers(updated)
    setRevealed(true)
  }

  const nextQuestion = () => {
    if (qIndex + 1 >= questions.length) {
      finishQuiz()
    } else {
      setQIndex(i => i + 1)
      setRevealed(false)
      setIdInput('')
    }
  }

  const finishQuiz = async () => {
    setPhase('result')
    const correct = answers.filter((a, i) => a === questions[i]?.correctIndex).length
    const xp      = calcQuizXP(correct, questions.length)
    await updateDoc(doc(db,'analytics', user.uid), { quizzesCompleted: increment(1) })
    await awardXP(xp, `Quiz: ${correct}/${questions.length} correct 🧠`)
  }

  const correct = answers.filter((a, i) => a === questions[i]?.correctIndex).length
  const pct     = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0

  // ── Result screen ────────────────────────────────────────────────────────
  if (phase === 'result') {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Card className="text-center py-8">
          <motion.p
            className="text-6xl mb-3"
            animate={{ scale: [0.5, 1.2, 1] }}
            transition={{ duration: 0.5 }}
          >
            {pct >= 90 ? '🏆' : pct >= 70 ? '🎉' : pct >= 50 ? '👍' : '😅'}
          </motion.p>
          <h2 className="text-2xl font-bold text-text mb-1">Quiz Complete!</h2>
          <p className="text-text3 text-sm mb-6">
            {questions.length} questions · {fmtTime(timer)} · {difficulty}
          </p>

          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="p-4 bg-green/10 rounded-xl">
              <p className="text-2xl font-bold text-green2">{correct}</p>
              <p className="text-xs text-text3">Correct</p>
            </div>
            <div className="p-4 bg-red/10 rounded-xl">
              <p className="text-2xl font-bold text-red">{questions.length - correct}</p>
              <p className="text-xs text-text3">Wrong</p>
            </div>
            <div className="p-4 bg-primary/10 rounded-xl">
              <p className="text-2xl font-bold text-primary2">{pct}%</p>
              <p className="text-xs text-text3">Score</p>
            </div>
          </div>

          <Progress
            value={pct}
            color={pct >= 70 ? 'green' : pct >= 50 ? 'amber' : 'red'}
            height="h-3"
            className="mb-6"
          />

          {/* Mistake review */}
          {answers.some((a, i) => a !== questions[i]?.correctIndex) && (
            <div className="text-left mb-5 space-y-2">
              <p className="text-xs font-bold text-text3 uppercase tracking-wide">
                Mistakes to review
              </p>
              {questions.map((q, i) => (
                answers[i] !== q.correctIndex && (
                  <div key={i} className="p-3 bg-red/5 border border-red/20 rounded-lg">
                    <p className="text-xs font-medium text-text mb-1.5">{q.text}</p>
                    <p className="text-xs text-red mb-0.5">
                      ✗ Your answer: {
                        q.type === 'id'
                          ? (answers[i] || 'Skipped')
                          : (q.options?.[answers[i]] || 'Skipped')
                      }
                    </p>
                    <p className="text-xs text-green2 mb-1.5">
                      ✓ Correct: {
                        q.type === 'id'
                          ? q.answer
                          : q.options?.[q.correctIndex]
                      }
                    </p>
                    {q.explanation && (
                      <p className="text-xs text-text3 italic">{q.explanation}</p>
                    )}
                  </div>
                )
              ))}
            </div>
          )}

          <div className="flex gap-2 justify-center">
            <Button onClick={() => { startQuiz(questions) }}>Try Again</Button>
            <Button variant="ghost" onClick={() => setPhase('setup')}>New Quiz</Button>
            <Button variant="ghost" onClick={() => navigate('/analytics')}>Analytics</Button>
          </div>
        </Card>
      </div>
    )
  }

  // ── Playing screen ────────────────────────────────────────────────────────
  if (phase === 'playing' && q) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <Badge variant="blue">Q {qIndex + 1} / {questions.length}</Badge>
          <span className="font-mono text-amber2 font-bold">{fmtTime(timer)}</span>
          <Badge variant={difficulty === 'easy' ? 'green' : difficulty === 'hard' ? 'red' : 'amber'}>
            {difficulty}
          </Badge>
        </div>
        <Progress value={(qIndex / questions.length) * 100} color="blue" />

        <Card>
          <Badge variant="gray" className="mb-3">{q.type === 'mc' ? 'Multiple Choice' : q.type === 'tf' ? 'True or False' : 'Identification'}</Badge>
          <p className="text-base font-semibold text-text mb-5 leading-relaxed">{q.text}</p>

          {/* Multiple choice / True-False */}
          {(q.type === 'mc' || q.type === 'tf') && (
            <div className="space-y-2">
              {(q.options || []).map((opt, i) => {
                let cls = 'bg-surface border-border text-text2 hover:border-primary hover:bg-surface2 cursor-pointer'
                if (revealed) {
                  if (i === q.correctIndex) cls = 'bg-green/10 border-green text-green2 cursor-default'
                  else if (i === answers[qIndex]) cls = 'bg-red/10 border-red text-red cursor-default'
                  else cls = 'bg-surface border-border text-text3 opacity-50 cursor-default'
                }
                return (
                  <button
                    key={i}
                    onClick={() => submitAnswer(i)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border
                      transition-all text-left text-sm ${cls}`}
                  >
                    <span className="w-7 h-7 rounded-full border border-current
                      flex items-center justify-center text-xs font-bold flex-shrink-0">
                      {['A','B','C','D'][i] || i + 1}
                    </span>
                    {opt}
                  </button>
                )
              })}
            </div>
          )}

          {/* Identification */}
          {q.type === 'id' && !revealed && (
            <div className="flex gap-2">
              <input
                value={idInput}
                onChange={e => setIdInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && submitAnswer(idInput)}
                placeholder="Type your answer…"
                className="flex-1 bg-surface border border-border rounded-lg
                  px-3 py-2.5 text-sm text-text outline-none focus:border-primary"
              />
              <Button size="sm" onClick={() => submitAnswer(idInput)}>Submit</Button>
            </div>
          )}
          {q.type === 'id' && revealed && (
            <div className="p-3 bg-green/8 border border-green/30 rounded-lg">
              <p className="text-xs text-text3 mb-1">Correct answer:</p>
              <p className="text-sm font-semibold text-green2">{q.answer}</p>
            </div>
          )}

          {/* Explanation */}
          <AnimatePresence>
            {revealed && q.explanation && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-3 bg-primary/8 border border-primary/20 rounded-lg"
              >
                <p className="text-xs font-bold text-primary2 mb-1">💡 Explanation</p>
                <p className="text-xs text-text2 leading-relaxed">{q.explanation}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>

        {revealed && (
          <Button className="w-full" onClick={nextQuestion}>
            {qIndex + 1 >= questions.length ? '📊 See Results' : 'Next Question →'}
          </Button>
        )}
      </div>
    )
  }

  // ── Setup screen ──────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-bold text-text">❓ Practice Quiz</h1>
        <p className="text-text3 text-sm mt-0.5">Generate AI-powered quizzes from your notes</p>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <p className="text-sm font-bold text-text mb-4">⚙️ Quiz Settings</p>

          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-2">Source File</p>
              {files.length === 0 ? (
                <Button size="sm" className="w-full" onClick={() => navigate('/upload')}>
                  Upload a File First
                </Button>
              ) : (
                <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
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

            <div>
              <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-2">Questions</p>
              <div className="flex gap-1.5">
                {COUNTS.map(n => (
                  <button key={n} onClick={() => setQCount(n)}
                    className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all border
                      ${qCount === n
                        ? 'gradient-bg text-white border-transparent'
                        : 'bg-surface text-text3 border-border hover:text-text'}`}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red bg-red/10 border border-red/30
              rounded-lg p-2 mt-3">{error}</p>
          )}

          <Button
            className="w-full mt-4"
            loading={generating}
            disabled={!activeFile}
            onClick={handleGenerate}
          >
            {generating ? 'Generating Quiz…' : '🚀 Start Quiz'}
          </Button>
        </Card>

        <Card>
          <p className="text-sm font-bold text-text mb-3">📋 Previous Quizzes</p>
          {quizzes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-4xl mb-2">❓</p>
              <p className="text-text3 text-sm">No quizzes yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {quizzes.map(qz => (
                <div key={qz.id}
                  className="flex items-center gap-2 p-2.5 bg-surface rounded-lg">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-text truncate">{qz.title}</p>
                    <p className="text-[10px] text-text3">
                      {qz.questions?.length || 0} questions · {qz.difficulty}
                    </p>
                  </div>
                  <Button
                    size="sm" variant="ghost"
                    onClick={() => startQuiz(qz.questions || [])}
                  >
                    Retake
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
