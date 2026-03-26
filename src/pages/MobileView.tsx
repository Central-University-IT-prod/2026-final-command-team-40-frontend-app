import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { useAuth } from '../context/AuthContext'
import { useGameStore, scorePercent } from '../store/useGameStore'
import AnimatedCounter from '../components/AnimatedCounter'
import MiniChart from '../components/MiniChart'
import ToastStack from '../components/ToastStack'
import { getLevelByIndex, type LevelInfo } from '../api/finindex'
import { getFeed, consumePrefetch, createUgcPost, getMyPosts, deletePost, voteDifficulty, answerQuiz, addFavorite, removeFavorite, getMyFavorites, type FeedPost, type Post, type FavoriteItem } from '../api/feed'
import { topUpWallet } from '../api/wallet'
import { getDailyHistory, type DailyAssignment } from '../api/daily'
import { getLeaderboard, type LeaderboardUser } from '../api/users'
import { updatePersonalization, updateUsername, type PostTagEnum } from '../api/auth'
import FaqPage from '../components/FaqPage'
import { getAvatarUrl } from '../utils/avatar'
import { generateBoastText } from '../utils/boastTemplates'

declare global {
  interface Window {
    setActiveTabFromNative?: (tab: string) => void;
  }
}

// ─── Types ──────────────────────────────────────────────────
type FeedFilter = 'recommended' | 'level'

const FILTER_CHIPS: { key: FeedFilter; label: string }[] = [
  { key: 'recommended', label: 'Рекомендации' },
  { key: 'level', label: 'Мой уровень' }
]

// ═════════════════════════════════════════════════════════════
// MAIN
// ═════════════════════════════════════════════════════════════

export default function MobileView() {
  const navigate = useNavigate()
  const { user, needsOnboarding } = useAuth()
  const store = useGameStore()
  const [activeTab, setActiveTab] = useState('feed')

  const isApp = typeof navigator !== 'undefined' && navigator.userAgent.includes('PulseApp')

  useEffect(() => {
  if (isApp) {
      window.setActiveTabFromNative = (tab) => {
        if (['feed', 'leagues', 'profile'].includes(tab)) {
          setActiveTab(tab);
        }
      };
    }
    return () => {
      if (window.setActiveTabFromNative) {
        delete window.setActiveTabFromNative;
      }
    };
  }, [isApp]);

  useEffect(() => { store.init(user) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (needsOnboarding) navigate('/onboarding', { replace: true })
  }, [needsOnboarding, navigate])

  useEffect(() => {
    const context = activeTab === 'feed' ? 'home' : 'other'
    ;(window as any).__pulseFeedContext = context
    window.dispatchEvent(new CustomEvent('pulse-feed-context-change', { detail: { context } }))
  }, [activeTab])

  const [showCreatePost, setShowCreatePost] = useState(false)
  const [newPost, setNewPost] = useState<FeedPost | null>(null)
  const canPost = store.level.number >= 1
  const pendingBoast = useGameStore((s) => s.pendingBoast)

  // Auto-open create post sheet when "Похвастаться" is clicked
  useEffect(() => {
    if (pendingBoast && canPost) {
      setShowCreatePost(true)
    }
  }, [pendingBoast, canPost])

  if (!store.initialized || needsOnboarding) return null

  return (
    <div className="fixed inset-0 flex flex-col bg-[#F5F5F5] overflow-hidden select-none max-w-[480px] mx-auto">
      {/* ── Header ── */}
      <PremiumHeader
        userId={user?.id || ''}
        level={store.level}
        finIndex={store.finIndex}
      />

      {/* ── Content ── */}
      <main className="flex-1 overflow-hidden relative">
        <motion.div
          initial={false}
          animate={{ opacity: activeTab === 'feed' ? 1 : 0 }}
          transition={{ duration: 0.15 }}
          className={`absolute top-0 left-0 right-0 ${isApp ? 'bottom-[56px]' : 'bottom-0'} ${activeTab === 'feed' ? 'pointer-events-auto z-40' : 'pointer-events-none z-0'}`}
        >
          <SmartFeed newPost={newPost} />
        </motion.div>

        <motion.div
          initial={false}
          animate={{ opacity: activeTab === 'leagues' ? 1 : 0 }}
          transition={{ duration: 0.15 }}
          className={`absolute top-0 left-0 right-0 ${isApp ? 'bottom-[56px]' : 'bottom-0'} ${activeTab === 'leagues' ? 'pointer-events-auto z-10' : 'pointer-events-none z-0'}`}
        >
          <LeaguesScreen />
        </motion.div>

        <motion.div
          initial={false}
          animate={{ opacity: activeTab === 'profile' ? 1 : 0 }}
          transition={{ duration: 0.15 }}
          className={`absolute top-0 left-0 right-0 ${isApp ? 'bottom-[56px]' : 'bottom-0'} ${activeTab === 'profile' ? 'pointer-events-auto z-10' : 'pointer-events-none z-0'}`}
        >
          <ProfileScreen />
        </motion.div>

        <motion.div
          initial={false}
          animate={{ opacity: activeTab === 'faq' ? 1 : 0 }}
          transition={{ duration: 0.15 }}
          className={`absolute top-0 left-0 right-0 ${isApp ? 'bottom-[56px]' : 'bottom-0'} overflow-y-auto ${activeTab === 'faq' ? 'pointer-events-auto z-10' : 'pointer-events-none z-0'}`}
        >
          <FaqPage />
        </motion.div>

      </main>

      {/* ── Bottom Nav ── */}
      {!isApp && (
        <nav className="flex items-center justify-around h-[52px] bg-white border-t border-gray-200/50 shrink-0 z-30 pb-[env(safe-area-inset-bottom)]">
          <NavBtn icon={<FeedIcon />} label="Лента" active={activeTab === 'feed'} onClick={() => setActiveTab('feed')} />
          <NavBtn icon={<LeagueIcon />} label="Лиги" active={activeTab === 'leagues'} onClick={() => setActiveTab('leagues')} />
          <NavBtn icon={<ProfileIcon />} label="Профиль" active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} />
          <NavBtn icon={<FaqIcon />} label="FAQ" active={activeTab === 'faq'} onClick={() => setActiveTab('faq')} />
        </nav>
      )}

      {/* FAB — create post */}
      {canPost && activeTab === 'feed' && !showCreatePost && (
        <button
          onClick={() => setShowCreatePost(true)}
          className="absolute bottom-20 right-5 w-12 h-12 rounded-full bg-primary text-dark shadow-lg flex items-center justify-center z-40 active:scale-95 transition-transform"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
          </svg>
        </button>
      )}

      {/* Create post bottom sheet */}
      <CreatePostSheet open={showCreatePost} onClose={() => setShowCreatePost(false)} onCreated={(item) => setNewPost(item)} />

      <ToastStack />
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// CREATE POST SHEET
// ═══════════════════════════════════════════════════════════════

function CreatePostSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (item: FeedPost) => void }) {
  const { user } = useAuth()
  const { addToast, setPendingBoast } = useGameStore()
  const pendingBoast = useGameStore((s) => s.pendingBoast)
  const canCreateQuiz = useGameStore((s) => s.level.number >= 3)
  const [topic, setTopic] = useState('')
  const [content, setContent] = useState('')
  const [isQuiz, setIsQuiz] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [correctId, setCorrectId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [kbOffset, setKbOffset] = useState(0)
  const formScrollRef = useRef<HTMLDivElement | null>(null)

  const ensureFieldVisible = useCallback((target: EventTarget | null) => {
    if (!(target instanceof HTMLElement)) return
    window.setTimeout(() => {
      target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' })
    }, 80)
  }, [])

  // Track virtual keyboard via visualViewport
  useEffect(() => {
    if (!open) { setKbOffset(0); return }
    const vv = window.visualViewport
    if (!vv) return
    const onResize = () => {
      const offset = window.innerHeight - vv.height - vv.offsetTop
      setKbOffset(Math.max(0, offset))
    }
    vv.addEventListener('resize', onResize)
    vv.addEventListener('scroll', onResize)
    return () => {
      vv.removeEventListener('resize', onResize)
      vv.removeEventListener('scroll', onResize)
    }
  }, [open])

  // Auto-fill from "Похвастаться" button
  useEffect(() => {
    if (pendingBoast) {
      setIsQuiz(false)
      setTopic('Копилка')
      setContent(pendingBoast)
      setPendingBoast(null)
    }
  }, [pendingBoast, setPendingBoast])

  const resetForm = () => {
    setTopic(''); setContent(''); setIsQuiz(false)
    setPollQuestion(''); setPollOptions(['', '']); setCorrectId(null)
  }

  const handleSubmit = async () => {
    if (!topic.trim()) return
    if (!isQuiz && !content.trim()) return
    if (isQuiz) {
      const hasTwoAnswers = pollOptions.length >= 2 && pollOptions.slice(0, 2).every((o) => o.trim())
      const hasAllFilled = pollOptions.every((o) => o.trim())
      if (!pollQuestion.trim() || !hasTwoAnswers || !hasAllFilled || correctId === null) {
        addToast('Для квиза нужны вопрос и минимум 2 ответа', 'error'); return
      }
    }
    setSubmitting(true)
    try {
      const grade = useGameStore.getState().level.level
      const post = await createUgcPost({
        topic: topic.trim(),
        content: content.trim(),
        type: isQuiz ? 'ugc_quiz' : 'ugc',
        grade,
        tags: user?.personalization ?? [],
        poll_data: isQuiz ? {
          question: pollQuestion.trim(),
          options: pollOptions.map((opt, id) => ({ id, text: opt.trim() })),
          correct_id: correctId!,
        } : null,
      })
      onCreated(post)
      resetForm()
      onClose()
      addToast('Пост опубликован!', 'success')
    } catch {
      addToast('Не удалось опубликовать пост', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex flex-col justify-end max-w-[480px] mx-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="relative z-10 bg-white rounded-t-[28px] shadow-[0_-4px_40px_rgba(0,0,0,0.08)] max-h-[90dvh] flex flex-col transition-[margin-bottom] duration-100"
            style={{ marginBottom: kbOffset > 0 ? kbOffset : undefined }}
          >
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-9 h-[4px] rounded-full bg-gray-200/80" />
            </div>
            <div
              ref={formScrollRef}
              onFocusCapture={(e) => ensureFieldVisible(e.target)}
              className="px-5 pb-8 pt-2 overflow-y-auto flex-1 min-h-0"
              style={{ paddingBottom: kbOffset > 0 ? kbOffset + 24 : undefined }}
            >
              <div className="flex items-center gap-3 mb-4">
                <img src={getAvatarUrl(user?.id || '', 36)} alt="" className="w-9 h-9 rounded-full" />
                <span className="text-[14px] font-semibold text-dark">{user?.username || 'Вы'}</span>
              </div>
              {/* Post / Quiz toggle */}
              <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-1">
                <button
                  type="button"
                  onClick={() => setIsQuiz(false)}
                  className={`flex-1 py-1.5 text-[13px] font-medium rounded-lg transition-all ${!isQuiz ? 'bg-white text-dark shadow-sm' : 'text-gray-400'}`}
                >
                  Пост
                </button>
                <button
                  type="button"
                  onClick={() => { if (!canCreateQuiz) return; setIsQuiz(true); if (correctId === null) setCorrectId(0) }}
                  disabled={!canCreateQuiz}
                  className={`flex-1 py-1.5 text-[13px] font-medium rounded-lg transition-all ${canCreateQuiz ? '' : 'opacity-50'} ${isQuiz ? 'bg-white text-dark shadow-sm' : 'text-gray-400'}`}
                >
                  Квиз {!canCreateQuiz && '🔒'}
                </button>
              </div>
              {!canCreateQuiz && (
                <p className="text-[11px] text-gray-400 mb-2 px-1">Создание квизов доступно с уровня Мидл (360+ FI)</p>
              )}

              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Тема"
                className="w-full text-[18px] font-bold text-dark placeholder:text-gray-300 outline-none mb-3"
                maxLength={100}
                autoFocus
              />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={isQuiz ? 'Контекст к вопросу (необязательно)' : 'Что нового узнали? Чем хотите поделиться?'}
                className="w-full text-[14px] text-gray-600 placeholder:text-gray-300 outline-none resize-none leading-relaxed"
                rows={isQuiz ? 2 : 4}
                maxLength={1000}
              />

              {/* Quiz fields */}
              {isQuiz && (
                <div className="bg-gray-50 rounded-xl p-3 mt-2 flex flex-col gap-2">
                  <input
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="Вопрос"
                    className="w-full text-[13px] font-semibold text-dark placeholder:text-gray-300 outline-none bg-transparent"
                    maxLength={200}
                  />
                  <div className="flex flex-col gap-1.5">
                    {pollOptions.map((opt, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCorrectId(i)}
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[13px] font-semibold transition-all ${
                            correctId === i
                              ? 'bg-primary text-dark border-primary'
                              : 'bg-white text-gray-400 border-gray-200'
                          }`}
                          aria-label={correctId === i ? 'Верный ответ' : 'Сделать ответ верным'}
                          aria-pressed={correctId === i}
                        >
                          {correctId === i ? '✓' : ''}
                        </button>
                        <input
                          value={opt}
                          onChange={(e) => {
                            const next = [...pollOptions]
                            next[i] = e.target.value
                            setPollOptions(next)
                          }}
                          placeholder={`Вариант ${i + 1}`}
                          className="flex-1 text-[13px] text-gray-600 placeholder:text-gray-300 outline-none bg-white rounded-lg px-2.5 py-1.5 border border-gray-200"
                        />
                        {pollOptions.length > 2 && (
                          <button type="button" onClick={() => {
                            setPollOptions(pollOptions.filter((_, j) => j !== i))
                            if (correctId === i) setCorrectId(null)
                            else if (correctId !== null && i < correctId) setCorrectId(correctId - 1)
                          }} className="text-[11px] text-gray-400 active:text-gray-600">
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                    {pollOptions.length < 4 && (
                      <button type="button" onClick={() => setPollOptions([...pollOptions, ''])} className="text-[11px] text-gray-400 active:text-gray-600 self-start">
                        + Вариант
                      </button>
                    )}
                    <p className="text-[11px] text-gray-400">Выберите один верный ответ</p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                <button
                  onClick={() => { onClose(); resetForm() }}
                  className="text-[13px] text-gray-400 active:text-dark transition-colors"
                >
                  Отмена
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={submitting || !topic.trim() || (!isQuiz && !content.trim()) || (isQuiz && (!pollQuestion.trim() || pollOptions.slice(0, 2).some((o) => !o.trim()) || correctId === null))}
                  className="px-6 py-2.5 rounded-xl bg-primary text-dark text-[13px] font-bold active:brightness-95 transition-all disabled:opacity-40"
                >
                  {submitting ? 'Отправка...' : 'Опубликовать'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ═════════════════════════════════════════════════════════════
// PREMIUM HEADER
// ═════════════════════════════════════════════════════════════

function PremiumHeader({ userId, level, finIndex }: { userId: string; level: LevelInfo; finIndex: number }) {
  const progressInLevel = (finIndex - level.minIndex) / (level.maxIndex - level.minIndex + 1)
  const pct = Math.min(Math.max(progressInLevel, 0), 1)

  const size = 44
  const stroke = 2.5
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - pct * circumference

  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg shrink-0">
      <div className="flex items-center justify-between px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="relative" style={{ width: size, height: size }}>
            <svg className="absolute inset-0" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#F0F0F0" strokeWidth={stroke} />
              <motion.circle
                cx={size / 2} cy={size / 2} r={radius}
                fill="none" stroke="#FFDD2D" strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 1, ease: 'easeOut' }}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            </svg>
            <img src={getAvatarUrl(userId, 38)} alt="" className="absolute inset-[3px] rounded-full" />
          </div>
          <div className="leading-tight">
            <div className="text-[14px] font-bold text-gray-900">Уровень {level.number}</div>
            <div className="text-[11px] text-gray-400 font-medium">{level.title}</div>
          </div>
        </div>
        <div className="flex items-baseline gap-1">
          <AnimatedCounter value={finIndex} className="text-[22px] font-bold text-gray-900 tracking-tight" />
          <span className="text-[11px] text-gray-400 font-semibold">FI</span>
        </div>
      </div>
    </header>
  )
}

// ═════════════════════════════════════════════════════════════
// DAILY INLINE CARD + BOTTOM SHEET
// ═════════════════════════════════════════════════════════════

function DailyInlineCard() {
  const { dailyAssignment, completedToday, answerDaily, markDailyCompleted, addToast } = useGameStore()
  const [open, setOpen] = useState(false)
  const [selectedOptionId, setSelectedOptionId] = useState<number | null>(null)
  const [phase, setPhase] = useState<'question' | 'result'>('question')
  const [answerResult, setAnswerResult] = useState<{ explanation: string; rewardFi: number; isCorrect: boolean } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const assignment = dailyAssignment
  const card = assignment?.card

  if (!card || completedToday || !assignment || assignment.status !== 'pending') return null

  const meta = card.type === 'challenge'
    ? { label: 'Челлендж дня' }
    : { label: 'Вопрос дня' }

  const handleAnswer = async (optionId: number) => {
    if (submitting) return
    setSelectedOptionId(optionId)
    setSubmitting(true)
    try {
      const res = await answerDaily(optionId)
      if (navigator.vibrate) navigator.vibrate(res.is_correct ? 50 : [30, 50, 30])
      setAnswerResult({
        explanation: res.explanation,
        rewardFi: res.reward_experience,
        isCorrect: res.is_correct !== false,
      })
      setPhase('result')
    } catch (e) {
      console.error('[daily] answer error', e)
      addToast('Ошибка при отправке ответа', 'error')
      setSelectedOptionId(null)
    } finally {
      setSubmitting(false)
    }
  }

  const handleChallengeAccept = async () => {
    if (submitting) return
    setSubmitting(true)
    try {
      const res = await answerDaily(0)
      if (navigator.vibrate) navigator.vibrate(50)
      setAnswerResult({ explanation: res.explanation, rewardFi: res.reward_experience, isCorrect: true })
      setPhase('result')
    } catch (e) {
      console.error('[daily] accept error', e)
      addToast('Ошибка при отправке', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = () => {
    if (answerResult) markDailyCompleted({
      is_correct: answerResult.isCorrect,
      explanation: answerResult.explanation,
      reward_experience: answerResult.rewardFi,
      reward_knowledge: answerResult.isCorrect ? card.reward_knowledge : 0,
      reward_discipline: answerResult.isCorrect ? card.reward_discipline : 0,
      reward_capital: answerResult.isCorrect ? card.reward_capital : 0,
    })
    setOpen(false)
    setPhase('question')
  }

  const handleBackdropClose = () => {
    if (phase === 'result') {
      handleClose()
      return
    }
    setOpen(false)
  }

  return (
    <>
      {/* ── Inline card in feed ── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="bg-white rounded-3xl p-5 border border-primary/30 relative overflow-hidden shadow-[0_0_20px_rgba(255,221,45,0.10),0_1px_3px_rgba(0,0,0,0.04)]"
      >
        <div className="absolute top-0 inset-x-0 h-[2px] bg-primary" />

        <div className="flex items-center justify-between mb-3 pt-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-dark bg-primary px-3 py-1 rounded-full">
            {meta.label}
          </span>
          <span className="text-[13px] text-gray-900 font-bold bg-primary/15 px-2.5 py-1 rounded-full">+{card.reward_capital + card.reward_discipline + card.reward_knowledge} FI</span>
        </div>

        <p className="text-[14px] font-semibold text-gray-900 leading-snug mb-1">{card.text}</p>
        {card.question && (
          <p className="text-[13px] text-gray-500 leading-relaxed mb-4">{card.question}</p>
        )}
        {!card.question && <div className="mb-4" />}

        <button
          onClick={() => setOpen(true)}
          className="w-full py-3.5 rounded-2xl text-[14px] font-bold bg-primary text-gray-900 active:scale-[0.98] active:brightness-95 transition-all"
        >
          {card.type === 'challenge' ? 'Принять челлендж' : 'Пройти квиз'}
        </button>
      </motion.div>

      {/* ── Bottom Sheet ── */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              className="fixed inset-0 z-[120]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.div
                className="absolute inset-0 bg-black/50"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={handleBackdropClose}
              />

              <div className="absolute inset-0 flex flex-col justify-end max-w-[480px] mx-auto pointer-events-none">
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 30, stiffness: 320 }}
                  className="relative z-10 bg-white rounded-t-[28px] max-h-[80vh] overflow-y-auto shadow-[0_-4px_40px_rgba(0,0,0,0.08)] pointer-events-auto"
                >
                  <div className="flex justify-center pt-3 pb-1">
                    <div className="w-9 h-[4px] rounded-full bg-gray-200/80" />
                  </div>

                  <AnimatePresence mode="wait">
                    {phase === 'question' ? (
                      <motion.div
                        key="question"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.2 }}
                        className="px-6 pb-8 pt-2"
                      >
                    <div className="flex items-center justify-between mb-5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-dark bg-primary px-3 py-1 rounded-full">
                        {meta.label}
                      </span>
                      {card.chart_data && <MiniChart data={card.chart_data} />}
                    </div>

                    <p className="text-[18px] font-semibold text-gray-900 leading-[1.5] mb-1">{card.text}</p>
                    {card.question && <p className="text-[14px] text-gray-500 leading-relaxed mb-1">{card.question}</p>}

                    {/* Options */}
                    {card.options && card.options.length > 0 && (
                      <div className="flex flex-col gap-2.5 mt-6">
                        {card.options.map((opt) => (
                          <motion.button
                            key={opt.id}
                            whileTap={{ scale: 0.97 }}
                            disabled={submitting}
                            onClick={() => handleAnswer(opt.id)}
                            className={`w-full px-5 py-4 rounded-2xl text-[14px] font-medium transition-colors text-left
                              ${selectedOptionId === opt.id
                                ? 'bg-primary text-gray-900 shadow-sm'
                                : 'bg-gray-50 text-gray-900 border border-gray-100'
                              } ${submitting ? 'opacity-60' : ''}`}
                          >
                            {opt.text}
                          </motion.button>
                        ))}
                      </div>
                    )}

                    {/* Challenge buttons */}
                    {card.type === 'challenge' && (
                      <div className="flex gap-2.5 mt-5">
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setOpen(false)}
                          className="flex-1 py-3.5 rounded-2xl text-[14px] font-medium bg-gray-50 text-gray-400 transition-colors border border-gray-100"
                        >
                          Позже
                        </motion.button>
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          disabled={submitting}
                          onClick={handleChallengeAccept}
                          className={`flex-[2] py-3.5 rounded-2xl text-[14px] font-bold bg-primary text-gray-900 active:brightness-95 transition-all ${submitting ? 'opacity-60' : ''}`}
                        >
                          Принять (+{card.reward_capital + card.reward_discipline + card.reward_knowledge} FI)
                        </motion.button>
                      </div>
                    )}
                      </motion.div>
                    ) : (
                      <motion.div
                        key="result"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.3 }}
                        className="px-6 pb-8 pt-4"
                      >
                    {/* Status badge */}
                    <motion.div
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', damping: 14, stiffness: 180, delay: 0.1 }}
                      className={`rounded-2xl p-4 mb-4 ${answerResult?.isCorrect ? 'bg-primary/10' : 'bg-gray-50'}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          answerResult?.isCorrect ? 'bg-primary' : 'bg-gray-200'
                        }`}>
                          {answerResult?.isCorrect ? (
                            <svg className="w-5 h-5 text-gray-900" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          ) : (
                            <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="text-[15px] font-bold text-gray-900">
                            {answerResult?.isCorrect ? 'Верно!' : 'Не совсем так'}
                          </p>
                          {answerResult?.isCorrect && (
                            <p className="text-[13px] font-semibold text-gray-500">+{answerResult.rewardFi} FI</p>
                          )}
                        </div>
                      </div>
                    </motion.div>

                    {/* Explanation */}
                    <div className="rounded-2xl bg-gray-50 p-4 mb-6">
                      <p className="text-[12px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Разбор</p>
                      <p className="text-[13px] leading-relaxed text-gray-600">
                        {answerResult?.explanation}
                      </p>
                    </div>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={handleClose}
                      className="w-full py-4 rounded-2xl text-[14px] font-bold bg-primary text-gray-900 active:brightness-95 transition-all"
                    >
                      Продолжить
                    </motion.button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}

// ═════════════════════════════════════════════════════════════
// COMPACT SAVINGS BAR (goal + top-up in one row)
// ═════════════════════════════════════════════════════════════

function MobileSavingsBar() {
  const { refreshUser } = useAuth()
  const { addToast, setPendingBoast } = useGameStore()
  const savings = useGameStore((s) => s.savings)
  const savingsGoal = useGameStore((s) => s.savingsGoal)
  const savingsLabel = useGameStore((s) => s.savingsLabel)
  const [expanded, setExpanded] = useState(false)
  const [amount, setAmount] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState<{ amount: number; fi: number } | null>(null)

  const pct = Math.min(((savings ?? 0) / (savingsGoal || 1)) * 100, 100)

  const handleTopUp = async () => {
    const num = parseInt(amount, 10)
    if (!num || num <= 0) return
    setSubmitting(true)
    try {
      const res = await topUpWallet(num)
      const fi = res.capital_score_reward ?? 0
      useGameStore.setState((s) => {
        const newFi = s.finIndex + fi
        return {
          savings: res.wallet != null ? res.wallet : s.savings + num,
          capital: s.capital + fi,
          finIndex: newFi,
          level: getLevelByIndex(newFi),
        }
      })
      setAmount('')
      setExpanded(false)
      setSuccess({ amount: num, fi })
      refreshUser()
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Не удалось пополнить'
      addToast(msg, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleBoast = () => {
    if (!success) return
    const text = generateBoastText(savingsLabel, success.amount, success.fi)
    setPendingBoast(text)
    setSuccess(null)
  }

  // Success state — compact with boast
  if (success) {
    return (
      <div className="bg-gradient-to-r from-[#FFFBEE] to-white rounded-2xl p-4 border border-[#FFEA80]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-bold text-dark">+{success.amount.toLocaleString('ru-RU')}₽ в копилку</div>
            <div className="text-[11px] text-gray-400">{savingsLabel}</div>
          </div>
          <button
            onClick={handleBoast}
            className="shrink-0 px-4 py-2 rounded-xl bg-primary text-dark text-[13px] font-bold active:scale-95 transition-transform"
          >
            Похвастаться
          </button>
        </div>
      </div>
    )
  }

  // Expanded — input form
  if (expanded) {
    return (
      <div className="bg-gradient-to-r from-[#FFFBEE] to-white rounded-2xl p-4 border border-[#FFEA80]">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider flex-1">{savingsLabel}</span>
          <span className="text-[13px] font-bold text-dark">{(savings ?? 0).toLocaleString('ru-RU')} / {savingsGoal.toLocaleString('ru-RU')}₽</span>
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Сумма ₽"
            className="flex-1 min-w-0 text-[13px] text-dark placeholder:text-gray-300 outline-none bg-white rounded-xl px-3 py-2 border border-gray-200"
            min={1}
            autoFocus
          />
          <button
            onClick={handleTopUp}
            disabled={submitting || !amount || parseInt(amount, 10) <= 0}
            className="shrink-0 px-5 py-2 rounded-xl bg-primary text-dark text-[13px] font-bold active:scale-95 transition-transform disabled:opacity-40"
          >
            {submitting ? '...' : 'Отложить'}
          </button>
        </div>
        <button
          onClick={() => { setExpanded(false); setAmount('') }}
          className="w-full text-center text-[11px] text-gray-400 mt-2 active:text-dark"
        >
          Отмена
        </button>
      </div>
    )
  }

  // Default — compact bar with progress + button
  return (
    <div
      onClick={() => setExpanded(true)}
      className="bg-gradient-to-r from-[#FFFBEE] to-white rounded-2xl p-4 border border-[#FFEA80] active:scale-[0.98] transition-transform cursor-pointer"
    >
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[13px] font-medium text-gray-600 truncate">{savingsLabel}</span>
            <span className="text-[11px] text-gray-400 shrink-0 ml-2">{pct.toFixed(0)}%</span>
          </div>
          <div className="h-1.5 bg-gray-200/60 rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <div className="text-[11px] text-gray-400 mt-1">
            {(savings ?? 0).toLocaleString('ru-RU')} / {savingsGoal.toLocaleString('ru-RU')}₽
          </div>
        </div>
        <button
          className="shrink-0 px-4 py-2 rounded-xl bg-primary text-dark text-[13px] font-bold active:scale-95 transition-transform"
          onClick={(e) => { e.stopPropagation(); setExpanded(true) }}
        >
          Пополнить
        </button>
      </div>
    </div>
  )
}

// ═════════════════════════════════════════════════════════════
// SMART FEED
// ═════════════════════════════════════════════════════════════

function SmartFeed({ newPost }: { newPost: FeedPost | null }) {
  const LOAD_AHEAD_PX = 200
  const userGrade = useGameStore((s) => s.level.level)
  const [filter, setFilter] = useState<FeedFilter>('recommended')
  const [feedItems, setFeedItems] = useState<FeedPost[]>([])
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set())
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const didInitRef = useRef(false)
  const loadingRef = useRef(false)
  const hasMoreRef = useRef(true)
  const retryAfterLoadRef = useRef(false)

  const isHomeContext = useCallback(() => {
    if (typeof window === 'undefined') return true
    return (window as any).__pulseFeedContext === 'home'
  }, [])

  // Insert newly created post at the top
  useEffect(() => {
    if (newPost) {
      setFeedItems((prev) => {
        if (prev.some((p) => p.id === newPost.id)) return prev
        return [newPost, ...prev]
      })
    }
  }, [newPost])

  // Load feed — backend automatically returns unread posts each call
  const loadMore = useCallback(async (isInitial = false) => {
    if (!isHomeContext()) return
    if (loadingRef.current || !hasMoreRef.current) return
    loadingRef.current = true
    setLoading(true)
    try {
      const prefetched = isInitial ? consumePrefetch() : null
      const items = prefetched ? await prefetched : await getFeed(10)
      if (items.length === 0) {
        const context = typeof window !== 'undefined' ? (window as any).__pulseFeedContext : 'home'
        if (context === 'home') {
          setHasMore(false)
          hasMoreRef.current = false
        }
      }
      setFeedItems((prev) => {
        const existingIds = new Set(prev.map((p) => p.id))
        const newItems = items.filter((item) => !existingIds.has(item.id))
        return [...prev, ...newItems]
      })
    } catch (e) {
      console.error('[feed] load error', e)
    } finally {
      loadingRef.current = false
      setLoading(false)
      setInitialLoading(false)

      const shouldRetry = retryAfterLoadRef.current
      retryAfterLoadRef.current = false
      if (!isHomeContext()) return

      const sentinel = sentinelRef.current
      if (!sentinel || !hasMoreRef.current) return

      const rootRect = scrollRef.current?.getBoundingClientRect()
      const viewportBottom = rootRect?.bottom ?? window.innerHeight
      const sentinelTop = sentinel.getBoundingClientRect().top

      if (shouldRetry || sentinelTop <= viewportBottom + LOAD_AHEAD_PX) {
        void loadMore()
      }
    }
  }, [isHomeContext])

  // Initial load (guard against StrictMode double-mount)
  useEffect(() => { // eslint-disable-line react-hooks/exhaustive-deps
    if (didInitRef.current) return
    didInitRef.current = true
    loadMore(true)
  }, [])

  // Infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return
        if (!isHomeContext()) return
        if (loadingRef.current) {
          retryAfterLoadRef.current = true
          return
        }
        loadMore()
      },
      { root: scrollRef.current, rootMargin: `${LOAD_AHEAD_PX}px` },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [isHomeContext, loadMore]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onFeedContextChange = (event: Event) => {
      const detail = (event as CustomEvent<{ context?: string }>).detail
      if (detail?.context !== 'home') {
        retryAfterLoadRef.current = false
        return
      }
      hasMoreRef.current = true
      setHasMore(true)
      void loadMore()
    }

    window.addEventListener('pulse-feed-context-change', onFeedContextChange as EventListener)
    return () => window.removeEventListener('pulse-feed-context-change', onFeedContextChange as EventListener)
  }, [loadMore])

  useEffect(() => {
    const root = scrollRef.current
    if (!root) return

    const onScroll = () => {
      if (!isHomeContext()) return
      const sentinel = sentinelRef.current
      if (!sentinel || !hasMoreRef.current) return

      const rootRect = root.getBoundingClientRect()
      const sentinelTop = sentinel.getBoundingClientRect().top

      if (sentinelTop <= rootRect.bottom + LOAD_AHEAD_PX) {
        if (loadingRef.current) {
          retryAfterLoadRef.current = true
          return
        }
        void loadMore()
      }
    }

    root.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    onScroll()

    return () => {
      root.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [isHomeContext, loadMore]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleHide = (id: string) => setHiddenIds((prev) => new Set(prev).add(id))

  const handlePostGradeUpdate = useCallback((postUserId: string, nextGrade: FeedPost['post']['grade']) => {
    setFeedItems((prev) => prev.map((item) => (
      item.id === postUserId
        ? { ...item, post: { ...item.post, grade: nextGrade } }
        : item
    )))
  }, [])

  const visibleItems = feedItems.filter((item) => {
    if (hiddenIds.has(item.id)) return false
    if (filter === 'level') {
      return item.post.grade === userGrade
    }
    return true
  })

  return (
    <div className="h-full overflow-y-auto" ref={scrollRef}>
      {/* Filter chips */}
      <div className="sticky top-0 z-10 bg-white/85 backdrop-blur-lg border-b border-gray-100/40">
        <div className="flex gap-2 px-5 py-2.5 overflow-x-auto scrollbar-hide">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.key}
              onClick={() => setFilter(chip.key)}
              className={`shrink-0 px-4 py-[7px] rounded-full text-[13px] font-semibold transition-all
                ${filter === chip.key
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'bg-gray-100/60 text-gray-400 active:bg-gray-100'
                }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Feed */}
      <div className="flex flex-col gap-4 p-4 pt-4">
        {/* Daily card inline */}
        <DailyInlineCard />

        {/* Compact savings bar */}
        <MobileSavingsBar />

        {/* Section heading */}
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Лента</h3>

        {initialLoading && (
          <div className="text-center py-16">
            <div className="inline-block w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          </div>
        )}

        {visibleItems.map((item, i) => (
          <UGCCard key={item.id} item={item} index={i} onHide={handleHide} onGradeUpdate={handlePostGradeUpdate} />
        ))}

        {!initialLoading && visibleItems.length === 0 && (
          <div className="text-center py-16">
            <p className="text-sm text-gray-400">Нет постов для этого фильтра</p>
          </div>
        )}

        {hasMore && <div ref={sentinelRef} className="h-1" />}

        {loading && !initialLoading && (
          <div className="text-center py-4">
            <div className="inline-block w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          </div>
        )}
      </div>
    </div>
  )
}

// ─── UGC Card ───────────────────────────────────────────────

const mobileGradeConfig: Record<string, { label: string; badge: string }> = {
  noob: { label: 'Новичок', badge: 'bg-gray-100 text-gray-600' },
  junior: { label: 'Джуниор', badge: 'bg-blue-50 text-blue-600' },
  middle: { label: 'Мидл', badge: 'bg-yellow-100 text-yellow-800' },
  senior: { label: 'Сеньор', badge: 'bg-gray-900 text-white' },
}

function UGCCard({ item, index, onGradeUpdate }: { item: FeedPost; index: number; onHide?: (id: string) => void; onGradeUpdate: (postUserId: string, nextGrade: FeedPost['post']['grade']) => void }) {
  const { applyBonus, addToast } = useGameStore()
  const [votedOptionId, setVotedOptionId] = useState<number | null>(null)
  const [diffVote, setDiffVote] = useState<number | null>(item.difficulty_vote ?? null)
  const [diffVoting, setDiffVoting] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [isClamped, setIsClamped] = useState(false)
  const [acceptedChallenge, setAcceptedChallenge] = useState(false)
  const [favId, setFavId] = useState<string | null>(null)
  const [favBusy, setFavBusy] = useState(false)

  const post = item.post

  const toggleFav = async () => {
    if (favBusy) return
    setFavBusy(true)
    try {
      if (favId) {
        await removeFavorite(favId)
        setFavId(null)
      } else {
        const res = await addFavorite(item.id)
        setFavId(res.id)
      }
    } catch {
      addToast(favId ? 'Не удалось убрать из избранного' : 'Не удалось добавить в избранное', 'error')
    } finally {
      setFavBusy(false)
    }
  }

  const grade = mobileGradeConfig[post.grade] || mobileGradeConfig.noob

  const typeConfig: Record<string, { label: string; badgeColor: string }> = {
    education:               { label: 'Обучение',    badgeColor: 'bg-blue-50 text-blue-700' },
    system_quiz:             { label: 'Квиз',         badgeColor: 'bg-purple-50 text-purple-700' },
    interaction_with_wallet: { label: 'Челлендж',     badgeColor: 'bg-[#FFDD2D] text-gray-900' },
    ugc:                     { label: 'Сообщество',   badgeColor: 'bg-gray-100 text-gray-600' },
    ugc_quiz:                { label: 'Квиз',         badgeColor: 'bg-blue-50 text-blue-600' },
  }
  const typeMeta = typeConfig[post.type] || typeConfig.ugc
  const isWallet = post.type === 'interaction_with_wallet'

  const handleDiffVote = async (vote: -1 | 1) => {
    if (diffVote !== null || diffVoting) return
    setDiffVoting(true)
    try {
      const res = await voteDifficulty(item.id, vote)
      setDiffVote(vote)
      const nextGrade = res.new_grade ?? res.now_grade
      if (nextGrade) onGradeUpdate(item.id, nextGrade)
    } catch {
      addToast('Не удалось проголосовать', 'error')
    } finally {
      setDiffVoting(false)
    }
  }

  const measureRef = (el: HTMLParagraphElement | null) => {
    if (el && !expanded) setIsClamped(el.scrollHeight > el.clientHeight + 2)
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.03 }}
      className={`rounded-3xl p-5 border relative overflow-hidden ${
        isWallet
          ? 'bg-gradient-to-br from-white to-[#FFFBEE] border-[#FFEA80]'
          : post.is_system_post
            ? 'bg-[#FFFDF5] border-primary/15'
            : 'bg-white border-gray-100/80'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          {post.is_system_post ? (
            <div className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-bold text-[14px] bg-primary text-dark">P</div>
          ) : (
            <img src={getAvatarUrl(post.author?.id || post.author_id || '', 40)} alt="" className="w-10 h-10 shrink-0 rounded-full object-cover" />
          )}
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[13px] font-semibold text-gray-900">{post.is_system_post ? 'Пульс.Старт' : (post.author?.username || 'Пользователь')}</span>
            </div>
            <div className="text-[11px] text-gray-300">
              {post.is_system_post && <span className="text-gray-400 mr-1">{post.topic} ·</span>}
              {new Date(post.created_at).toLocaleDateString('ru-RU')}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${typeMeta.badgeColor}`}>
            {typeMeta.label}
          </span>
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${grade.badge}`}>
            {grade.label}
          </span>
        </div>
      </div>

      {/* Topic heading */}
      {post.topic && (
        <h3 className="text-[14px] font-bold text-gray-900 mb-2.5">{post.topic}</h3>
      )}

      {/* Body — for system_quiz show content as hint after poll */}
      {post.type !== 'system_quiz' && (
        <>
          <p
            ref={measureRef}
            className={`text-[14px] text-gray-500 leading-relaxed whitespace-pre-line break-words ${!expanded ? 'line-clamp-4' : ''}`}
          >
            {post.content}
          </p>
          {isClamped && !expanded && (
            <button
              onClick={() => setExpanded(true)}
              className="text-[13px] text-gray-900 font-medium mt-1 active:opacity-60"
            >
              Показать полностью
            </button>
          )}
        </>
      )}

      {/* Poll */}
      {post.poll_data && post.poll_data.options && (
        <div className="mt-4">
          <p className="text-[13px] font-semibold text-gray-900 mb-3">{post.poll_data.question}</p>
          {votedOptionId === null ? (
            <div className="flex flex-col gap-2">
              {post.poll_data.options.map((opt) => (
                <motion.button
                  key={opt.id}
                  whileTap={{ scale: 0.98 }}
                  onClick={async () => {
                    setVotedOptionId(opt.id)
                    try {
                      const res = await answerQuiz(item.id, opt.id)
                      const fi = res.experience_reward
                      if (fi > 0) applyBonus({ knowledge: res.knowledge_score_reward, fi, toast: `+${fi} FI` })
                    } catch { /* ignore */ }
                  }}
                  className="w-full py-2.5 rounded-xl text-[14px] font-medium bg-gray-50 text-gray-900 border border-gray-100 active:bg-gray-100 transition-colors text-left px-3.5"
                >
                  {opt.text}
                </motion.button>
              ))}
            </div>
          ) : (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-2">
              {post.poll_data.options.map((opt) => {
                const isSelected = votedOptionId === opt.id
                const hasCorrect = post.poll_data!.correct_id !== null
                const isCorrect = hasCorrect && post.poll_data!.correct_id === opt.id

                let style: string
                let icon: React.ReactNode = null
                if (hasCorrect) {
                  if (isCorrect) {
                    style = 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    icon = (
                      <svg className="w-4 h-4 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )
                  } else if (isSelected) {
                    style = 'bg-red-50 border border-red-200 text-red-700'
                    icon = (
                      <svg className="w-4 h-4 text-red-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )
                  } else {
                    style = 'bg-gray-50 border border-gray-100 text-gray-500'
                  }
                } else {
                  style = isSelected
                    ? 'bg-primary/20 border border-primary/30 text-gray-900 font-semibold'
                    : 'bg-gray-50 border border-gray-100 text-gray-500'
                  if (isSelected) icon = <span className="text-xs text-gray-400 shrink-0">←</span>
                }

                return (
                  <div key={opt.id} className={`flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-xl text-[14px] font-medium transition-all duration-300 ${style}`}>
                    <span>{opt.text}</span>
                    {icon}
                  </div>
                )
              })}
              {!post.poll_data.correct_id && (
                <p className="text-[11px] text-gray-300 text-center mt-1">Твой голос учтён</p>
              )}
              {post.poll_data.correct_id !== null && votedOptionId !== post.poll_data.correct_id && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.3 }}
                  className="mt-2 px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-100"
                >
                  <p className="text-[13px] text-gray-500">
                    <span className="font-semibold text-gray-700">Правильный ответ: </span>
                    {post.poll_data.options.find(o => o.id === post.poll_data!.correct_id)?.text}
                  </p>
                </motion.div>
              )}
            </motion.div>
          )}
        </div>
      )}

      {/* system_quiz: content as small hint */}
      {post.type === 'system_quiz' && post.content && (
        <p className="text-[13px] text-gray-400 leading-relaxed mt-2 mb-2">{post.content}</p>
      )}

      {/* Wallet challenge action */}
      {isWallet && !post.poll_data && (
        !acceptedChallenge ? (
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setAcceptedChallenge(true)
              applyBonus({ capital: 500, fi: post.reward_experience, toast: `+${post.reward_experience} FI` })
            }}
            className="w-full py-3 mt-4 rounded-2xl bg-gray-900 text-primary text-[14px] font-bold transition-colors"
          >
            Принять челлендж (+{post.reward_experience} FI)
          </motion.button>
        ) : (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full py-3 mt-4 rounded-2xl bg-green-50 text-green-600 text-[14px] font-semibold text-center border border-green-100"
          >
            Принято
          </motion.div>
        )
      )}

      {/* Footer: difficulty + bookmark (hidden for wallet challenges) */}
      {!isWallet && (
        <div className="flex items-center mt-4 pt-3.5 border-t border-gray-100/60 gap-2">
          <span className="text-[10px] text-gray-300 mr-auto leading-tight">Влияет на грейд поста</span>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              {diffVote !== null ? (
                <span className="text-[11px] text-gray-300">
                  {diffVote === -1 ? 'Вы: сложно' : 'Вы: легко'}
                </span>
              ) : (
                <>
                  <button
                    onClick={() => handleDiffVote(-1)}
                    disabled={diffVoting}
                    className="text-gray-300 rounded-full px-3 py-1.5 text-[11px] font-medium active:text-gray-500 active:bg-gray-50 transition-colors disabled:opacity-40"
                  >
                    Сложно
                  </button>
                  <div className="w-px h-3 bg-gray-100" />
                  <button
                    onClick={() => handleDiffVote(1)}
                    disabled={diffVoting}
                    className="text-gray-300 rounded-full px-3 py-1.5 text-[11px] font-medium active:text-gray-500 active:bg-gray-50 transition-colors disabled:opacity-40"
                  >
                    Легко
                  </button>
                </>
              )}
            </div>
            <button
              onClick={toggleFav}
              disabled={favBusy}
              className={`p-1.5 rounded-lg transition-colors disabled:opacity-40 ${
                favId ? 'text-primary' : 'text-gray-300 active:text-gray-400'
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill={favId ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </motion.div>
  )
}


// ═════════════════════════════════════════════════════════════
// LEAGUES
// ═════════════════════════════════════════════════════════════

function LeaguesScreen() {
  const store = useGameStore()
  const { user } = useAuth()
  const levelBadge = { label: store.level.title, cls: 'bg-gray-100 text-gray-600' }
  const pct = Math.min((store.finIndex - store.level.minIndex) / (store.level.maxIndex - store.level.minIndex + 1), 1)

  // Ring SVG params
  const ringSize = 80
  const ringStroke = 4
  const ringR = (ringSize - ringStroke) / 2
  const ringC = 2 * Math.PI * ringR
  const ringOffset = ringC - pct * ringC

  const [leaders, setLeaders] = useState<LeaderboardUser[]>([])
  const [leadersLoading, setLeadersLoading] = useState(true)

  useEffect(() => {
    getLeaderboard(50)
      .then(setLeaders)
      .catch((e) => console.error('[leagues] load error', e))
      .finally(() => setLeadersLoading(false))
  }, [])

  const userRank = leaders.findIndex((l) => l.id === user?.id)

  return (
    <div className="h-full overflow-y-auto p-4">
      {/* Compact profile card */}
      <div className="bg-white rounded-3xl p-4 border border-gray-100/80 mb-3">
        <div className="flex items-center gap-4">
          {/* Ring avatar */}
          <div className="relative shrink-0" style={{ width: ringSize, height: ringSize }}>
            <svg className="absolute inset-0 -rotate-90" width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`}>
              <circle cx={ringSize / 2} cy={ringSize / 2} r={ringR} fill="none" stroke="#F0F0F0" strokeWidth={ringStroke} />
              <motion.circle
                cx={ringSize / 2} cy={ringSize / 2} r={ringR}
                fill="none" stroke="#FFDD2D" strokeWidth={ringStroke}
                strokeLinecap="round"
                strokeDasharray={ringC}
                initial={{ strokeDashoffset: ringC }}
                animate={{ strokeDashoffset: ringOffset }}
                transition={{ duration: 1, ease: 'easeOut' }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <img src={getAvatarUrl(user?.id || '', 60)} alt="" className="w-[60px] h-[60px] rounded-full" />
            </div>
          </div>

          {/* FI + badge */}
          <div className="flex-1 min-w-0 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[24px] font-bold text-gray-900 tabular-nums">{store.finIndex}</span>
              <span className="text-[11px] text-gray-400">FI</span>
            </div>
            <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${levelBadge.cls}`}>
              Ур. {store.level.number} · {levelBadge.label}
            </span>
          </div>
        </div>

        {/* Metric bars — full width */}
        <div className="flex flex-col gap-2 mt-3.5">
          <MicroBar label="Дисциплина" value={store.discipline} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} color="bg-primary" />
          <MicroBar label="Знания" value={store.knowledge} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} color="bg-primary/60" />
          <MicroBar label="Капитал" value={store.capital} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} color="bg-gray-300" />
        </div>
      </div>

      {/* Tab toggle */}
      <div className="bg-white rounded-3xl p-4 border border-gray-100/80">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-[14px] font-bold text-gray-900">Общий рейтинг</h3>
            {userRank >= 0 && (
              <span className="text-[11px] font-semibold text-dark bg-primary/15 px-2.5 py-0.5 rounded-full">
                #{userRank + 1}
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-400 mb-3">
            {userRank >= 0 ? `Ты на ${userRank + 1} месте среди участников` : 'Рейтинг по FinIndex среди участников'}
          </p>

          {leadersLoading ? (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
            </div>
          ) : leaders.length === 0 ? (
            <p className="text-[13px] text-gray-400 text-center py-3">Пока нет участников</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {leaders.map((l, i) => {
                const isUser = l.id === user?.id
                const name = l.username || l.phone || '—'
                const medalEmoji = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : null
                return (
                  <motion.div
                    key={l.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.02 }}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl
                      ${isUser ? 'bg-primary/8 border border-primary/15' : i % 2 === 0 ? 'bg-gray-50/50' : ''}`}
                  >
                    <span className={`w-5 text-center text-[13px] font-bold ${isUser ? 'text-gray-900' : 'text-gray-400'}`}>
                      {medalEmoji || (i + 1)}
                    </span>
                    <img
                      src={getAvatarUrl(l.id)}
                      alt=""
                      className={`w-8 h-8 rounded-full ${isUser ? 'ring-2 ring-primary' : ''}`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className={`text-[13px] font-semibold truncate ${isUser ? 'text-gray-900' : 'text-gray-600'}`}>
                        {isUser ? 'Вы' : name}
                      </div>
                    </div>
                    <span className={`text-[13px] font-bold tabular-nums ${isUser ? 'text-gray-900' : 'text-gray-400'}`}>
                      {l.experience} FI
                    </span>
                  </motion.div>
                )
              })}
            </div>
          )}
        </div>
    </div>
  )
}

function MicroBar({ label, value, discipline, knowledge, capital, color }: { label: string; value: number; discipline: number; knowledge: number; capital: number; color: string }) {
  const pct = scorePercent(value, discipline, knowledge, capital)
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-[11px] text-gray-400 w-[72px] shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
        <motion.div className={`h-full rounded-full ${color}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
      </div>
      <span className="text-[11px] font-semibold text-gray-500 w-7 text-right tabular-nums">{value}</span>
    </div>
  )
}

// ═════════════════════════════════════════════════════════════
// PROFILE
// ═════════════════════════════════════════════════════════════

function mobileTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'только что'
  if (mins < 60) return `${mins} мин`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} ч`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} д`
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

type ProfileTab = 'posts' | 'quizzes' | 'favorites' | 'history' | 'settings'

function ProfileScreen() {
  const store = useGameStore()
  const { addToast } = useGameStore()
  const { user, logout, refreshUser } = useAuth()
  const displayName = user?.username || user?.phone || 'Пользователь'

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [profileTab, setProfileTab] = useState<ProfileTab>('posts')

  const [history, setHistory] = useState<DailyAssignment[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [myPosts, setMyPosts] = useState<Post[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [favorites, setFavorites] = useState<FavoriteItem[]>([])
  const [favLoading, setFavLoading] = useState(true)
  const [removingFavId, setRemovingFavId] = useState<string | null>(null)

  const [selected, setSelected] = useState<Set<PostTagEnum>>(() => new Set(user?.personalization ?? []))
  const [savingTags, setSavingTags] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState(user?.username || '')
  const [savingName, setSavingName] = useState(false)

  const toggleInterest = useCallback((tag: PostTagEnum) => {
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(tag) ? next.delete(tag) : next.add(tag)
      const values = Array.from(next)
      setSavingTags(true)
      updatePersonalization(values)
        .then(() => refreshUser())
        .finally(() => setSavingTags(false))
      return next
    })
  }, [refreshUser])

  useEffect(() => {
    getDailyHistory()
      .then(setHistory)
      .catch((e) => console.error('[profile] history error', e))
      .finally(() => setHistoryLoading(false))
    getMyPosts()
      .then(setMyPosts)
      .catch((e) => console.error('[profile] my posts error', e))
      .finally(() => setPostsLoading(false))
    getMyFavorites()
      .then(setFavorites)
      .catch((e) => console.error('[profile] favorites error', e))
      .finally(() => setFavLoading(false))
  }, [])

  const handleRemoveFav = async (fav: FavoriteItem) => {
    setRemovingFavId(fav.id)
    try {
      await removeFavorite(fav.id)
      setFavorites((prev) => prev.filter((f) => f.id !== fav.id))
      addToast('Убрано из избранного', 'success')
    } catch {
      addToast('Не удалось убрать из избранного', 'error')
    } finally {
      setRemovingFavId(null)
    }
  }

  const handleDeletePost = async (postId: string) => {
    setDeletingId(postId)
    try {
      await deletePost(postId)
      setMyPosts((prev) => prev.filter((p) => p.id !== postId))
      addToast('Пост удалён', 'success')
    } catch {
      addToast('Не удалось удалить пост', 'error')
    } finally {
      setDeletingId(null)
    }
  }

  const myTextPosts = myPosts.filter((p) => p.type !== 'ugc_quiz')
  const myQuizPosts = myPosts.filter((p) => p.type === 'ugc_quiz' && p.poll_data?.question?.trim())

  const PROFILE_TABS: { key: ProfileTab; label: string; count?: number }[] = [
    { key: 'posts', label: 'Мои посты', count: myTextPosts.length },
    { key: 'quizzes', label: 'Мои квизы', count: myQuizPosts.length },
    { key: 'favorites', label: 'Избранное', count: favorites.length },
    { key: 'history', label: 'Вопросы дня', count: history.length },
    { key: 'settings', label: 'Настройки' },
  ]

  return (
    <div className="h-full overflow-y-auto p-4">
      {/* Header card */}
      <div className="bg-white rounded-3xl p-5 border border-gray-100/80 mb-4">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <img src={getAvatarUrl(user?.id || '', 48)} alt="" className="w-12 h-12 rounded-full" />
            <div>
              <div className="text-[14px] font-semibold text-gray-900">{displayName}</div>
              <div className="text-[13px] text-gray-400">Уровень {store.level.number}: {store.level.title}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {user?.is_admin && (
              <a
                href="/admin"
                className="text-[12px] font-semibold text-dark bg-primary px-3 py-1.5 rounded-full active:brightness-95 transition-all"
              >
                Админка
              </a>
            )}
            <button
              onClick={() => setShowLogoutConfirm(true)}
              className="text-[13px] text-gray-400 active:text-gray-600 transition-colors"
            >
              Выйти
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-2 mb-5">
          <div className="bg-gray-50 rounded-2xl p-3 text-center">
            <div className="text-[16px] font-bold text-gray-900">{store.finIndex}</div>
            <div className="text-[11px] text-gray-400 mt-0.5">FinIndex</div>
          </div>
          <div className="bg-gray-50 rounded-2xl p-3 text-center">
            <div className="text-[16px] font-bold text-gray-900">{store.savings.toLocaleString('ru-RU')}₽</div>
            <div className="text-[11px] text-gray-400 mt-0.5">Копилка</div>
          </div>
        </div>

        {/* Metrics */}
        <div className="flex flex-col gap-2.5">
          <ProgressBar label="Дисциплина" value={store.discipline} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} />
          <ProgressBar label="Знания" value={store.knowledge} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} />
          <ProgressBar label="Капитал" value={store.capital} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} />
        </div>
      </div>

      {/* Tabs */}
      <div className="-mx-1 mb-4 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex w-max gap-1 rounded-2xl bg-gray-100 p-1">
          {PROFILE_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setProfileTab(t.key)}
              className={`shrink-0 whitespace-nowrap px-3 py-2 text-[13px] font-medium rounded-xl transition-all ${
                profileTab === t.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-400'
              }`}
            >
              {t.label}
              {(t.count ?? 0) > 0 && (
                <span className={`ml-1 text-[11px] ${profileTab === t.key ? 'text-gray-400' : 'text-gray-300'}`}>{t.count}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div className="bg-white rounded-3xl p-5 border border-gray-100/80 mb-4">
        {profileTab === 'posts' && (
          <>
            {postsLoading ? (
              <div className="flex justify-center py-6">
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              </div>
            ) : myTextPosts.length === 0 ? (
              <p className="text-[13px] text-gray-400 text-center py-6">Вы ещё не написали ни одного поста</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {myTextPosts.map((p) => (
                  <div key={p.id} className="p-3.5 bg-gray-50 rounded-2xl">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-semibold text-gray-900 mb-0.5">{p.topic}</div>
                        <p className="text-[13px] text-gray-500 leading-relaxed line-clamp-2">{p.content}</p>
                        <span className="text-[11px] text-gray-300 mt-1 block">{mobileTimeAgo(p.created_at)}</span>
                      </div>
                      <button
                        onClick={() => handleDeletePost(p.id)}
                        disabled={deletingId === p.id}
                        className="shrink-0 p-1.5 rounded-lg text-gray-300 active:text-red-500 active:bg-red-50 transition-all disabled:opacity-40"
                      >
                        {deletingId === p.id ? (
                          <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
                        ) : (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {profileTab === 'quizzes' && (
          <>
            {postsLoading ? (
              <div className="flex justify-center py-6">
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              </div>
            ) : myQuizPosts.length === 0 ? (
              <p className="text-[13px] text-gray-400 text-center py-6">Вы еще не создавали своих квизов</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {myQuizPosts.map((p) => (
                  <div key={p.id} className="p-3.5 bg-gray-50 rounded-2xl">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-semibold text-gray-900 mb-0.5">{p.topic}</div>
                        {p.poll_data?.question && (
                          <div className="text-[13px] text-gray-700 mb-1">
                            <span className="text-gray-400 mr-1">Q:</span>{p.poll_data.question}
                          </div>
                        )}
                        {p.poll_data?.options?.length ? (
                          <div className="mt-1 flex flex-col gap-1">
                            {p.poll_data.options.map((opt) => {
                              const isCorrect = opt.id === p.poll_data?.correct_id
                              return (
                                <div
                                  key={opt.id}
                                  className={`flex items-center justify-between gap-2 text-[13px] px-2.5 py-1 rounded-lg border ${
                                    isCorrect
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 font-medium'
                                      : 'border-gray-100 bg-white text-gray-500'
                                  }`}
                                >
                                  <span>{opt.text}</span>
                                  {isCorrect && (
                                    <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                    </svg>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        ) : null}
                        <span className="text-[11px] text-gray-300 mt-1 block">{mobileTimeAgo(p.created_at)}</span>
                      </div>
                      <button
                        onClick={() => handleDeletePost(p.id)}
                        disabled={deletingId === p.id}
                        className="shrink-0 p-1.5 rounded-lg text-gray-300 active:text-red-500 active:bg-red-50 transition-all disabled:opacity-40"
                      >
                        {deletingId === p.id ? (
                          <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
                        ) : (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {profileTab === 'favorites' && (
          <>
            {favLoading ? (
              <div className="flex justify-center py-6">
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              </div>
            ) : favorites.length === 0 ? (
              <p className="text-[13px] text-gray-400 text-center py-6">Нет сохранённых постов</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {favorites.map((fav) => (
                  <div key={fav.id} className="p-3.5 bg-gray-50 rounded-2xl">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-semibold text-gray-900 mb-0.5">{fav.post_user.post.topic}</div>
                        <p className="text-[13px] text-gray-500 leading-relaxed line-clamp-2">{fav.post_user.post.content}</p>
                        <span className="text-[11px] text-gray-300 mt-1 block">
                          {fav.post_user.post.is_system_post ? 'Pulse' : (fav.post_user.post.author?.username || 'Участник')}
                        </span>
                      </div>
                      <button
                        onClick={() => handleRemoveFav(fav)}
                        disabled={removingFavId === fav.id}
                        className="shrink-0 p-1.5 rounded-lg text-primary active:text-gray-400 transition-all disabled:opacity-40"
                      >
                        {removingFavId === fav.id ? (
                          <div className="w-4 h-4 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
                        ) : (
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {profileTab === 'history' && (
          <>
            {historyLoading ? (
              <div className="flex justify-center py-6">
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              </div>
            ) : history.length === 0 ? (
              <p className="text-[13px] text-gray-400 text-center py-6">Пока нет завершённых челленджей</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {history.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 p-3.5 bg-gray-50 rounded-2xl">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${a.is_correct ? 'bg-primary/15' : 'bg-gray-100'}`}>
                      {a.is_correct ? (
                        <svg className="w-4 h-4 text-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <span className="text-[14px]">?</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-medium text-gray-900 truncate">{a.card.text}</div>
                      <div className="text-[11px] text-gray-400">{new Date(a.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</div>
                    </div>
                    {a.is_correct && (
                      <span className="text-[13px] font-bold text-dark">+{a.card.reward_experience} FI</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {profileTab === 'settings' && (
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="text-[13px] font-semibold text-gray-900 mb-2">Имя пользователя</h3>
              {editingName ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Введите имя"
                    maxLength={50}
                    className="flex-1 px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-[13px] text-gray-900 outline-none focus:border-primary transition-colors"
                    autoFocus
                  />
                  <button
                    disabled={savingName || !nameInput.trim()}
                    onClick={async () => {
                      setSavingName(true)
                      try {
                        await updateUsername(nameInput.trim())
                        await refreshUser()
                        setEditingName(false)
                        addToast('Имя обновлено', 'success')
                      } catch {
                        addToast('Не удалось обновить имя', 'error')
                      } finally {
                        setSavingName(false)
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-primary text-dark text-[13px] font-bold active:brightness-95 transition-all disabled:opacity-40"
                  >
                    {savingName ? '...' : 'OK'}
                  </button>
                  <button
                    onClick={() => { setEditingName(false); setNameInput(user?.username || '') }}
                    className="px-3 py-2 rounded-xl text-[13px] text-gray-400 active:text-dark transition-colors"
                  >
                    Отмена
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setEditingName(true)}
                  className="flex items-center justify-between w-full"
                >
                  <span className="text-[13px] text-gray-700 font-medium">{user?.username || 'Не задано'}</span>
                  <svg className="w-4 h-4 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
              )}
            </div>

            <div>
              <h3 className="text-[13px] font-semibold text-gray-900 mb-1">Мои интересы</h3>
              <p className="text-[11px] text-gray-400 mb-3">Настраивает ленту под тебя</p>
              <div className="flex flex-wrap gap-2">
                {TAG_LABELS.map(({ tag, label }) => (
                  <button
                    key={tag}
                    onClick={() => toggleInterest(tag)}
                    disabled={savingTags}
                    className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all disabled:opacity-60 ${
                      selected.has(tag) ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500 active:bg-gray-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => setShowLogoutConfirm(true)}
              className="w-full py-3 rounded-2xl text-[14px] font-semibold text-[#F44336] bg-red-50 active:bg-red-100 transition-colors"
            >
              Выйти из аккаунта
            </button>
          </div>
        )}
      </div>

      {/* Logout confirmation modal */}
      <AnimatePresence>
        {showLogoutConfirm && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowLogoutConfirm(false)}
          >
            <motion.div
              className="bg-white rounded-2xl p-6 mx-6 w-full max-w-[320px] shadow-xl"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
            >
              <h3 className="text-[16px] font-semibold text-gray-900 text-center mb-2">Выход</h3>
              <p className="text-[14px] text-gray-500 text-center mb-5">Вы уверены, что хотите выйти из аккаунта?</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 py-3 rounded-xl bg-gray-100 text-[14px] font-medium text-gray-700 active:bg-gray-200 transition-colors"
                >
                  Отмена
                </button>
                <button
                  onClick={logout}
                  className="flex-1 py-3 rounded-xl bg-[#F44336] text-[14px] font-medium text-white active:bg-[#E53935] transition-colors"
                >
                  Выйти
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const TAG_LABELS: { tag: PostTagEnum; label: string }[] = [
  { tag: 'SAVE', label: 'Начать копить' },
  { tag: 'DEBT_FREE', label: 'Закрыть долги' },
  { tag: 'INVEST_BASICS', label: 'Инвестирование' },
  { tag: 'EMERGENCY_FUND', label: 'Подушка безопасности' },
  { tag: 'SAVINGS', label: 'Накопления' },
]

// ─── Progress Bar ───────────────────────────────────────────

function ProgressBar({ label, value, discipline, knowledge, capital }: { label: string; value: number; discipline: number; knowledge: number; capital: number }) {
  const pct = scorePercent(value, discipline, knowledge, capital)
  return (
    <div className="flex items-center gap-3">
      <span className="text-[13px] font-medium text-gray-400 w-[80px] shrink-0">{label}</span>
      <div className="flex-1 h-2 rounded-full overflow-hidden bg-gray-100">
        <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      </div>
      <span className="text-[13px] font-semibold text-gray-900 w-8 text-right">{value}</span>
    </div>
  )
}

// ═════════════════════════════════════════════════════════════
// NAV
// ═════════════════════════════════════════════════════════════

function NavBtn({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 min-w-[64px] min-h-[44px] transition-colors ${active ? 'text-gray-900' : 'text-gray-300'}`}
    >
      {icon}
      <span className="text-[11px] font-medium">{label}</span>
    </button>
  )
}

function FeedIcon() {
  return <svg className="w-[22px] h-[22px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" /></svg>
}
function LeagueIcon() {
  return <svg className="w-[22px] h-[22px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15l-2 5h4l-2-5zM8 9l4-5 4 5M6 9h12l-1.5 4H7.5L6 9z" /></svg>
}
function ProfileIcon() {
  return <svg className="w-[22px] h-[22px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
}
function FaqIcon() {
  return <svg className="w-[22px] h-[22px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
}
