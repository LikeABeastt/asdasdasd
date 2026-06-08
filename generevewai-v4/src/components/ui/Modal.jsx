import { motion, AnimatePresence } from 'framer-motion'

export default function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose} />
          <motion.div
            className={`relative w-full ${maxWidth} bg-bg2 border border-border
              rounded-2xl p-6 shadow-2xl z-10`}
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1,   y: 0,  opacity: 1 }}
            exit={   { scale: 0.9, y: 20, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          >
            {title && (
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-text">{title}</h3>
                <button onClick={onClose}
                  className="text-text3 hover:text-text transition-colors text-lg">
                  ✕
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
