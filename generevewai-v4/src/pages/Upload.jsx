import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import {
  collection, addDoc, doc, updateDoc,
  increment, serverTimestamp
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuthStore } from '../store/authStore'
import { useXP } from '../hooks/useXP'
import { XP_AWARDS } from '../lib/xp'
import { extractFileText } from '../lib/ai'
import Card     from '../components/ui/Card'
import Button   from '../components/ui/Button'
import Badge    from '../components/ui/Badge'
import Progress from '../components/ui/Progress'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'

const ACCEPTED = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'text/plain': ['.txt'],
}
const TYPE_ICON  = { pdf: '📄', docx: '📝', pptx: '📊', txt: '📃' }
const TYPE_COLOR = { pdf: 'red', docx: 'blue', pptx: 'amber', txt: 'green' }

function getFileType(name) {
  const ext = name.split('.').pop().toLowerCase()
  return { pdf:'pdf', docx:'docx', doc:'docx', pptx:'pptx', ppt:'pptx', txt:'txt' }[ext] || 'txt'
}

export default function Upload() {
  const { user }    = useAuthStore()
  const { awardXP } = useXP()
  const navigate    = useNavigate()

  const [files,   setFiles]   = useState([])   // local queue
  const [genOpts, setGenOpts] = useState({
    reviewer: true, flashcards: true, quiz: true, mockExam: false,
  })

  const onDrop = useCallback((accepted) => {
    const newItems = accepted.map((f) => ({
      file:     f,
      id:       crypto.randomUUID(),
      name:     f.name,
      type:     getFileType(f.name),
      sizeKB:   Math.round(f.size / 1024),
      progress: 0,
      status:   'pending',   // pending | extracting | saving | done | error
      error:    '',
      docId:    null,
      wordCount: 0,
    }))
    setFiles((p) => [...p, ...newItems])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept:   ACCEPTED,
    maxSize:  10 * 1024 * 1024,  // 10 MB — Netlify Function payload limit
    multiple: true,
  })

  // ── Process one file: extract text → save to Firestore ─────────────────
  const processFile = async (item) => {
    const update = (patch) =>
      setFiles((p) => p.map((f) => (f.id === item.id ? { ...f, ...patch } : f)))

    try {
      // Step 1: extract text via Netlify Function
      update({ status: 'extracting', progress: 30 })
      const { text, wordCount } = await extractFileText(item.file)

      // Step 2: save to Firestore (Auth + Firestore only — no Storage)
      update({ status: 'saving', progress: 70 })
      const docRef = await addDoc(collection(db, 'files'), {
        userId:          user.uid,
        fileName:        item.name,
        fileType:        item.type,
        fileSizeKB:      item.sizeKB,
        extractedText:   text,
        wordCount,
        processingStatus: 'done',
        uploadedAt:      serverTimestamp(),
      })

      // Step 3: increment analytics counter (1 write)
      await updateDoc(doc(db, 'analytics', user.uid), {
        filesUploaded: increment(1),
      })

      // Step 4: award XP
      await awardXP(XP_AWARDS.upload, 'File uploaded 📤')

      update({ status: 'done', progress: 100, docId: docRef.id, wordCount })
    } catch (err) {
      update({ status: 'error', error: err.message, progress: 0 })
    }
  }

  const handleProcessAll = async () => {
    const pending = files.filter((f) => f.status === 'pending')
    for (const f of pending) await processFile(f)
  }

  const handleGoGenerate = () => {
    const readyIds = files.filter((f) => f.status === 'done').map((f) => f.docId)
    if (readyIds.length === 0) return
    navigate('/reviewer', { state: { fileIds: readyIds, genOpts } })
  }

  const remove   = (id) => setFiles((p) => p.filter((f) => f.id !== id))
  const hasPending = files.some((f) => f.status === 'pending')
  const hasDone    = files.some((f) => f.status === 'done')
  const hasWorking = files.some((f) => ['extracting','saving'].includes(f.status))

  const statusLabel = { pending:'Ready', extracting:'Extracting…', saving:'Saving…', done:'Done', error:'Error' }
  const statusColor = { pending:'gray', extracting:'blue', saving:'purple', done:'green', error:'red' }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-text">📤 Upload Study Files</h1>
        <p className="text-text3 text-sm mt-0.5">
          We extract the text and save it to Firestore — no Storage needed.
        </p>
      </div>

      <div className="grid md:grid-cols-5 gap-4">
        {/* ── Left: drop zone + file list ── */}
        <div className="md:col-span-3 space-y-3">
          <div
            {...getRootProps()}
            className={`relative border-2 border-dashed rounded-xl p-10 text-center
              cursor-pointer transition-all duration-200 select-none
              ${isDragActive
                ? 'border-primary bg-primary/8 scale-[1.01]'
                : 'border-border2 hover:border-primary hover:bg-primary/3'}`}
          >
            <input {...getInputProps()} />
            <motion.div
              animate={{ y: isDragActive ? -4 : 0 }}
              className="text-4xl mb-3"
            >📁</motion.div>
            <p className="text-sm font-semibold text-text mb-1">
              {isDragActive ? 'Drop files here…' : 'Drag & drop files, or click to browse'}
            </p>
            <p className="text-xs text-text3">PDF · DOCX · PPTX · TXT — max 10 MB each</p>
          </div>

          <AnimatePresence>
            {files.map((f) => (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex items-center gap-3 p-3 bg-surface border border-border
                  rounded-xl"
              >
                <span className="text-2xl flex-shrink-0">{TYPE_ICON[f.type]}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text truncate">{f.name}</p>
                  <p className="text-xs text-text3">
                    {f.sizeKB} KB · {f.type.toUpperCase()}
                    {f.wordCount > 0 && ` · ${f.wordCount.toLocaleString()} words`}
                  </p>
                  {['extracting','saving'].includes(f.status) && (
                    <Progress
                      value={f.progress}
                      color="blue"
                      height="h-1"
                      className="mt-1.5"
                    />
                  )}
                  {f.error && (
                    <p className="text-xs text-red mt-1">⚠ {f.error}</p>
                  )}
                </div>
                <Badge variant={statusColor[f.status]}>
                  {statusLabel[f.status]}
                </Badge>
                {f.status === 'pending' && (
                  <button
                    onClick={() => remove(f.id)}
                    className="text-text3 hover:text-red transition-colors ml-1 text-lg leading-none"
                  >×</button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {hasPending && (
            <Button
              className="w-full"
              loading={hasWorking}
              onClick={handleProcessAll}
            >
              {hasWorking ? 'Processing…' : `📤 Process ${files.filter(f=>f.status==='pending').length} File(s)`}
            </Button>
          )}
        </div>

        {/* ── Right: options + info ── */}
        <div className="md:col-span-2 space-y-3">
          <Card>
            <p className="text-sm font-bold text-text mb-3">🤖 Generate After Upload</p>
            <div className="space-y-2">
              {[
                { key: 'reviewer',   label: '📖 Smart Reviewer'  },
                { key: 'flashcards', label: '🃏 Flashcards'       },
                { key: 'quiz',       label: '❓ Practice Quiz'    },
                { key: 'mockExam',   label: '📝 Mock Exam'        },
              ].map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 p-2.5 bg-surface rounded-lg
                    cursor-pointer hover:bg-surface2 transition-colors select-none"
                >
                  <input
                    type="checkbox"
                    checked={genOpts[key]}
                    onChange={(e) => setGenOpts({ ...genOpts, [key]: e.target.checked })}
                    className="accent-primary w-4 h-4 flex-shrink-0"
                  />
                  <span className="text-sm font-medium text-text2">{label}</span>
                </label>
              ))}
            </div>
            {hasDone && (
              <Button className="w-full mt-3" onClick={handleGoGenerate}>
                ✨ Generate with AI →
              </Button>
            )}
          </Card>

          <Card>
            <p className="text-sm font-bold text-text mb-2">ℹ️ How It Works</p>
            <ol className="space-y-2">
              {[
                'Your file is sent to a secure server function',
                'Text is extracted (PDF/DOCX/PPTX supported)',
                'Extracted text is saved to Firestore',
                'AI reads the text to generate study materials',
                'Original file is NOT stored anywhere — text only',
              ].map((step, i) => (
                <li key={i} className="flex gap-2 text-xs text-text2">
                  <span className="text-primary2 font-bold font-mono flex-shrink-0">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <p className="text-sm font-bold text-text mb-1">📋 Free Plan Limits</p>
            <p className="text-xs text-text3 mb-2">10 AI generations per day</p>
            <div className="text-xs text-text2 space-y-1">
              <p>✓ Unlimited file uploads</p>
              <p>✓ All file types supported</p>
              <p>✓ Text stored in Firestore</p>
              <p>✓ No Firebase Storage needed</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
