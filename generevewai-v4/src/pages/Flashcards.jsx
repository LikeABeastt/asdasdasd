import { useState, useEffect } from 'react'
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
import { generateFlashcards } from '../lib/ai'
import { XP_AWARDS }      from '../lib/xp'
import { motion, AnimatePresence } from 'framer-motion'
import Card     from '../components/ui/Card'
import { exportFlashcardsPDF } from '../lib/pdfExport'
import Button   from '../components/ui/Button'
import Badge    from '../components/ui/Badge'
import Progress from '../components/ui/Progress'

const DIFF_COLOR = { easy: 'green', medium: 'amber', hard: 'red' }

export default function Flashcards() {
  const { user }                    = useAuthStore()
  const { awardXP }                 = useXP()
  const { checkLimit, consumeOne }  = useRateLimit()
  const navigate                    = useNavigate()

  const [files,       setFiles]       = useState([])
  const [sets,        setSets]        = useState([])
  const [activeSet,   setActiveSet]   = useState(null)
  const [activeFile,  setActiveFile]  = useState(null)
  const [cardIndex,   setCardIndex]   = useState(0)
  const [flipped,     setFlipped]     = useState(false)
  const [ratings,     setRatings]     = useState({})
  const [generating,  setGenerating]  = useState(false)
  const [error,       setError]       = useState('')
  const [sessionDone, setSessionDone] = useState(false)

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    if (!user) return
    const [filesSnap, setsSnap] = await Promise.all([
      getDocs(query(collection(db,'files'),      where('userId','==',user.uid), orderBy('uploadedAt','desc'), limit(20))),
      getDocs(query(collection(db,'flashcards'), where('userId','==',user.uid), orderBy('createdAt','desc'),  limit(20))),
    ])
    const fileList = filesSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    const setList  = setsSnap.docs.map(d  => ({ id: d.id, ...d.data() }))
    setFiles(fileList)
    setSets(setList)
    if (setList.length > 0) beginSet(setList[0])
  }

  const beginSet = (set) => {
    setActiveSet(set)
    setCardIndex(0)
    setFlipped(false)
    setRatings({})
    setSessionDone(false)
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
      const result = await generateFlashcards(text, { count: 12 })
      const cards  = result.cards || []
      if (cards.length === 0) throw new Error('AI returned no cards — try a different file')

      const docRef = await addDoc(collection(db,'flashcards'), {
        userId:    user.uid,
        fileId:    activeFile,
        title:     fileDoc.fileName.replace(/\.[^.]+$/, ''),
        cards,
        createdAt: serverTimestamp(),
      })
      await Promise.all([
        updateDoc(doc(db,'analytics', user.uid), { flashcardSessions: increment(1) }),
        consumeOne(),
      ])
      await awardXP(XP_AWARDS.flashcards, 'Flashcard set created 🃏')

      const newSet = { id: docRef.id, title: fileDoc.fileName.replace(/\.[^.]+$/,''), cards, createdAt: new Date() }
      setSets(p => [newSet, ...p])
      beginSet(newSet)
    } catch (err) {
      setError(err.message)
    } finally {
      setGenerating(false)
    }
  }

  const card       = activeSet?.cards?.[cardIndex]
  const totalCards = activeSet?.cards?.length || 0

  const rateCard = (rating) => {
    setRatings(r => ({ ...r, [cardIndex]: rating }))
    if (cardIndex + 1 >= totalCards) {
      setSessionDone(true)
    } else {
      setCardIndex(i => i + 1)
      setFlipped(false)
    }
  }

  const count = (r) => Object.values(ratings).filter(v => v === r).length

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">🃏 Flashcards</h1>
          <p className="text-text3 text-sm mt-0.5">Flip-card study with spaced repetition</p>
        </div>
      </div>

      <div className="grid md:grid-cols-5 gap-4">
        {/* ── Left panel ── */}
        <div className="md:col-span-2 space-y-3">
          <Card>
            <p className="text-sm font-bold text-text mb-2">📁 Generate from File</p>
            {files.length === 0 ? (
              <div className="text-center py-3 space-y-2">
                <p className="text-text3 text-xs">No files yet</p>
                <Button size="sm" onClick={() => navigate('/upload')}>Upload First</Button>
              </div>
            ) : (
              <div className="space-y-1 max-h-36 overflow-y-auto pr-1 mb-3">
                {files.map(f => (
                  <button key={f.id} onClick={() => setActiveFile(f.id)}
                    className={`w-full flex items-center gap-2 p-2 rounded-lg text-xs
                      text-left transition-all
                      ${activeFile === f.id
                        ? 'bg-primary/15 border border-primary/40 text-primary2'
                        : 'bg-surface hover:bg-surface2 text-text2'}`}>
                    <span className="text-sm">{f.fileType==='pdf'?'📄':f.fileType==='pptx'?'📊':'📝'}</span>
                    <span className="truncate font-medium">{f.fileName}</span>
                  </button>
                ))}
              </div>
            )}
            {error && <p className="text-xs text-red mb-2">{error}</p>}
            <Button className="w-full" size="sm" loading={generating}
              disabled={!activeFile} onClick={handleGenerate}>
              ✨ Generate Flashcards
            </Button>
          </Card>

          <Card>
            <p className="text-sm font-bold text-text mb-2">
              📚 My Sets
              <span className="text-text3 font-normal ml-1">({sets.length})</span>
            </p>
            {sets.length === 0 ? (
              <p className="text-xs text-text3">No sets yet</p>
            ) : (
              <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
                {sets.map(s => (
                  <button key={s.id} onClick={() => beginSet(s)}
                    className={`w-full text-left p-2.5 rounded-lg transition-all
                      ${activeSet?.id === s.id
                        ? 'bg-primary/15 border border-primary/40'
                        : 'bg-surface hover:bg-surface2'}`}>
                    <p className="text-xs font-semibold text-text truncate">{s.title}</p>
                    <p className="text-[10px] text-text3">{s.cards?.length || 0} cards</p>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Session stats */}
          {activeSet && !sessionDone && (
            <Card>
              <p className="text-xs font-bold text-text mb-2">Session Stats</p>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="p-2 bg-green/10 rounded-lg">
                  <p className="text-base font-bold text-green2">{count('easy')}</p>
                  <p className="text-[10px] text-text3">Easy</p>
                </div>
                <div className="p-2 bg-amber/10 rounded-lg">
                  <p className="text-base font-bold text-amber2">{count('medium')}</p>
                  <p className="text-[10px] text-text3">Okay</p>
                </div>
                <div className="p-2 bg-red/10 rounded-lg">
                  <p className="text-base font-bold text-red">{count('hard')}</p>
                  <p className="text-[10px] text-text3">Hard</p>
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* ── Right: card viewer ── */}
        <div className="md:col-span-3">
          {!activeSet ? (
            <Card className="flex flex-col items-center justify-center min-h-[300px]">
              <p className="text-5xl mb-3">🃏</p>
              <p className="text-text3 text-sm">Generate or select a flashcard set</p>
            </Card>
          ) : sessionDone ? (
            <Card className="flex flex-col items-center justify-center min-h-[300px] text-center">
              <motion.p
                className="text-5xl mb-3"
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 0.5 }}
              >🎉</motion.p>
              <h2 className="text-lg font-bold text-text mb-1">Session Complete!</h2>
              <p className="text-text3 text-sm mb-4">
                {totalCards} cards reviewed ·{' '}
                {count('easy')} easy · {count('medium')} okay · {count('hard')} hard
              </p>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => beginSet(activeSet)}>Restart Set</Button>
                <Button size="sm" variant="ghost" onClick={() => navigate('/quiz')}>Take Quiz</Button>
              </div>
            </Card>
          ) : card ? (
            <div className="space-y-3">
              {/* Progress */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-text3">Card {cardIndex + 1} of {totalCards}</span>
                <span className="text-text2 font-medium">{card.topic}</span>
                <Badge variant={DIFF_COLOR[card.difficulty] || 'gray'}>
                  {card.difficulty}
                </Badge>
              </div>
              <Progress value={(cardIndex / totalCards) * 100} color="blue" height="h-1" />

              {/* Flip card */}
              <div
                style={{ perspective: '1200px' }}
                className="cursor-pointer select-none"
                onClick={() => setFlipped(f => !f)}
              >
                <motion.div
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
                  style={{ transformStyle: 'preserve-3d', position: 'relative' }}
                  className="w-full h-52"
                >
                  {/* Front */}
                  <div
                    style={{ backfaceVisibility: 'hidden' }}
                    className="absolute inset-0 bg-surface border border-border rounded-xl
                      p-6 flex flex-col items-center justify-center text-center"
                  >
                    <p className="text-[10px] font-bold text-text3 uppercase tracking-widest mb-3">
                      Question
                    </p>
                    <p className="text-base font-semibold text-text leading-relaxed">
                      {card.front}
                    </p>
                    {card.hint && (
                      <p className="text-xs text-text3 mt-3 italic">💡 {card.hint}</p>
                    )}
                    <p className="text-[10px] text-text3 mt-4 absolute bottom-4">
                      Tap to reveal answer
                    </p>
                  </div>
                  {/* Back */}
                  <div
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                    className="absolute inset-0 bg-primary/8 border border-primary/30
                      rounded-xl p-6 flex flex-col items-center justify-center text-center"
                  >
                    <p className="text-[10px] font-bold text-primary2 uppercase tracking-widest mb-3">
                      Answer
                    </p>
                    <p className="text-sm text-text leading-relaxed">{card.back}</p>
                  </div>
                </motion.div>
              </div>

              {/* Rating buttons — only after flip */}
              <AnimatePresence>
                {flipped && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="grid grid-cols-3 gap-2"
                  >
                    <Button variant="danger"  size="sm" onClick={() => rateCard('hard')}>
                      😓 Hard
                    </Button>
                    <Button variant="ghost"   size="sm" onClick={() => rateCard('medium')}>
                      😐 Okay
                    </Button>
                    <Button variant="success" size="sm" onClick={() => rateCard('easy')}>
                      😊 Easy
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex justify-between">
                <Button variant="ghost" size="sm"
                  disabled={cardIndex === 0}
                  onClick={() => { setCardIndex(i => i - 1); setFlipped(false) }}>
                  ← Back
                </Button>
                <Button variant="ghost" size="sm"
                  onClick={() => {
                    setFlipped(false)
                    if (cardIndex + 1 < totalCards) setCardIndex(i => i + 1)
                  }}>
                  Skip →
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
