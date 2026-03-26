import { motion } from 'framer-motion'
import { getLevelByIndex, type LevelInfo } from '../api/finindex'
import { scorePercent } from '../store/useGameStore'
import AnimatedCounter from './AnimatedCounter'

interface Props {
  finIndex: number
  discipline: number
  knowledge: number
  capital: number
}

export default function FinIndexGauge({ finIndex, discipline, knowledge, capital }: Props) {
  const level = getLevelByIndex(finIndex)
  const pct = Math.min((finIndex / 1000) * 100, 100)

  const radius = 52
  const circumference = Math.PI * radius
  const offset = circumference - (pct / 100) * circumference

  return (
    <div className="flex flex-col items-center">
      {/* Gauge */}
      <div className="relative w-32 h-[70px] mb-1">
        <svg viewBox="0 0 120 65" className="w-full h-full overflow-visible">
          <path d="M 8 60 A 52 52 0 0 1 112 60" fill="none" stroke="#EBEDF0" strokeWidth="8" strokeLinecap="round" />
          <motion.path
            d="M 8 60 A 52 52 0 0 1 112 60"
            fill="none"
            stroke="#FFDD2D"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-0">
          <AnimatedCounter value={finIndex} className="text-2xl font-bold text-dark leading-none" />
        </div>
      </div>

      <LevelBadge level={level} />

      <div className="w-full mt-3 flex flex-col gap-2">
        <BreakdownRow label="Дисциплина" value={discipline} discipline={discipline} knowledge={knowledge} capital={capital} opacity={1} />
        <BreakdownRow label="Знания" value={knowledge} discipline={discipline} knowledge={knowledge} capital={capital} opacity={0.7} />
        <BreakdownRow label="Капитал" value={capital} discipline={discipline} knowledge={knowledge} capital={capital} opacity={0.5} />
      </div>
    </div>
  )
}

function LevelBadge({ level }: { level: LevelInfo }) {
  return (
    <div className="text-center">
      <div className="text-[11px] text-gray-400">Ур. {level.number}: {level.title}</div>
    </div>
  )
}

function BreakdownRow({ label, value, discipline, knowledge, capital, opacity }: { label: string; value: number; discipline: number; knowledge: number; capital: number; opacity: number }) {
  const pct = scorePercent(value, discipline, knowledge, capital)
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] font-medium text-gray-500 w-[72px] shrink-0">{label}</span>
      <div className="flex-1 h-2.5 rounded-full overflow-hidden bg-[#F5F5F5]">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: '#FFDD2D', opacity }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
      <AnimatedCounter value={value} className="text-[11px] font-semibold text-dark w-8 text-right" />
    </div>
  )
}
