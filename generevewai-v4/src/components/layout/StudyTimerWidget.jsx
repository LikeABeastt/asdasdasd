import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStudySession } from '../../hooks/useStudySession'
import { useStudyStore }   from '../../store/studyStore'

function fmt(s) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
}

export default function StudyTimerWidget() {
  const { active, elapsedSec, start, pause, end, reset } = useStudySession()
  const [open, setOpen] = useState(false)
  const [ending, setEnding] = useState(false)

  const handleEnd = async () => {
    setEnding(true)
    await end()
    setEnding(false)
    setOpen(false)
  }

  return (
    <div className="fixed bottom-20 lg:bottom-6 left-4 z-40">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0,  scale: 1   }}
            exit={{   opacity: 0, y: 10,  scale: 0.9 }}
            className="mb-2 bg-bg2 border border-border rounded-2xl p-4 w-52 shadow-2xl"
          >
            <p className="text-xs font-bold text-text3 uppercase tracking-wide mb-2">
              Study Session
            </p>
            {/* Timer ring */}
            <div className="text-center mb-3">
              <p className={`text-3xl font-bold font-mono
                ${active ? 'text-primary2' : 'text-text3'}`}>
                {fmt(elapsedSec)}
              </p>
              <p className="text-xs text-text3 mt-0.5">
                {active ? 'In session' : 'Paused'}
              </p>
            </div>
            <div className="flex gap-2">
              {!active ? (
                <button onClick={start}
                  className="flex-1 py-2 rounded-lg text-xs font-bold
                    gradient-bg text-white transition-opacity hover:opacity-90">
                  ▶ {elapsedSec > 0 ? 'Resume' : 'Start'}
                </button>
              ) : (
                <button onClick={pause}
                  className="flex-1 py-2 rounded-lg text-xs font-bold
                    bg-surface border border-border text-text2
                    hover:bg-surface2 transition-colors">
                  ⏸ Pause
                </button>
              )}
              {elapsedSec > 0 && (
                <button
                  onClick={handleEnd}
                  disabled={ending}
                  className="flex-1 py-2 rounded-lg text-xs font-bold
                    bg-green/10 border border-green/30 text-green2
                    hover:bg-green/20 transition-colors disabled:opacity-50">
                  {ending ? '…' : '✓ End'}
                </button>
              )}
            </div>
            {elapsedSec > 0 && !active && (
              <button onClick={reset}
                className="w-full mt-2 text-xs text-text3 hover:text-red
                  transition-colors text-center">
                Reset
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toggle button */}
      <motion.button
        onClick={() => setOpen(o => !o)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className={`w-12 h-12 rounded-full shadow-lg flex items-center
          justify-center text-xl transition-all
          ${active
            ? 'gradient-bg text-white animate-pulse'
            : 'bg-bg2 border border-border text-text2 hover:border-primary'}`}
      >
        ⏱️
      </motion.button>
    </div>
  )
}
