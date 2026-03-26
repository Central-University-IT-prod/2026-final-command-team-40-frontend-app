import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../store/useGameStore'

const colors = {
  success: 'bg-dark text-white',
  error: 'bg-dark text-primary',
  info: 'bg-dark text-white',
}

export default function ToastStack() {
  const { toasts, removeToast } = useGameStore()

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-sm">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 60, scale: 0.9 }}
            onClick={() => removeToast(toast.id)}
            className={`px-4 py-3 rounded-xl text-sm font-medium shadow-lg shadow-black/10 cursor-pointer backdrop-blur-sm ${colors[toast.type]}`}
          >
            {toast.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
