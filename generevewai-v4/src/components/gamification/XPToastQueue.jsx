import { AnimatePresence, motion } from 'framer-motion'
import { useUIStore } from '../../store/uiStore'

export default function XPToastQueue() {
  const { xpToasts } = useUIStore()
  return (
    <div className="fixed bottom-6 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {xpToasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, x: 80, scale: 0.8 }}
            animate={{ opacity: 1, x: 0,  scale: 1   }}
            exit={   { opacity: 0, x: 80, scale: 0.8 }}
            className="flex items-center gap-3 bg-surface border border-primary/40
              rounded-xl px-4 py-2.5 shadow-xl"
          >
            <motion.span
              animate={{ rotate: [0, -15, 15, 0] }}
              transition={{ duration: 0.5 }}
              className="text-xl"
            >⚡</motion.span>
            <div>
              {t.amount > 0 && (
                <p className="text-sm font-bold text-primary2">+{t.amount} XP</p>
              )}
              <p className="text-xs text-text2">{t.reason}</p>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
