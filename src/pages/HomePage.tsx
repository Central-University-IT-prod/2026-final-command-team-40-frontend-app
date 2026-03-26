import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useScroll, useTransform, useMotionValueEvent } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { useGameStore, scorePercent } from '../store/useGameStore'
import { getLevelByIndex } from '../api/finindex'
import { getLeaderboard, type LeaderboardUser } from '../api/users'
import { getDailyHistory } from '../api/daily'
import type { DailyAssignment } from '../api/daily'
import { getMyPosts, deletePost, getMyFavorites, removeFavorite, type Post, type FavoriteItem } from '../api/feed'
import { updatePersonalization, updateUsername, type PostTagEnum } from '../api/auth'
import { topUpWallet, setSavingGoal } from '../api/wallet'
import Logo from '../components/Logo'
import SavingsProgress from '../components/SavingsProgress'
import FinIndexGauge from '../components/FinIndexGauge'
import AnimatedCounter from '../components/AnimatedCounter'
import BonusFeed from '../components/BonusFeed'
import PulseSidebar from '../components/PulseSidebar'
import ToastStack from '../components/ToastStack'
import FaqPage from '../components/FaqPage'
import { getAvatarUrl } from '../utils/avatar'
import { generateBoastText } from '../utils/boastTemplates'

const spring = { type: 'spring' as const, stiffness: 100, damping: 20 }

type DesktopPage = 'feed' | 'leagues' | 'profile' | 'faq'

export default function HomePage() {
  const { user, logout, needsOnboarding } = useAuth()
  const navigate = useNavigate()
  const store = useGameStore()
  const [focused, setFocused] = useState(false)
  const [page, setPage] = useState<DesktopPage>('feed')

  const { scrollY } = useScroll()

  useMotionValueEvent(scrollY, 'change', (y) => {
    setFocused(y > 50)
  })

  // Header glass effect — driven by scroll
  const headerBg = useTransform(
    scrollY,
    [0, 50],
    ['rgba(255,255,255,1)', 'rgba(255,255,255,0.8)']
  )
  const headerBlur = useTransform(scrollY, [0, 50], [0, 12])
  const headerBorder = useTransform(
    scrollY,
    [0, 50],
    ['rgba(235,237,240,1)', 'rgba(235,237,240,0.6)']
  )

  const headerFilter = useTransform(headerBlur, (v) => `blur(${v}px)`)
  const headerBorderBottom = useTransform(headerBorder, (c) => `1px solid ${c}`)

  const displayName = user?.username || user?.phone || ''

  useEffect(() => {
    store.init(user)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (needsOnboarding) {
      navigate('/onboarding', { replace: true })
    }
  }, [needsOnboarding, navigate])

  useEffect(() => {
    const context = page === 'feed' ? 'home' : 'other'
    ;(window as any).__pulseFeedContext = context
    window.dispatchEvent(new CustomEvent('pulse-feed-context-change', { detail: { context } }))
  }, [page])

  if (!store.initialized || needsOnboarding) return null

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      {/* Header — sticky glass */}
      <motion.header
        className="px-4 py-3 sticky top-0 z-30"
        style={{
          backgroundColor: headerBg,
          backdropFilter: headerFilter,
          WebkitBackdropFilter: headerFilter,
          borderBottom: headerBorderBottom,
        }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button onClick={() => setPage('feed')} className="cursor-pointer"><Logo /></button>
            <nav className="hidden sm:flex items-center gap-1">
              {([
                { key: 'feed', label: 'Лента' },
                { key: 'leagues', label: 'Лиги' },
                { key: 'profile', label: 'Профиль' },
                { key: 'faq', label: 'FAQ' },
              ] as const).map((item) => (
                <button
                  key={item.key}
                  onClick={() => setPage(item.key)}
                  className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all cursor-pointer ${
                    page === item.key
                      ? 'bg-gray-900 text-white'
                      : 'text-gray-400 hover:text-dark'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              {user?.is_admin && (
                <a
                  href="/admin"
                  className="px-3.5 py-1.5 rounded-full text-[13px] font-medium text-gray-400 hover:text-dark transition-all"
                >
                  Админка
                </a>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setPage('feed')}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <AnimatedCounter value={store.finIndex} className="text-sm font-bold text-dark" />
              <span className="text-[11px] text-gray-400">FI</span>
            </button>
            <button
              type="button"
              onClick={() => setPage('profile')}
              className="flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <img src={getAvatarUrl(user?.id || '', 28)} alt="Аватар" className="w-7 h-7 rounded-full ring-1 ring-gray-200" />
              <span className="text-sm text-gray-500 hidden sm:inline font-medium">{displayName}</span>
            </button>
          </div>
        </div>
      </motion.header>

      <div style={{ display: page === 'feed' ? 'block' : 'none' }}>
        <FeedPage
          user={user}
          store={store}
          displayName={displayName}
          focused={focused}
          onLeaguesClick={() => setPage('leagues')}
        />
      </div>

      <div style={{ display: page === 'leagues' ? 'block' : 'none' }}>
        <LeaguesPage user={user} store={store} />
      </div>

      <div style={{ display: page === 'profile' ? 'block' : 'none' }}>
        <ProfilePage user={user} store={store} displayName={displayName} logout={logout} />
      </div>

      <div style={{ display: page === 'faq' ? 'block' : 'none' }}>
        <FaqPage />
      </div>

      <ToastStack />
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// SIDEBAR TOP-UP (left sidebar, below savings progress)
// ═══════════════════════════════════════════════════════════════

function SidebarTopUp() {
  const { refreshUser } = useAuth()
  const { addToast, setPendingBoast } = useGameStore()
  const savingsLabel = useGameStore((s) => s.savingsLabel)
  const [amount, setAmount] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [success, setSuccess] = useState<{ amount: number; fi: number } | null>(null)

  const handleTopUp = useCallback(async () => {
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
      setShowForm(false)
      setSuccess({ amount: num, fi })
      refreshUser()
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Не удалось пополнить'
      addToast(msg, 'error')
    } finally {
      setSubmitting(false)
    }
  }, [amount, addToast, refreshUser])

  const handleBoast = () => {
    if (!success) return
    const text = generateBoastText(savingsLabel, success.amount, success.fi)
    setPendingBoast(text)
    setSuccess(null)
  }

  if (success) {
    return (
      <div className="flex flex-col items-center gap-3 py-2">
        <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center">
          <svg className="w-5 h-5 text-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <div className="text-center">
          <div className="text-[14px] font-bold text-dark">+{success.amount.toLocaleString('ru-RU')}₽</div>
          <div className="text-[11px] text-gray-400">в копилку</div>
        </div>
        <button
          onClick={handleBoast}
          className="w-full py-2.5 rounded-xl bg-primary text-dark text-[13px] font-bold hover:brightness-95 transition-all cursor-pointer"
        >
          Похвастаться
        </button>
        <button
          onClick={() => setSuccess(null)}
          className="text-[13px] text-gray-400 hover:text-dark transition-colors cursor-pointer"
        >
          Закрыть
        </button>
      </div>
    )
  }

  if (!showForm) {
    return (
      <button
        onClick={() => setShowForm(true)}
        className="w-full py-2.5 rounded-xl bg-primary text-dark text-[13px] font-bold hover:brightness-95 transition-all cursor-pointer"
      >
        Пополнить копилку
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        type="number"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Сумма ₽"
        className="w-full text-[13px] text-dark placeholder:text-gray-300 outline-none bg-gray-50 rounded-xl px-3 py-2 border border-gray-200"
        min={1}
      />
      <div className="flex gap-2">
        <button
          onClick={() => { setShowForm(false); setAmount('') }}
          className="flex-1 py-2 rounded-xl text-[13px] text-gray-400 hover:text-dark transition-colors cursor-pointer"
        >
          Отмена
        </button>
        <button
          onClick={handleTopUp}
          disabled={submitting || !amount || parseInt(amount, 10) <= 0}
          className="flex-1 py-2 rounded-xl bg-primary text-dark text-[13px] font-bold hover:brightness-95 transition-all cursor-pointer disabled:opacity-40"
        >
          {submitting ? '...' : 'Сохранить'}
        </button>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// FEED PAGE
// ═══════════════════════════════════════════════════════════════

function FeedPage({ user, store, displayName, focused, onLeaguesClick }: {
  user: any
  store: any
  displayName: string
  focused: boolean
  onLeaguesClick: () => void
}) {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex gap-8 relative">

        {/* LEFT SIDEBAR */}
        <motion.aside
          className="hidden lg:block w-72 shrink-0"
          animate={focused
            ? { x: -300, opacity: 0, pointerEvents: 'none' as const }
            : { x: 0, opacity: 1, pointerEvents: 'auto' as const }
          }
          transition={spring}
        >
          <div className="sticky top-20 flex flex-col gap-6">
            {/* Profile + FinIndex */}
            <div className="bg-white rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <img src={getAvatarUrl(user?.id || '', 40)} alt="" className="w-10 h-10 rounded-full" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-dark truncate">{displayName}</div>
                </div>
              </div>

              <FinIndexGauge
                finIndex={store.finIndex}
                discipline={store.discipline}
                knowledge={store.knowledge}
                capital={store.capital}
              />
            </div>

            {/* Savings + Top-up */}
            <div className="bg-white rounded-3xl p-6 shadow-sm">
              <SavingsProgress
                current={store.savings}
                goal={store.savingsGoal}
                label={store.savingsLabel}
              />
              <div className="mt-4">
                <SidebarTopUp />
              </div>
            </div>

          </div>
        </motion.aside>

        {/* CENTER */}
        <motion.main
          className="flex-1 min-w-0 flex flex-col gap-6"
          animate={focused
            ? { maxWidth: 1000 }
            : { maxWidth: 9999 }
          }
          transition={spring}
        >
          {/* Inline sidebar content when left sidebar is hidden (<1024px) */}
          <div className="lg:hidden bg-white rounded-3xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <img src={getAvatarUrl(user?.id || '', 40)} alt="" className="w-10 h-10 rounded-full" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-dark truncate">{displayName}</div>
              </div>
            </div>
            <FinIndexGauge
              finIndex={store.finIndex}
              discipline={store.discipline}
              knowledge={store.knowledge}
              capital={store.capital}
            />
            <div className="grid grid-cols-2 gap-4 mt-4">
              <SavingsProgress
                current={store.savings}
                goal={store.savingsGoal}
                label={store.savingsLabel}
              />
              <SidebarTopUp />
            </div>
          </div>

          <BonusFeed />

          {/* Inline PulseSidebar when right sidebar is hidden (<1280px) */}
          <div className="xl:hidden">
            <PulseSidebar onLeaguesClick={onLeaguesClick} />
          </div>
        </motion.main>

        {/* RIGHT SIDEBAR */}
        <motion.aside
          className="hidden xl:block w-72 shrink-0"
          animate={focused
            ? { x: 300, opacity: 0, pointerEvents: 'none' as const }
            : { x: 0, opacity: 1, pointerEvents: 'auto' as const }
          }
          transition={spring}
        >
          <div className="sticky top-20">
            <PulseSidebar onLeaguesClick={onLeaguesClick} />
          </div>
        </motion.aside>

      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// LEAGUES PAGE
// ═══════════════════════════════════════════════════════════════

function LeaguesPage({ user, store }: { user: any; store: any }) {
  const [leaders, setLeaders] = useState<LeaderboardUser[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getLeaderboard(50)
      .then(setLeaders)
      .catch((e) => console.error('[leagues] load error', e))
      .finally(() => setLoading(false))
  }, [])

  const userRank = leaders.findIndex((l) => l.id === user?.id)

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Profile summary */}
      <div className="bg-white rounded-3xl p-6 shadow-sm mb-4">
        <div className="flex items-center gap-5">
          <img src={getAvatarUrl(user?.id || '', 56)} alt="" className="w-14 h-14 rounded-full" />
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <span className="text-[28px] font-bold text-gray-900 tabular-nums">{store.finIndex}</span>
              <span className="text-[13px] text-gray-400">FI</span>
              <span className="text-[13px] font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">
                Ур. {store.level.number} · {store.level.title}
              </span>
            </div>
            <div className="flex gap-6 mt-2">
              <MetricMini label="Дисциплина" value={store.discipline} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} />
              <MetricMini label="Знания" value={store.knowledge} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} />
              <MetricMini label="Капитал" value={store.capital} discipline={store.discipline} knowledge={store.knowledge} capital={store.capital} />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-[16px] font-bold text-gray-900">Общий рейтинг</h3>
            {userRank >= 0 && (
              <span className="text-[13px] font-semibold text-dark bg-primary/15 px-3 py-1 rounded-full">
                #{userRank + 1}
              </span>
            )}
          </div>
          <p className="text-[13px] text-gray-400 mb-4">
            {userRank >= 0 ? `Ты на ${userRank + 1} месте среди участников` : 'Рейтинг по FinIndex'}
          </p>

          {loading ? (
            <div className="flex justify-center py-8">
              <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
            </div>
          ) : leaders.length === 0 ? (
            <p className="text-[13px] text-gray-400 text-center py-4">Пока нет участников</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {leaders.map((l, i) => {
                const isUser = l.id === user?.id
                const name = l.username || l.phone || '—'
                const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : null
                return (
                  <motion.div
                    key={l.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.02 }}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl ${
                      isUser ? 'bg-primary/8 border border-primary/15' : i % 2 === 0 ? 'bg-gray-50/50' : ''
                    }`}
                  >
                    <span className={`w-6 text-center text-[13px] font-bold ${isUser ? 'text-gray-900' : 'text-gray-400'}`}>
                      {medal || (i + 1)}
                    </span>
                    <img src={getAvatarUrl(l.id)} alt="" className={`w-9 h-9 rounded-full ${isUser ? 'ring-2 ring-primary' : ''}`} />
                    <div className="flex-1 min-w-0">
                      <span className={`text-[14px] font-semibold truncate block ${isUser ? 'text-gray-900' : 'text-gray-600'}`}>
                        {isUser ? 'Вы' : name}
                      </span>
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

function MetricMini({ label, value, discipline, knowledge, capital }: { label: string; value: number; discipline: number; knowledge: number; capital: number }) {
  const pct = scorePercent(value, discipline, knowledge, capital)
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-gray-400">{label}</span>
      <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[11px] font-semibold text-gray-500">{value}</span>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// PROFILE PAGE
// ═══════════════════════════════════════════════════════════════

function formatTimeAgo(dateStr: string): string {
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

function ProfilePage({ user, store, displayName, logout }: {
  user: any
  store: any
  displayName: string
  logout: () => void
}) {
  const { addToast } = useGameStore()
  const { refreshUser } = useAuth()
  const [myPosts, setMyPosts] = useState<Post[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [favorites, setFavorites] = useState<FavoriteItem[]>([])
  const [favsLoading, setFavsLoading] = useState(true)
  const [removingFavId, setRemovingFavId] = useState<string | null>(null)
  const [history, setHistory] = useState<DailyAssignment[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)

  // Settings state
  const [selected, setSelected] = useState<Set<PostTagEnum>>(() => new Set(user?.personalization ?? []))
  const [savingTags, setSavingTags] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState(user?.username || '')
  const [savingName, setSavingName] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  const toggleInterest = useCallback((tag: PostTagEnum) => {
    setSelected((prev) => {
      const n = new Set(prev)
      n.has(tag) ? n.delete(tag) : n.add(tag)
      const arr = Array.from(n)
      setSavingTags(true)
      updatePersonalization(arr)
        .then(() => refreshUser())
        .finally(() => setSavingTags(false))
      return n
    })
  }, [refreshUser])

  useEffect(() => {
    getMyPosts()
      .then(setMyPosts)
      .catch((e) => console.error('[profile] my posts error', e))
      .finally(() => setPostsLoading(false))
    getMyFavorites()
      .then(setFavorites)
      .catch((e) => console.error('[profile] favorites error', e))
      .finally(() => setFavsLoading(false))
    getDailyHistory()
      .then(setHistory)
      .catch((e) => console.error('[profile] history error', e))
      .finally(() => setHistoryLoading(false))
  }, [])

  const myTextPosts = myPosts.filter((p) => p.type !== 'ugc_quiz')
  const myQuizPosts = myPosts.filter((p) => p.type === 'ugc_quiz' && p.poll_data?.question?.trim())

  const handleRemoveFav = async (favId: string) => {
    setRemovingFavId(favId)
    try {
      await removeFavorite(favId)
      setFavorites((prev) => prev.filter((f) => f.id !== favId))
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

  const [profileTab, setProfileTab] = useState<'posts' | 'quizzes' | 'favorites' | 'history' | 'settings'>('posts')

  const tabItems = [
    { key: 'posts' as const, label: 'Мои посты', count: myTextPosts.length },
    { key: 'quizzes' as const, label: 'Мои квизы', count: myQuizPosts.length },
    { key: 'favorites' as const, label: 'Избранное', count: favorites.length },
    { key: 'history' as const, label: 'Вопросы дня', count: history.length },
    { key: 'settings' as const, label: 'Настройки', count: 0 },
  ]

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Hero card */}
      <div className="bg-white rounded-3xl p-6 shadow-sm mb-4">
        <div className="flex items-center gap-5 mb-6">
          <img src={getAvatarUrl(user?.id || '', 64)} alt="" className="w-16 h-16 rounded-full ring-2 ring-primary/20" />
          <div className="flex-1">
            <div className="text-[18px] font-bold text-gray-900">{displayName}</div>
            <div className="text-[13px] text-gray-400">Ур. {store.level.number}: {store.level.title}</div>
          </div>
          <div className="text-right">
            <div className="text-[28px] font-bold text-gray-900 leading-none">{store.finIndex}</div>
            <div className="text-[11px] text-gray-400 mt-1">FinIndex</div>
          </div>
        </div>

        {/* Metrics inline */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          {([
            { label: 'Дисциплина', value: store.discipline },
            { label: 'Знания', value: store.knowledge },
            { label: 'Капитал', value: store.capital },
          ] as const).map((m) => {
            const pct = scorePercent(m.value, store.discipline, store.knowledge, store.capital)
            return (
              <div key={m.label} className="bg-gray-50 rounded-2xl p-3 text-center">
                <div className="text-[16px] font-bold text-gray-900">{m.value}</div>
                <div className="text-[11px] text-gray-400 mb-2">{m.label}</div>
                <div className="h-1.5 rounded-full bg-gray-200 overflow-hidden">
                  <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
                </div>
              </div>
            )
          })}
        </div>

        {/* Savings + goal editor */}
        <SavingsGoalBlock savings={store.savings} savingsGoal={store.savingsGoal} savingsLabel={store.savingsLabel} />
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-3xl shadow-sm overflow-hidden">
        <div className="flex border-b border-gray-100">
          {tabItems.map((t) => (
            <button
              key={t.key}
              onClick={() => setProfileTab(t.key)}
              className={`flex-1 py-3 text-[13px] font-medium transition-all cursor-pointer relative ${
                profileTab === t.key ? 'text-gray-900' : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              {t.label}
              {t.count > 0 && (
                <span className={`ml-1 text-[11px] ${profileTab === t.key ? 'text-gray-400' : 'text-gray-300'}`}>
                  {t.count}
                </span>
              )}
              {profileTab === t.key && (
                <motion.div layoutId="profileTab" className="absolute bottom-0 left-2 right-2 h-0.5 bg-gray-900 rounded-full" />
              )}
            </button>
          ))}
        </div>

        <div className="p-5">
          {/* Posts */}
          {profileTab === 'posts' && (
            postsLoading ? (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              </div>
            ) : myTextPosts.length === 0 ? (
              <p className="text-[13px] text-gray-400 text-center py-8">Вы ещё не написали ни одного поста</p>
            ) : (
              <div className="flex flex-col gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                {myTextPosts.map((p) => (
                  <div key={p.id} className="p-4 bg-gray-50 rounded-2xl">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-semibold text-gray-900 mb-0.5">{p.topic}</div>
                        <p className="text-[13px] text-gray-500 leading-relaxed line-clamp-2">{p.content}</p>
                        <span className="text-[11px] text-gray-300 mt-1 block">{formatTimeAgo(p.created_at)}</span>
                      </div>
                      <button
                        onClick={() => handleDeletePost(p.id)}
                        disabled={deletingId === p.id}
                        className="shrink-0 p-1.5 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-all cursor-pointer disabled:opacity-40"
                        title="Удалить пост"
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
            )
          )}

          {/* Quizzes */}
          {profileTab === 'quizzes' && (
            postsLoading ? (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              </div>
            ) : myQuizPosts.length === 0 ? (
              <p className="text-[13px] text-gray-400 text-center py-8">Вы еще не создавали своих квизов</p>
            ) : (
              <div className="flex flex-col gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                {myQuizPosts.map((p) => (
                  <div key={p.id} className="p-4 bg-gray-50 rounded-2xl">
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
                        <span className="text-[11px] text-gray-300 mt-1 block">{formatTimeAgo(p.created_at)}</span>
                      </div>
                      <button
                        onClick={() => handleDeletePost(p.id)}
                        disabled={deletingId === p.id}
                        className="shrink-0 p-1.5 rounded-lg text-gray-300 hover:text-red-500 hover:bg-red-50 transition-all cursor-pointer disabled:opacity-40"
                        title="Удалить пост"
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
            )
          )}

          {/* Favorites */}
          {profileTab === 'favorites' && (
            favsLoading ? (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              </div>
            ) : favorites.length === 0 ? (
              <p className="text-[13px] text-gray-400 text-center py-8">Нажмите закладку на посте, чтобы сохранить</p>
            ) : (
              <div className="flex flex-col gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                {favorites.map((fav) => {
                  const p = fav.post_user?.post
                  if (!p) return null
                  return (
                    <div key={fav.id} className="p-4 bg-gray-50 rounded-2xl">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="text-[13px] font-semibold text-gray-900 mb-0.5">{p.topic}</div>
                          <p className="text-[13px] text-gray-500 leading-relaxed line-clamp-2">{p.content}</p>
                          <span className="text-[11px] text-gray-300 mt-1 block">{formatTimeAgo(p.created_at)}</span>
                        </div>
                        <button
                          onClick={() => handleRemoveFav(fav.id)}
                          disabled={removingFavId === fav.id}
                          className="shrink-0 p-1.5 rounded-lg text-primary hover:text-gray-300 transition-all cursor-pointer disabled:opacity-40"
                          title="Убрать из избранного"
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
                  )
                })}
              </div>
            )
          )}

          {/* History */}
          {profileTab === 'history' && (
            historyLoading ? (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              </div>
            ) : history.length === 0 ? (
              <p className="text-[13px] text-gray-400 text-center py-8">Пока нет завершённых челленджей</p>
            ) : (
              <div className="flex flex-col gap-2.5 max-h-[420px] overflow-y-auto pr-1">
                {history.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 p-3.5 bg-gray-50 rounded-2xl">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${a.is_correct ? 'bg-primary/15' : 'bg-gray-100'}`}>
                      {a.is_correct ? (
                        <svg className="w-4 h-4 text-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <span className="text-[14px]">&#128161;</span>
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
            )
          )}

          {/* Settings */}
          {profileTab === 'settings' && (
            <div className="flex flex-col gap-5">
              {/* Username */}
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
                      className="px-4 py-2 rounded-xl bg-primary text-dark text-[13px] font-bold hover:brightness-95 transition-all cursor-pointer disabled:opacity-40"
                    >
                      {savingName ? '...' : 'OK'}
                    </button>
                    <button
                      onClick={() => { setEditingName(false); setNameInput(user?.username || '') }}
                      className="px-3 py-2 rounded-xl text-[13px] text-gray-400 hover:text-dark transition-colors cursor-pointer"
                    >
                      Отмена
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setEditingName(true)}
                    className="flex items-center justify-between w-full group cursor-pointer"
                  >
                    <span className="text-[13px] text-gray-700 font-medium">{user?.username || 'Не задано'}</span>
                    <svg className="w-4 h-4 text-gray-300 group-hover:text-gray-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Interests */}
              <div>
                <h3 className="text-[13px] font-semibold text-gray-900 mb-1">Мои интересы</h3>
                <p className="text-[11px] text-gray-400 mb-3">Настраивает ленту под тебя</p>
                <div className="flex flex-wrap gap-2">
                  {TAG_LABELS.map(({ tag, label }) => (
                    <button
                      key={tag}
                      onClick={() => toggleInterest(tag)}
                      disabled={savingTags}
                      className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all cursor-pointer disabled:opacity-60 ${
                        selected.has(tag) ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Logout */}
              <button
                onClick={() => setShowLogoutConfirm(true)}
                className="w-full py-3 rounded-2xl text-[14px] font-semibold text-[#F44336] bg-red-50 hover:bg-red-100 transition-colors cursor-pointer"
              >
                Выйти из аккаунта
              </button>
            </div>
          )}
        </div>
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
                  className="flex-1 py-3 rounded-xl bg-gray-100 text-[14px] font-medium text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  onClick={logout}
                  className="flex-1 py-3 rounded-xl bg-[#F44336] text-[14px] font-medium text-white hover:bg-[#E53935] transition-colors cursor-pointer"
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
  { tag: 'INVEST_BASICS', label: 'База инвестиций' },
  { tag: 'EMERGENCY_FUND', label: 'Подушка безопасности' },
  { tag: 'SAVINGS', label: 'Экономия' },
]


function SavingsGoalBlock({ savings, savingsGoal, savingsLabel }: { savings: number; savingsGoal: number; savingsLabel: string }) {
  const { addToast } = useGameStore()
  const { refreshUser } = useAuth()
  const [editing, setEditing] = useState(false)
  const [goalInput, setGoalInput] = useState(String(savingsGoal))
  const [labelInput, setLabelInput] = useState(savingsLabel)
  const [saving, setSaving] = useState(false)

  const pct = Math.round((savings / (savingsGoal || 1)) * 100)

  const handleSave = async () => {
    const goal = parseInt(goalInput, 10)
    if (!goal || goal <= 0 || !labelInput.trim()) return
    setSaving(true)
    try {
      await setSavingGoal(goal, labelInput.trim())
      useGameStore.setState({ savingsGoal: goal, savingsLabel: labelInput.trim() })
      await refreshUser()
      setEditing(false)
      addToast('Цель обновлена', 'success')
    } catch {
      addToast('Не удалось обновить цель', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <div className="bg-gray-50 rounded-2xl p-4">
        <div className="text-[13px] font-semibold text-gray-900 mb-3">Изменить цель</div>
        <div className="flex flex-col gap-2.5">
          <input
            type="text"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            placeholder="Название цели"
            maxLength={500}
            className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-[13px] text-gray-900 outline-none focus:border-primary transition-colors"
          />
          <input
            type="number"
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            placeholder="Сумма, ₽"
            min={1}
            className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-[13px] text-gray-900 outline-none focus:border-primary transition-colors"
          />
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving || !labelInput.trim() || !parseInt(goalInput, 10)}
              className="flex-1 py-2 rounded-xl bg-primary text-dark text-[13px] font-bold hover:brightness-95 transition-all cursor-pointer disabled:opacity-40"
            >
              {saving ? '...' : 'Сохранить'}
            </button>
            <button
              onClick={() => { setEditing(false); setGoalInput(String(savingsGoal)); setLabelInput(savingsLabel) }}
              className="px-4 py-2 rounded-xl text-[13px] text-gray-400 hover:text-dark transition-colors cursor-pointer"
            >
              Отмена
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className="w-full flex items-center gap-3 bg-gray-50 rounded-2xl px-4 py-3 text-left hover:bg-gray-100 transition-colors cursor-pointer group"
    >
      <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
        <svg className="w-4 h-4 text-dark" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-semibold text-gray-900">{savings.toLocaleString('ru-RU')} / {savingsGoal.toLocaleString('ru-RU')}₽</div>
        <div className="text-[11px] text-gray-400">{savingsLabel}</div>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-gray-400">{pct}%</span>
        <svg className="w-3.5 h-3.5 text-gray-300 group-hover:text-gray-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
      </div>
    </button>
  )
}

