import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  collection, query, where, orderBy, getDocs, limit,
  addDoc, doc, updateDoc, increment, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore }  from '../store/authStore'
import { useXP }         from '../hooks/useXP'
import { useRateLimit }  from '../hooks/useRateLimit'
import { getFileText }   from '../hooks/useFileText'
import { generateReviewer } from '../lib/ai'
import { XP_AWARDS }     from '../lib/xp'
import { motion, AnimatePresence } from 'framer-motion'
import Card     from '../components/ui/Card'
import { exportReviewerPDF } from '../lib/pdfExport'
import Button   from '../components/ui/Button'
import Badge    from '../components/ui/Badge'
import Progress from '../components/ui/Progress'

const TABS = [
  { label: 'Summary',        icon: '📝' },
  { label: 'Key Concepts',   icon: '💡' },
  { label: 'Important Facts',icon: '📌' },
  { label: 'Exam Tips',      icon: '🎯' },
  { label: 'FAQs',           icon: '❓' },
]

const IMPORTANCE_COLOR = { high: 'red', medium: 'amber', low: 'green' }

export default function Reviewer() {
  const { user }                    = useAuthStore()
  const { awardXP }                 = useXP()
  const { checkLimit, consumeOne }  = useRateLimit()
  const location                    = useLocation()
  const navigate                    = useNavigate()

  const [files,      setFiles]      = useState([])
  const [reviewers,  setReviewers]  = useState([])
  const [selected,   setSelected]   = useState(null)
  const [activeFile, setActiveFile] = useState(null)
  const [tab,        setTab]        = useState(0)
  const [generating, setGenerating] = useState(false)
  const [error,      setError]      = useState('')
  const [limitInfo,  setLimitInfo]  = useState({ used: 0, limit: 10, allowed: true })

  useEffect(() => { loadData() }, [])

  const loadData = async () => {
    if (!user) return
    // 2 reads total — batched separately (free plan conscious)
    const [filesSnap, revSnap] = await Promise.all([
      getDocs(query(collection(db,'files'),     where('userId','==',user.uid), orderBy('uploadedAt','desc'), limit(20))),
      getDocs(query(collection(db,'reviewers'), where('userId','==',user.uid), orderBy('createdAt','desc'),  limit(20))),
    ])
    const fileList = filesSnap.docs.map(d => ({ id: d.id, ...d.data() }))
    const revList  = revSnap.docs.map(d  => ({ id: d.id, ...d.data() }))
    setFiles(fileList)
    setReviewers(revList)
    if (revList.length > 0) setSelected(revList[0])
    const lim = await checkLimit()
    setLimitInfo(lim)

    // Auto-select file if navigated from Upload
    if (location.state?.fileIds?.length > 0) {
      setActiveFile(location.state.fileIds[0])
    }
  }

  const handleGenerate = async () => {
    if (!activeFile)          { setError('Select a file first'); return }
    if (!limitInfo.allowed)   { setError(`Daily limit reached (${limitInfo.used}/${limitInfo.limit}). Resets tomorrow.`); return }

    setGenerating(true)
    setError('')
    try {
      const fileDoc = files.find(f => f.id === activeFile)
      if (!fileDoc) throw new Error('File not found')

      // getFileText reads from Firestore doc — zero Storage reads
      const text = getFileText(fileDoc)

      const result = await generateReviewer(text)

      // Save reviewer — 1 Firestore write
      const docRef = await addDoc(collection(db, 'reviewers'), {
        userId:    user.uid,
        fileId:    activeFile,
        title:     fileDoc.fileName.replace(/\.[^.]+$/, ''),
        createdAt: serverTimestamp(),
        summary:         result.summary         || '',
        keyConcepts:     result.keyConcepts      || [],
        importantFacts:  result.importantFacts   || [],
        examTips:        result.examTips         || [],
        faqs:            result.faqs             || [],
      })

      // 2 writes: analytics + rate limit counter
      await Promise.all([
        updateDoc(doc(db,'analytics', user.uid), { reviewersCreated: increment(1) }),
        consumeOne(),
      ])

      await awardXP(XP_AWARDS.reviewer, 'AI Reviewer generated 📖')

      const newRev = {
        id: docRef.id,
        fileId: activeFile,
        title: fileDoc.fileName.replace(/\.[^.]+$/, ''),
        createdAt: new Date(),
        ...result,
      }
      setReviewers(prev => [newRev, ...prev])
      setSelected(newRev)
      setTab(0)
      setLimitInfo(l => ({ ...l, used: l.used + 1, allowed: l.used + 1 < l.limit }))
    } catch (err) {
      setError(err.message)
    } finally {
      setGenerating(false)
    }
  }

  const renderTabContent = () => {
    if (!selected) return null
    switch (tab) {
      case 0:
        return (
          <div className="prose prose-sm max-w-none">
            <p className="text-sm text-text2 leading-relaxed whitespace-pre-line">
              {selected.summary || 'No summary available.'}
            </p>
          </div>
        )
      case 1:
        return (
          <div className="space-y-2">
            {(selected.keyConcepts || []).length === 0 && (
              <p className="text-text3 text-sm">No concepts extracted.</p>
            )}
            {(selected.keyConcepts || []).map((kc, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
                className="flex gap-3 p-3 bg-surface rounded-lg"
              >
                <div className="w-2 h-2 rounded-full bg-primary mt-1.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-text">{kc.term}</span>
                    <Badge variant={IMPORTANCE_COLOR[kc.importance] || 'gray'}>
                      {kc.importance}
                    </Badge>
                  </div>
                  <p className="text-xs text-text2 mt-0.5 leading-relaxed">{kc.definition}</p>
                </div>
              </motion.div>
            ))}
          </div>
        )
      case 2:
        return (
          <div className="space-y-2">
            {(selected.importantFacts || []).map((fact, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
                className="flex gap-3 p-2.5 bg-surface rounded-lg"
              >
                <span className="text-primary2 font-bold text-xs font-mono flex-shrink-0 mt-0.5">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <p className="text-sm text-text2 leading-relaxed">{fact}</p>
              </motion.div>
            ))}
          </div>
        )
      case 3:
        return (
          <div className="space-y-2">
            {(selected.examTips || []).map((tip, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="flex gap-3 p-3 bg-amber/5 border border-amber/20 rounded-lg"
              >
                <span className="text-lg flex-shrink-0">🎯</span>
                <p className="text-sm text-text2 leading-relaxed">{tip}</p>
              </motion.div>
            ))}
          </div>
        )
      case 4:
        return (
          <div className="space-y-3">
            {(selected.faqs || []).map((faq, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="p-3 bg-surface rounded-lg"
              >
                <p className="text-sm font-semibold text-primary2 mb-1.5">
                  Q: {faq.question}
                </p>
                <p className="text-sm text-text2 leading-relaxed">A: {faq.answer}</p>
              </motion.div>
            ))}
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">📖 AI Reviewer</h1>
          <p className="text-text3 text-sm mt-0.5">
            Generate smart study reviewers from your notes
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-text3">{limitInfo.used}/{limitInfo.limit} today</span>
          <Progress
            value={(limitInfo.used / limitInfo.limit) * 100}
            color={limitInfo.used >= limitInfo.limit ? 'red' : 'amber'}
            height="h-1.5"
            className="w-20"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-5 gap-4">
        {/* ── Left panel ── */}
        <div className="md:col-span-2 space-y-3">
          {/* File selector */}
          <Card>
            <p className="text-sm font-bold text-text mb-2">📁 Select a File</p>
            {files.length === 0 ? (
              <div className="text-center py-4 space-y-2">
                <p className="text-text3 text-sm">No files uploaded yet.</p>
                <Button size="sm" onClick={() => navigate('/upload')}>
                  Upload File First
                </Button>
              </div>
            ) : (
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                {files.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setActiveFile(f.id)}
                    className={`w-full flex items-center gap-2 p-2 rounded-lg text-left
                      text-xs transition-all
                      ${activeFile === f.id
                        ? 'bg-primary/15 border border-primary/40 text-primary2'
                        : 'bg-surface hover:bg-surface2 text-text2'}`}
                  >
                    <span className="text-base flex-shrink-0">
                      {f.fileType==='pdf'?'📄':f.fileType==='pptx'?'📊':'📝'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-medium">{f.fileName}</p>
                      <p className="text-text3">{f.wordCount?.toLocaleString() || '?'} words</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {error && (
              <p className="mt-2 text-xs text-red bg-red/10 border border-red/30
                rounded-lg p-2">{error}</p>
            )}

            <Button
              className="w-full mt-3"
              onClick={handleGenerate}
              loading={generating}
              disabled={!activeFile || !limitInfo.allowed}
            >
              {generating ? 'Generating…' : '✨ Generate Reviewer'}
            </Button>

            {!limitInfo.allowed && (
              <p className="text-xs text-amber2 text-center mt-1.5">
                Daily limit reached — resets tomorrow 🕛
              </p>
            )}
          </Card>

          {/* Reviewer list */}
          <Card>
            <p className="text-sm font-bold text-text mb-2">
              📚 My Reviewers
              <span className="text-text3 font-normal ml-1">({reviewers.length})</span>
            </p>
            {reviewers.length === 0 ? (
              <p className="text-text3 text-xs">No reviewers yet — generate one above.</p>
            ) : (
              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                {reviewers.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => { setSelected(r); setTab(0) }}
                    className={`w-full text-left p-2.5 rounded-lg transition-all
                      ${selected?.id === r.id
                        ? 'bg-primary/15 border border-primary/40'
                        : 'bg-surface hover:bg-surface2'}`}
                  >
                    <p className="text-xs font-semibold text-text truncate">{r.title}</p>
                    <p className="text-[10px] text-text3 mt-0.5">
                      {r.keyConcepts?.length || 0} concepts ·{' '}
                      {r.examTips?.length    || 0} tips
                    </p>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* ── Right: content viewer ── */}
        <div className="md:col-span-3">
          {!selected ? (
            <Card className="flex flex-col items-center justify-center min-h-[300px]">
              <p className="text-5xl mb-3">📖</p>
              <p className="text-text3 text-sm text-center">
                Select a file on the left and click<br />"Generate Reviewer" to get started.
              </p>
            </Card>
          ) : (
            <Card className="min-h-[300px]">
              {/* Title row */}
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-bold text-text">{selected.title}</h2>
                  <p className="text-xs text-text3 mt-0.5">
                    {selected.keyConcepts?.length || 0} concepts ·{' '}
                    {selected.importantFacts?.length || 0} facts ·{' '}
                    {selected.examTips?.length || 0} tips
                  </p>
                </div>
                <div className="flex items-center gap-2">
                <Badge variant="blue">AI Generated</Badge>
                <Button size="sm" variant="ghost"
                  onClick={() => exportReviewerPDF(selected)}>
                  📄 Export PDF
                </Button>
              </div>
              </div>

              {/* Tab bar */}
              <div className="flex gap-1 bg-surface rounded-lg p-1 mb-4 overflow-x-auto no-scrollbar">
                {TABS.map((t, i) => (
                  <button
                    key={t.label}
                    onClick={() => setTab(i)}
                    className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5
                      rounded-md text-xs font-semibold transition-all whitespace-nowrap
                      ${tab === i
                        ? 'bg-bg2 text-text shadow-sm'
                        : 'text-text3 hover:text-text2'}`}
                  >
                    <span>{t.icon}</span>
                    <span className="hidden sm:inline">{t.label}</span>
                  </button>
                ))}
              </div>

              {/* Tab content */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={tab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className="overflow-y-auto max-h-[420px] pr-1"
                >
                  {renderTabContent()}
                </motion.div>
              </AnimatePresence>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
// PDF export added at bottom — see exportReviewerPDF import above
