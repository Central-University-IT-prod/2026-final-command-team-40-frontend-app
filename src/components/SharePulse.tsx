import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore, scorePercent } from '../store/useGameStore'
import Button from './Button'

interface Props {
  topic: string
}

export default function SharePulse({ topic }: Props) {
  const { finIndex, level, discipline, knowledge, capital } = useGameStore()
  const [showPreview, setShowPreview] = useState(false)
  const [shared, setShared] = useState(false)

  const postText = `Я прокачал ${level.title} до ${finIndex} FI. А какой рейтинг у тебя? #PulseStart #${topic.toLowerCase().replace(/\s/g, '_')}`

  const handleShare = () => {
    setShared(true)
    setTimeout(() => setShowPreview(false), 1500)
  }

  return (
    <>
      <Button
        variant="primary"
        className="text-[13px]! py-2! px-4! h-auto! w-auto!"
        onClick={() => setShowPreview(true)}
      >
        Поделиться результатом в Пульсе
      </Button>

      <AnimatePresence>
        {showPreview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            onClick={() => !shared && setShowPreview(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Achievement Card Preview */}
              <div className="bg-dark p-6 text-white">
                <div className="flex items-center gap-2 mb-5">
                  <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-xs font-bold text-dark">
                    PS
                  </div>
                  <span className="text-xs text-white/50 font-medium tracking-wide">PULSE START</span>
                </div>

                {/* Big FI number */}
                <div className="text-center mb-5">
                  <div className="text-5xl font-bold text-primary mb-1">{finIndex}</div>
                  <div className="text-xs text-white/30 tracking-wide">FININDEX</div>
                </div>

                {/* Level badge */}
                <div className="flex justify-center mb-5">
                  <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-4 py-1.5">
                    <span className="text-xs font-semibold text-primary">Ур. {level.number}</span>
                    <span className="text-xs text-white/60">{level.title}</span>
                  </div>
                </div>

                {/* Breakdown mini-bars — all yellow with opacity variation */}
                <div className="flex flex-col gap-2 mb-5">
                  <MiniBar label="Дисциплина" value={discipline} discipline={discipline} knowledge={knowledge} capital={capital} opacity={1} />
                  <MiniBar label="Знания" value={knowledge} discipline={discipline} knowledge={knowledge} capital={capital} opacity={0.7} />
                  <MiniBar label="Капитал" value={capital} discipline={discipline} knowledge={knowledge} capital={capital} opacity={0.5} />
                </div>

                <div className="text-center">
                  <p className="text-xs text-white/30 italic">
                    «{postText}»
                  </p>
                </div>
              </div>

              {/* Action area */}
              <div className="p-5">
                {shared ? (
                  <div className="text-center text-dark font-medium text-sm py-2">
                    Опубликовано в Пульсе
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <Button variant="ghost" className="flex-1!" onClick={() => setShowPreview(false)}>
                      Отмена
                    </Button>
                    <Button className="flex-1!" onClick={handleShare}>
                      Опубликовать
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function MiniBar({ label, value, discipline, knowledge, capital, opacity }: { label: string; value: number; discipline: number; knowledge: number; capital: number; opacity: number }) {
  const pct = scorePercent(value, discipline, knowledge, capital)
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-white/40 w-[72px] shrink-0">{label}</span>
      <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: '#FFDD2D', opacity }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
      <span className="text-[11px] text-white/40 w-6 text-right">{value}</span>
    </div>
  )
}
