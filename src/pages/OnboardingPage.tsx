import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { submitOnboarding, getOnboardingQuestions, getLevelByIndex } from '../api/finindex'
import type { OnboardingQuestion } from '../api/finindex'
import type { UserResponse } from '../api/auth'
import { useAuth } from '../context/AuthContext'
import { useGameStore, scorePercent } from '../store/useGameStore'
import Logo from '../components/Logo'
import Button from '../components/Button'

export default function OnboardingPage() {
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const { setOnboarded } = useGameStore()
  const [questions, setQuestions] = useState<OnboardingQuestion[]>([])
  const [questionsLoading, setQuestionsLoading] = useState(true)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [answerIndices, setAnswerIndices] = useState<number[]>([])
  const [result, setResult] = useState<UserResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [transitioning, setTransitioning] = useState(false)
  const [showPlan, setShowPlan] = useState(false)

  useEffect(() => {
    getOnboardingQuestions()
      .then(setQuestions)
      .catch(() => {})
      .finally(() => setQuestionsLoading(false))
  }, [])

  const totalQ = questions.length
  const isResult = currentIdx >= totalQ && totalQ > 0
  const currentQ = !isResult ? questions[currentIdx] : null

  const handleAnswer = async (optionIndex: number) => {
    if (transitioning || loading) return
    const updated = [...answerIndices, optionIndex]
    setAnswerIndices(updated)

    if (currentIdx < totalQ - 1) {
      setTransitioning(true)
      setCurrentIdx((i) => i + 1)
    } else {
      setLoading(true)
      setTransitioning(true)
      try {
        const { data } = await submitOnboarding(updated)
        setResult(data)
        setCurrentIdx(totalQ) // move to result
        await refreshUser()
      } catch { /* ignore */ }
      finally { setLoading(false); setTransitioning(false) }
    }
  }

  const stepIndex = Math.min(currentIdx + 1, totalQ)
  const level = result ? getLevelByIndex(result.experience) : null
  const nextLevel = level ? (level.number < 4 ? level.number + 1 : 4) : 2
  const targetFi = result ? result.experience + 60 : 200

  return (
    <div className="min-h-[100dvh] bg-[#F5F5F5] flex items-center justify-center p-4 pb-[env(safe-area-inset-bottom)]">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-lg relative z-10">
        <Logo className="justify-center mb-6 sm:mb-8" />

        {questionsLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm text-center">
            <p className="text-gray-400 text-sm">Не удалось загрузить вопросы</p>
            <Button className="mt-4" onClick={() => window.location.reload()}>Попробовать снова</Button>
          </div>
        ) : (
        <AnimatePresence mode="wait">
          {/* Questions */}
          {currentQ && (
            <motion.div
              key={currentIdx}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              onAnimationComplete={() => setTransitioning(false)}
              className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm"
            >
              {/* Progress */}
              <div className="flex items-center gap-2 mb-5 sm:mb-6">
                <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${(stepIndex / totalQ) * 100}%` }}
                  />
                </div>
                <span className="text-xs text-gray-400">{stepIndex}/{totalQ}</span>
              </div>

              <h2 className="text-xs text-gray-400 uppercase tracking-wider mb-2">Финансовый Чекап</h2>
              <h1 className="text-lg sm:text-xl font-bold text-dark mb-5 sm:mb-6 leading-snug">
                {currentQ.question}
              </h1>

              <div className="flex flex-col gap-3">
                {currentQ.options.map((label, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleAnswer(idx)}
                    disabled={loading || transitioning}
                    className="text-left px-5 py-4 min-h-[56px] rounded-2xl border-2 border-gray-200 text-text font-medium
                      hover:border-primary hover:bg-primary/5 active:bg-primary/10 transition-all cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Result / Plan steps */}
          {isResult && result && level && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm text-center"
            >
              {/* Progress bar for the last 2 screens */}
              <div className="flex items-center gap-2 mb-5 sm:mb-6 justify-center">
                <div className="flex w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: !showPlan ? '50%' : '100%' }}
                  />
                </div>
              </div>

              <AnimatePresence mode="wait">
                {!showPlan ? (
                  <motion.div
                    key="results-step"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.2 }}
                  >
                    <h2 className="text-xs text-gray-400 uppercase tracking-wider mb-4">Результат чекапа</h2>

                    <div className="mb-4">
                      <div className="text-5xl sm:text-6xl font-bold text-dark">{result.experience}</div>
                      <div className="text-sm text-gray-400 mt-1">FinIndex</div>
                    </div>

                    <div className="inline-flex items-center gap-2 bg-gray-100 rounded-full px-4 py-2 mb-4">
                      <span className="text-sm font-semibold text-dark">Уровень {level.number}:</span>
                      <span className="text-sm text-gray-500">{level.title}</span>
                    </div>

                    <p className="text-gray-400 text-sm leading-relaxed mb-6 max-w-sm mx-auto">
                      {level.number === 1 && 'Начинаем с нуля - давай разберёмся, куда уходят твои деньги.'}
                      {level.number === 2 && 'Тебе не нужно сейчас лезть в акции - давай сначала научим твои деньги не утекать сквозь пальцы.'}
                      {level.number === 3 && 'У тебя хорошая база! Пора разобраться, как заставить деньги работать на тебя.'}
                      {level.number === 4 && 'Впечатляет! Ты готов к реальным инвестициям и первой прибыли.'}
                    </p>

                    <div className="flex flex-col gap-3 mb-6 sm:mb-8 max-w-xs mx-auto">
                      <BarRow label="Дисциплина" value={result.discipline_score} discipline={result.discipline_score} knowledge={result.knowledge_score} capital={result.capital_score} opacity={1} />
                      <BarRow label="Знания" value={result.knowledge_score} discipline={result.discipline_score} knowledge={result.knowledge_score} capital={result.capital_score} opacity={0.7} />
                      <BarRow label="Капитал" value={result.capital_score} discipline={result.discipline_score} knowledge={result.knowledge_score} capital={result.capital_score} opacity={0.5} />
                    </div>

                    <Button className="min-h-[56px]" onClick={() => setShowPlan(true)}>Далее</Button>
                  </motion.div>
                ) : (
                  <motion.div
                    key="plan-step"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <h1 className="text-lg sm:text-xl font-bold text-dark mb-2">Твой путь к Уровню {nextLevel}</h1>
                    <p className="text-gray-400 text-sm leading-relaxed mb-5 sm:mb-6 max-w-sm mx-auto">
                      Закрой эти 3 задачи, чтобы укрепить {level.title} и поднять Индекс до {targetFi}
                    </p>

                    <div className="bg-[#F5F5F5] rounded-2xl p-4 mb-6 sm:mb-8 text-left">
                      <div className="flex flex-col gap-3">
                        {[
                          { day: '01', task: 'Запиши все траты за день' },
                          { day: '02', task: 'Найди одну трату, без которой можно обойтись' },
                          { day: '03', task: 'Отложи сэкономленное в копилку' },
                        ].map((item, i) => (
                          <div key={i} className="flex items-center gap-3">
                            <div className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-primary text-dark text-xs font-bold flex items-center justify-center shrink-0">
                              {item.day}
                            </div>
                            <span className="text-sm text-text font-medium">{item.task}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Button className="min-h-[56px]" onClick={() => {
                      if (result) setOnboarded(result.experience, result.discipline_score, result.knowledge_score, result.capital_score)
                      navigate('/app')
                    }}>
                      Начать путь
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
        )}
      </div>
    </div>
  )
}

function BarRow({ label, value, discipline, knowledge, capital, opacity }: { label: string; value: number; discipline: number; knowledge: number; capital: number; opacity: number }) {
  const pct = scorePercent(value, discipline, knowledge, capital)
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-400 w-20 text-left">{label}</span>
      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: '#FFDD2D', opacity }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
        />
      </div>
      <span className="text-xs font-semibold text-dark w-8 text-right">{value}</span>
    </div>
  )
}
