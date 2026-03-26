import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGameStore } from '../store/useGameStore'
import { getFeed, consumePrefetch, createUgcPost, voteDifficulty, answerQuiz, interactWallet, addFavorite, removeFavorite, type FeedPost } from '../api/feed'
import { getAvatarUrl } from '../utils/avatar'
import { generateBoastText } from '../utils/boastTemplates'
import { useAuth } from '../context/AuthContext'
import MiniChart from './MiniChart'

function formatTimeAgo(dateStr: string): string {
  if (!dateStr) return 'только что'
  const diff = Date.now() - new Date(dateStr).getTime()
  if (isNaN(diff)) return 'только что'
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'только что'
  if (mins < 60) return `${mins} мин`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} ч`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} д`
  return new Date(dateStr).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

const gradeConfig = {
  noob: { label: 'Новичок', color: 'bg-gray-100 text-gray-600' },
  junior: { label: 'Джуниор', color: 'bg-blue-50 text-blue-600' },
  middle: { label: 'Мидл', color: 'bg-yellow-100 text-yellow-800' },
  senior: { label: 'Сеньор', color: 'bg-gray-900 text-white' },
}

type FeedFilter = 'recommended' | 'level'

const FILTER_CHIPS: { key: FeedFilter; label: string }[] = [
  { key: 'recommended', label: 'Рекомендации' },
  { key: 'level', label: 'Мой уровень' },
]

export default function BonusFeed() {
  const LOAD_AHEAD_PX = 200
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [filter, setFilter] = useState<FeedFilter>('recommended')
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [dailyFocused, setDailyFocused] = useState(false)
  const userGrade = useGameStore((s) => s.level.level)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const didInitRef = useRef(false)
  const loadingRef = useRef(false)
  const hasMoreRef = useRef(true)
  const retryAfterLoadRef = useRef(false)

  const isHomeContext = useCallback(() => {
    if (typeof window === 'undefined') return true
    return (window as any).__pulseFeedContext === 'home'
  }, [])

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
      setPosts((prev) => {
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

      const viewportBottom = window.innerHeight
      const sentinelTop = sentinel.getBoundingClientRect().top

      if (shouldRetry || sentinelTop <= viewportBottom + LOAD_AHEAD_PX) {
        void loadMore()
      }
    }
  }, [isHomeContext])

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
      { rootMargin: `${LOAD_AHEAD_PX}px` },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [isHomeContext, loadMore])

  useEffect(() => {
    const onScroll = () => {
      if (!isHomeContext()) return
      const sentinel = sentinelRef.current
      if (!sentinel || !hasMoreRef.current) return
      const sentinelTop = sentinel.getBoundingClientRect().top
      if (sentinelTop <= window.innerHeight + LOAD_AHEAD_PX) {
        if (loadingRef.current) {
          retryAfterLoadRef.current = true
          return
        }
        void loadMore()
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    onScroll()

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [isHomeContext, loadMore])

  const handlePostGradeUpdate = useCallback((postUserId: string, nextGrade: FeedPost['post']['grade']) => {
    setPosts((prev) => prev.map((item) => (
      item.id === postUserId
        ? { ...item, post: { ...item.post, grade: nextGrade } }
        : item
    )))
  }, [])

  const canPost = useGameStore((s) => s.level.number >= 1)

  return (
    <div className="flex flex-col gap-5">
      {/* Create post */}
      {canPost && <CreatePostCard onCreated={(item) => setPosts((prev) => [item, ...prev])} />}

      {/* Daily card */}
      <DesktopDailyCard onFocusChange={setDailyFocused} />

      {/* Posts */}
      <div className={`flex flex-col gap-3 transition-all duration-300 ${dailyFocused ? 'opacity-40 blur-[2px] pointer-events-none select-none' : ''}`}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Лента</h3>
          <div className="flex gap-1.5">
            {FILTER_CHIPS.map((chip) => (
              <button
                key={chip.key}
                onClick={() => setFilter(chip.key)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                  filter === chip.key
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
        {initialLoading && (
          <div className="text-center py-8">
            <div className="inline-block w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          </div>
        )}

        {(() => {
          const filtered = posts.filter((item) => filter === 'level' ? item.post.grade === userGrade : true)
          return filtered.length > 0
            ? filtered.map((item, i) => <SmartPostCard key={item.id} item={item} index={i} onGradeUpdate={handlePostGradeUpdate} />)
            : !initialLoading && <p className="text-sm text-gray-400 text-center py-8">Нет постов для этого фильтра</p>
        })()}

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

function CreatePostCard({ onCreated }: { onCreated: (item: FeedPost) => void }) {
  const { user } = useAuth()
  const { addToast, setPendingBoast } = useGameStore()
  const pendingBoast = useGameStore((s) => s.pendingBoast)
  const canCreateQuiz = useGameStore((s) => s.level.number >= 3)
  const [expanded, setExpanded] = useState(false)
  const [isQuiz, setIsQuiz] = useState(false)
  const [topic, setTopic] = useState('')
  const [content, setContent] = useState('')
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [correctId, setCorrectId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Auto-fill from "Похвастаться" button
  useEffect(() => {
    if (pendingBoast) {
      setExpanded(true)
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
      setExpanded(false)
      addToast('Пост опубликован!', 'success')
    } catch {
      addToast('Не удалось опубликовать пост', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (!expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="w-full bg-white rounded-3xl p-6 shadow-sm flex items-center gap-3 text-left hover:bg-gray-50 transition-colors cursor-pointer"
      >
        <img src={getAvatarUrl(user?.id || '', 36)} alt="" className="w-9 h-9 rounded-full" />
        <span className="text-[14px] text-gray-400 flex-1">Поделиться мыслью...</span>
      </button>
    )
  }

  return (
    <div className="bg-white rounded-3xl p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-3">
        <img src={getAvatarUrl(user?.id || '', 36)} alt="" className="w-9 h-9 rounded-full" />
        <span className="text-[14px] font-semibold text-dark">{user?.username || 'Вы'}</span>
      </div>

      {/* Post / Quiz toggle */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-3">
        <button
          type="button"
          onClick={() => setIsQuiz(false)}
          className={`flex-1 py-1.5 text-[13px] font-medium rounded-lg transition-all cursor-pointer ${!isQuiz ? 'bg-white text-dark shadow-sm' : 'text-gray-400'}`}
        >
          Пост
        </button>
        <div className="relative flex-1 group">
          <button
            type="button"
            onClick={() => { if (!canCreateQuiz) return; setIsQuiz(true); if (correctId === null) setCorrectId(0) }}
            disabled={!canCreateQuiz}
            className={`w-full py-1.5 text-[13px] font-medium rounded-lg transition-all ${canCreateQuiz ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'} ${isQuiz ? 'bg-white text-dark shadow-sm' : 'text-gray-400'}`}
          >
            Квиз {!canCreateQuiz && '🔒'}
          </button>
          {!canCreateQuiz && (
            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 z-10 px-3 py-1.5 rounded-lg bg-gray-800 text-white text-[11px] whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-active:opacity-100 transition-opacity">
              Доступно с уровня Мидл
            </div>
          )}
        </div>
      </div>

      <input
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        placeholder="Тема"
        className="w-full text-[18px] font-bold text-dark placeholder:text-gray-300 outline-none mb-2"
        maxLength={100}
        autoFocus
      />
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder={isQuiz ? 'Контекст к вопросу (необязательно)' : 'Что нового узнали? Чем хотите поделиться?'}
        className="w-full text-[14px] text-gray-600 placeholder:text-gray-300 outline-none resize-none leading-relaxed"
        rows={3}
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
                        : 'bg-white text-gray-400 border-gray-200 hover:text-gray-600'
                    }`}
                    title={correctId === i ? 'Верный' : 'Сделать верным'}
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
                  }} className="text-[11px] text-gray-400 hover:text-gray-600 cursor-pointer">
                    ×
                  </button>
                )}
              </div>
            ))}
              {pollOptions.length < 4 && (
                <button type="button" onClick={() => setPollOptions([...pollOptions, ''])} className="text-[11px] text-gray-400 hover:text-gray-600 self-start cursor-pointer">
                  + Вариант
                </button>
              )}
              <p className="text-[11px] text-gray-400">Выберите один верный ответ</p>
            </div>
          </div>
        )}

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
        <button
          onClick={() => { setExpanded(false); resetForm() }}
          className="text-[13px] text-gray-400 hover:text-dark transition-colors cursor-pointer"
        >
          Отмена
        </button>
        <button
          onClick={handleSubmit}
          disabled={submitting || !topic.trim() || (!isQuiz && !content.trim()) || (isQuiz && (!pollQuestion.trim() || pollOptions.slice(0, 2).some((o) => !o.trim()) || correctId === null))}
          className="px-5 py-2 rounded-xl bg-primary text-dark text-[13px] font-bold hover:brightness-95 transition-all cursor-pointer disabled:opacity-40"
        >
          {submitting ? 'Отправка...' : 'Опубликовать'}
        </button>
      </div>
    </div>
  )
}

function SmartPostCard({ item, index, onGradeUpdate }: { item: FeedPost; index: number; onGradeUpdate: (postUserId: string, nextGrade: FeedPost['post']['grade']) => void }) {
  const { addToast, applyBonus, setPendingBoast } = useGameStore()
  const savingsLabel = useGameStore((s) => s.savingsLabel)
  const [votedOptionId, setVotedOptionId] = useState<number | null>(null)
  const [walletPhase, setWalletPhase] = useState<'idle' | 'input' | 'submitting' | 'success'>('idle')
  const [walletAmount, setWalletAmount] = useState('')
  const [walletResult, setWalletResult] = useState<{ amount: number; fi: number } | null>(null)
  const [diffVote, setDiffVote] = useState<number | null>(item.difficulty_vote ?? null)
  const [diffVoting, setDiffVoting] = useState(false)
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

  const grade = gradeConfig[post.grade] || gradeConfig.noob

  const typeConfig: Record<string, { label: string; badgeColor: string }> = {
    education:               { label: 'Обучение',    badgeColor: 'bg-primary/15 text-dark' },
    system_quiz:             { label: 'Квиз',         badgeColor: 'bg-purple-50 text-purple-700' },
    interaction_with_wallet: { label: 'Челлендж',     badgeColor: 'bg-primary text-dark' },
    ugc:                     { label: 'Сообщество',   badgeColor: 'bg-gray-100 text-gray-600' },
    ugc_quiz:                { label: 'Квиз',         badgeColor: 'bg-blue-50 text-blue-600' },
  }
  const typeMeta = typeConfig[post.type] || typeConfig.ugc

  const authorName = post.is_system_post ? 'Пульс.Старт' : (post.author?.username || 'Участник')
  const timeAgo = formatTimeAgo(post.created_at)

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

  const isWallet = post.type === 'interaction_with_wallet'

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.08 }}
      className={`rounded-3xl px-6 pt-6 pb-4 shadow-sm overflow-hidden min-w-0 ${
        isWallet
          ? 'bg-gradient-to-br from-white to-[#FFFBEE] border border-[#FFEA80]'
          : post.is_system_post
            ? 'bg-[#FFFDF5] border border-primary/15'
            : 'bg-white'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5">
          {post.is_system_post ? (
            <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold bg-primary text-dark">P</div>
          ) : (
            <img src={getAvatarUrl(post.author?.id || post.author_id || '', 36)} alt="" className="w-9 h-9 rounded-full" />
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-dark">{authorName}</span>
              <span className="text-[11px] text-gray-300">{timeAgo}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${typeMeta.badgeColor}`}>
            {typeMeta.label}
          </span>
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${grade.color}`}>
            {grade.label}
          </span>
        </div>
      </div>

      {/* Topic heading */}
      {post.topic && (
        <h3 className="text-[14px] font-bold text-gray-900 mb-2.5">{post.topic}</h3>
      )}

      {/* Content — for system_quiz show as hint below poll */}
      {post.type !== 'system_quiz' && (
        <p className="text-sm text-gray-500 leading-relaxed whitespace-pre-line break-words">{post.content}</p>
      )}

      {/* Poll */}
      {post.poll_data && post.poll_data.options && !isWallet && (
        <div className="mt-4">
          <p className="text-[13px] font-semibold text-gray-900 mb-3">{post.poll_data.question}</p>

          {votedOptionId === null ? (
            <div className="flex flex-col gap-2">
              {post.poll_data.options.map((opt) => (
                <button
                  key={opt.id}
                  onClick={async () => {
                    setVotedOptionId(opt.id)
                    try {
                      const res = await answerQuiz(item.id, opt.id)
                      applyBonus({
                        fi: res.experience_reward,
                        knowledge: res.knowledge_score_reward,
                        discipline: res.discipline_score_reward,
                        capital: res.capital_score_reward,
                        toast: res.experience_reward > 0 ? `+${res.experience_reward} FI` : undefined,
                      })
                    } catch { /* ignore */ }
                  }}
                  className="w-full py-2.5 rounded-xl text-[14px] font-medium bg-gray-50 text-gray-900 border border-gray-100 hover:bg-gray-100 transition-colors cursor-pointer text-left px-3.5"
                >
                  {opt.text}
                </button>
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
        <p className="text-xs text-gray-400 leading-relaxed mb-3">{post.content}</p>
      )}

      {/* Wallet challenge action */}
      {isWallet && (() => {
        const pd = post.poll_data
        const capitalReward = pd?.capital_score_reward ?? 0
        const parsedAmount = parseInt(walletAmount, 10) || 0

        if (walletPhase === 'success' && walletResult) {
          return (
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
                <svg className="w-5 h-5 text-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="text-center">
                <div className="text-[14px] font-bold text-dark">+{walletResult.amount.toLocaleString('ru-RU')}₽</div>
                <div className="text-[11px] text-gray-400">в копилку · +{walletResult.fi} FI</div>
              </div>
              <button
                onClick={() => {
                  const text = generateBoastText(savingsLabel, walletResult.amount, walletResult.fi)
                  setPendingBoast(text)
                  setWalletPhase('idle')
                  setWalletResult(null)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className="w-full py-2.5 rounded-xl bg-primary text-dark text-[13px] font-bold hover:brightness-95 transition-all cursor-pointer"
              >
                Похвастаться
              </button>
              <button
                onClick={() => { setWalletPhase('idle'); setWalletResult(null) }}
                className="text-[13px] text-gray-400 hover:text-dark transition-colors cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          )
        }

        if (walletPhase === 'input' || walletPhase === 'submitting') {
          return (
            <div className="flex flex-col gap-2">
              <input
                type="number"
                value={walletAmount}
                onChange={(e) => setWalletAmount(e.target.value)}
                placeholder="Сумма ₽"
                className="w-full text-[13px] text-dark placeholder:text-gray-300 outline-none bg-gray-50 rounded-xl px-3 py-2.5 border border-gray-200"
                min={1}
                autoFocus
              />
              {parsedAmount > 0 && (
                <div className="text-[11px] text-gray-400 px-1">
                  Получите: +{capitalReward} FI
                </div>
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => { setWalletPhase('idle'); setWalletAmount('') }}
                  className="flex-1 py-2.5 rounded-xl text-[13px] text-gray-400 hover:text-dark transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  disabled={walletPhase === 'submitting' || parsedAmount <= 0}
                  onClick={async () => {
                    setWalletPhase('submitting')
                    try {
                      const res = await interactWallet(item.id, parsedAmount)
                      applyBonus({ fi: res.capital_score_reward, capital: res.capital_score_reward, toast: `+${res.capital_score_reward} FI` })
                      useGameStore.setState((s) => ({ savings: s.savings + parsedAmount + (res.internal_wallet_reward || 0) }))
                      setWalletResult({ amount: parsedAmount, fi: res.capital_score_reward })
                      setWalletAmount('')
                      setWalletPhase('success')
                    } catch {
                      addToast('Не удалось пополнить', 'error')
                      setWalletPhase('input')
                    }
                  }}
                  className="flex-[2] py-2.5 rounded-xl bg-primary text-dark text-[13px] font-bold hover:brightness-95 transition-all cursor-pointer disabled:opacity-40"
                >
                  {walletPhase === 'submitting' ? 'Отправка...' : 'Пополнить'}
                </button>
              </div>
            </div>
          )
        }

        return (
          <button
            onClick={() => setWalletPhase('input')}
            className="w-full mt-4 py-3 rounded-xl bg-primary text-dark text-sm font-bold shadow-sm hover:brightness-95 transition-colors cursor-pointer"
          >
            Принять челлендж (+{capitalReward} FI)
          </button>
        )
      })()}

      {/* Footer: difficulty + bookmark (hidden for wallet challenges) */}
      {!isWallet && (
        <div className="flex items-center justify-end mt-2 pt-2.5 border-t border-gray-200 gap-2">
          <span className="text-[10px] text-gray-500 mr-auto">Оцените сложность - это влияет на грейд поста</span>
          <div className="flex items-center bg-gray-50 border border-gray-200 rounded-full px-1 py-1">
            {diffVote !== null ? (
              <span className="text-[11px] text-gray-600 px-2.5">
                {diffVote === -1 ? 'Вы: сложно' : 'Вы: легко'}
              </span>
            ) : (
              <>
                <button
                  onClick={() => handleDiffVote(-1)}
                  disabled={diffVoting}
                  className="text-[11px] text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-full px-2.5 py-1 transition-colors cursor-pointer disabled:opacity-40"
                >
                  Сложно
                </button>
                <div className="w-px h-4 bg-gray-300" />
                <button
                  onClick={() => handleDiffVote(1)}
                  disabled={diffVoting}
                  className="text-[11px] text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-full px-2.5 py-1 transition-colors cursor-pointer disabled:opacity-40"
                >
                  Легко
                </button>
              </>
            )}
            <div className="w-px h-4 bg-gray-300" />
            <button
              onClick={toggleFav}
              disabled={favBusy}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer disabled:opacity-40 ${
                favId ? 'text-primary' : 'text-gray-600 hover:text-gray-800'
              }`}
              title={favId ? 'Убрать из избранного' : 'В избранное'}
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

// ─── Desktop Daily Card ──────────────────────────────────────

function DesktopDailyCard({ onFocusChange }: { onFocusChange?: (focused: boolean) => void }) {
  const { dailyAssignment, completedToday, answerDaily, markDailyCompleted, addToast } = useGameStore()
  const [selectedOptionId, setSelectedOptionId] = useState<number | null>(null)
  const [phase, setPhase] = useState<'idle' | 'active' | 'result'>('idle')
  const [answerResult, setAnswerResult] = useState<{ explanation: string; rewardFi: number; isCorrect: boolean } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const isFocused = phase === 'active' || phase === 'result'
  useEffect(() => { onFocusChange?.(isFocused) }, [isFocused, onFocusChange])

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
    setPhase('idle')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className={`bg-white rounded-3xl p-6 border relative overflow-hidden transition-shadow duration-300 ${
        isFocused
          ? 'border-primary/50 shadow-[0_0_30px_rgba(255,221,45,0.20),0_4px_16px_rgba(0,0,0,0.06)]'
          : 'border-primary/30 shadow-[0_0_20px_rgba(255,221,45,0.10),0_1px_3px_rgba(0,0,0,0.04)]'
      }`}
    >
      <div className="absolute top-0 inset-x-0 h-[2px] bg-primary" />

      <AnimatePresence mode="wait">
        {phase === 'result' ? (
          <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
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
            <div className="rounded-2xl bg-gray-50 p-4 mb-4">
              <p className="text-[12px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Разбор</p>
              <p className="text-[13px] leading-relaxed text-gray-600">
                {answerResult?.explanation}
              </p>
            </div>

            <button onClick={handleClose} className="w-full py-3 rounded-2xl text-sm font-bold bg-primary text-gray-900 hover:brightness-95 transition-all cursor-pointer">
              Продолжить
            </button>
          </motion.div>
        ) : phase === 'active' ? (
          <motion.div key="active" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-dark bg-primary px-3 py-1 rounded-full">
                {meta.label}
              </span>
              {card.chart_data && <MiniChart data={card.chart_data} />}
            </div>

            <p className="text-[14px] font-semibold text-dark leading-snug mb-1">{card.text}</p>
            {card.question && <p className="text-sm text-gray-500 leading-relaxed mb-1">{card.question}</p>}

            {card.options && card.options.length > 0 && (
              <div className="flex flex-col gap-2 mt-4">
                {card.options.map((opt) => (
                  <button
                    key={opt.id}
                    disabled={submitting}
                    onClick={() => handleAnswer(opt.id)}
                    className={`w-full px-4 py-3 rounded-2xl text-sm font-medium transition-all text-left cursor-pointer
                      ${selectedOptionId === opt.id
                        ? 'bg-primary text-gray-900 shadow-sm'
                        : 'bg-gray-50 text-dark hover:bg-gray-100 border border-gray-100'
                      } ${submitting ? 'opacity-60' : ''}`}
                  >
                    {opt.text}
                  </button>
                ))}
              </div>
            )}

            {card.type === 'challenge' && (
              <div className="flex gap-2.5 mt-4">
                <button
                  onClick={() => setPhase('idle')}
                  className="flex-1 py-3 rounded-2xl text-sm font-medium bg-gray-50 text-gray-400 hover:bg-gray-100 transition-all border border-gray-100 cursor-pointer"
                >
                  Позже
                </button>
                <button
                  disabled={submitting}
                  onClick={handleChallengeAccept}
                  className={`flex-[2] py-3 rounded-2xl text-sm font-bold bg-primary text-gray-900 hover:brightness-95 transition-all cursor-pointer ${submitting ? 'opacity-60' : ''}`}
                >
                  Принять (+{card.reward_capital + card.reward_discipline + card.reward_knowledge} FI)
                </button>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <div className="flex items-center justify-between mb-3 pt-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-dark bg-primary px-3 py-1 rounded-full">
                {meta.label}
              </span>
              <span className="text-[13px] text-gray-900 font-bold bg-primary/15 px-2.5 py-1 rounded-full">+{card.reward_capital + card.reward_discipline + card.reward_knowledge} FI</span>
            </div>

            <p className="text-[14px] font-semibold text-dark leading-snug mb-1">{card.text}</p>
            {card.question && <p className="text-sm text-gray-500 leading-relaxed mb-4">{card.question}</p>}
            {!card.question && <div className="mb-4" />}

            <button
              onClick={() => setPhase('active')}
              className="w-full py-3 rounded-2xl text-sm font-bold bg-primary text-gray-900 hover:brightness-95 transition-all cursor-pointer"
            >
              {card.type === 'challenge' ? 'Принять челлендж' : 'Пройти квиз'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
