import { motion } from 'framer-motion'

interface Props {
  current: number
  goal: number
  label: string
}

export default function SavingsProgress({ current = 0, goal = 1, label }: Props) {
  const pct = Math.min((current / goal) * 100, 100)

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm font-medium text-text">{label}</span>
        <span className="text-[11px] text-gray-400">{pct.toFixed(0)}%</span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden mb-1">
        <motion.div
          className="h-full bg-primary rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
      <div className="text-[11px] text-gray-400">
        {current.toLocaleString('ru-RU')} / {goal.toLocaleString('ru-RU')} ₽
      </div>
    </div>
  )
}
