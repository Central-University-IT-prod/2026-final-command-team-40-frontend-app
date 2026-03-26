import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  changeUserAdminStatus,
  createDailyCard,
  createPost,
  getDailyCardsAll,
  getSystemPostsAll,
  getUsersAll,
  type AdminUser,
  type CreateDailyCardPayload,
  type CreatePostPayload,
} from '../api/admin'
import type { CardType, DailyCard, Grade } from '../api/daily'
import type { Post } from '../api/feed'

type Tab = 'users' | 'posts' | 'daily'
type PostType = 'education' | 'system_quiz' | 'interaction_with_wallet'
type UserRoleFilter = 'all' | 'admins' | 'users'

const PAGE_SIZE = 50

const POST_TYPES: { value: PostType; label: string; description: string }[] = [
  { value: 'education', label: 'Обучение', description: 'Микроурок: факт -> объяснение -> вывод' },
  { value: 'system_quiz', label: 'Квиз', description: 'Квиз в ленте (необязательный, для вовлеченных)' },
  { value: 'interaction_with_wallet', label: 'Интерактив с кошельком', description: 'Призыв к действию' },
]

const GRADES: { value: Grade; label: string }[] = [
  { value: 'noob', label: 'Новичок' },
  { value: 'junior', label: 'Джуниор' },
  { value: 'middle', label: 'Мидл' },
  { value: 'senior', label: 'Сеньор' },
]

const CARD_TYPES: { value: CardType; label: string; hint: string }[] = [
  { value: 'quiz', label: 'Quiz', hint: 'Есть вопрос и правильный ответ' },
  { value: 'challenge', label: 'Challenge', hint: 'Без вопросов и вариантов' },
]

const CATEGORIES = [
  { value: 'inflation', label: 'Инфляция' },
  { value: 'discipline', label: 'Дисциплина' },
  { value: 'savings', label: 'Сбережения' },
  { value: 'investing', label: 'Инвестиции' },
  { value: 'budgeting', label: 'Бюджет' },
  { value: 'credit', label: 'Кредиты' },
  { value: 'taxes', label: 'Налоги' },
]

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-gray-200 focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none text-sm text-dark bg-white transition-all'
const selectCls = inputCls + ' appearance-none cursor-pointer'
const labelCls = 'text-[13px] font-medium text-gray-600'
const btnPrimary = 'px-5 py-2.5 text-sm font-bold text-dark bg-primary rounded-xl hover:brightness-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer'
const btnSecondary = 'px-4 py-2.5 text-sm font-medium text-gray-500 bg-gray-50 rounded-xl border border-gray-200 hover:bg-gray-100 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'

function formatDate(value?: string): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('users')

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <header className="bg-white border-b border-gray-200/80 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a
              href="/app"
              className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
            >
              <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </a>
            <div>
              <h1 className="text-lg font-bold text-dark">Панель управления</h1>
              <p className="text-xs text-gray-400 mt-0.5">Пользователи, системные посты и daily-карточки</p>
            </div>
          </div>
          <div className="flex gap-1 bg-gray-100 p-1 rounded-xl overflow-x-auto">
            <button
              onClick={() => setTab('users')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap ${tab === 'users' ? 'bg-white text-dark shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
            >
              Пользователи
            </button>
            <button
              onClick={() => setTab('posts')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap ${tab === 'posts' ? 'bg-white text-dark shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
            >
              Посты
            </button>
            <button
              onClick={() => setTab('daily')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap ${tab === 'daily' ? 'bg-white text-dark shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
            >
              Daily-карточки
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-6">
        {tab === 'users' && <UsersTab />}
        {tab === 'posts' && <PostsTab />}
        {tab === 'daily' && <DailyTab />}
      </main>
    </div>
  )
}

function UsersTab() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<UserRoleFilter>('all')
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null)

  const loadUsers = async (nextOffset = offset) => {
    setLoading(true)
    setError('')
    try {
      const data = await getUsersAll(nextOffset, PAGE_SIZE)
      setUsers(data)
      setOffset(nextOffset)
      setHasMore(data.length === PAGE_SIZE)
    } catch (err) {
      console.error('[admin] load users error', err)
      setError('Не удалось загрузить пользователей')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadUsers(0)
  }, [])

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter((user) => {
      const roleMatch =
        roleFilter === 'all' ||
        (roleFilter === 'admins' && user.is_admin) ||
        (roleFilter === 'users' && !user.is_admin)

      if (!roleMatch) return false
      if (!q) return true

      return [user.username ?? '', user.phone, user.id]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [users, search, roleFilter])

  const adminCount = users.filter((u) => u.is_admin).length

  const toggleAdmin = async (user: AdminUser) => {
    setUpdatingUserId(user.id)
    setError('')
    try {
      const updated = await changeUserAdminStatus(user.id, !user.is_admin)
      setUsers((prev) => prev.map((item) => (item.id === user.id ? { ...item, ...updated } : item)))
    } catch (err) {
      console.error('[admin] change admin status error', err)
      setError('Не удалось изменить статус администратора')
    } finally {
      setUpdatingUserId(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-gray-100">
          <p className="text-xs text-gray-400">Пользователи на странице</p>
          <p className="text-2xl font-bold text-dark mt-1">{users.length}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100">
          <p className="text-xs text-gray-400">Администраторы</p>
          <p className="text-2xl font-bold text-dark mt-1">{adminCount}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100">
          <p className="text-xs text-gray-400">Offset</p>
          <p className="text-2xl font-bold text-dark mt-1">{offset}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-gray-100 flex flex-col gap-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-sm font-bold text-dark uppercase tracking-wider">Пользователи</h2>
            <p className="text-xs text-gray-400 mt-1">GET /users/all, POST /users/change-admin-status</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => void loadUsers(offset)} className={btnSecondary}>
              Обновить
            </button>
            <button
              onClick={() => void loadUsers(Math.max(offset - PAGE_SIZE, 0))}
              disabled={loading || offset === 0}
              className={btnSecondary}
            >
              Назад
            </button>
            <button
              onClick={() => void loadUsers(offset + PAGE_SIZE)}
              disabled={loading || !hasMore}
              className={btnSecondary}
            >
              Вперед
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск: username, телефон, id"
            className={inputCls + ' md:col-span-2'}
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRoleFilter)}
            className={selectCls}
          >
            <option value="all">Все роли</option>
            <option value="admins">Только админы</option>
            <option value="users">Только пользователи</option>
          </select>
        </div>

        {error && <p className="text-sm text-red-500 bg-red-50 px-4 py-2.5 rounded-xl">{error}</p>}

        {loading ? (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <p className="text-sm text-gray-400">Пользователи не найдены</p>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredUsers.map((user) => (
              <div key={user.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-gray-900 truncate">
                      {user.username?.trim() || 'Без имени'}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">{user.phone}</div>
                    <div className="text-[11px] text-gray-400 mt-1 break-all">ID: {user.id}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleAdmin(user)}
                    disabled={updatingUserId === user.id}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer disabled:cursor-not-allowed ${
                      user.is_admin
                        ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {updatingUserId === user.id
                      ? 'Сохраняю...'
                      : user.is_admin
                      ? 'Снять админа'
                      : 'Назначить админом'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 text-[11px] text-gray-500">
                  <div className="bg-white rounded-lg px-2 py-1.5 border border-gray-100">Опыт: {user.experience ?? 0}</div>
                  <div className="bg-white rounded-lg px-2 py-1.5 border border-gray-100">Знания: {user.knowledge_score ?? 0}</div>
                  <div className="bg-white rounded-lg px-2 py-1.5 border border-gray-100">Дисциплина: {user.discipline_score ?? 0}</div>
                  <div className="bg-white rounded-lg px-2 py-1.5 border border-gray-100">Капитал: {user.capital_score ?? 0}</div>
                </div>

                <div className="text-[11px] text-gray-400 mt-2 flex items-center justify-between">
                  <span className={`font-medium ${user.is_admin ? 'text-red-500' : 'text-gray-400'}`}>
                    {user.is_admin ? 'Роль: администратор' : 'Роль: пользователь'}
                  </span>
                  <span>Создан: {formatDate(user.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function PostsTab() {
  const [showForm, setShowForm] = useState(true)
  const [posts, setPosts] = useState<Post[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [postsError, setPostsError] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [search, setSearch] = useState('')

  const loadPosts = async (nextOffset = offset) => {
    setPostsLoading(true)
    setPostsError('')
    try {
      const data = await getSystemPostsAll(nextOffset, PAGE_SIZE)
      setPosts(data)
      setOffset(nextOffset)
      setHasMore(data.length === PAGE_SIZE)
    } catch (err) {
      console.error('[admin] load system posts error', err)
      setPostsError('Не удалось загрузить системные посты')
    } finally {
      setPostsLoading(false)
    }
  }

  useEffect(() => {
    void loadPosts(0)
  }, [])

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return posts
    return posts.filter((post) => `${post.topic} ${post.content}`.toLowerCase().includes(q))
  }, [posts, search])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-sm font-bold text-dark uppercase tracking-wider">Посты</h2>
          <p className="text-xs text-gray-400 mt-1">GET /posts/system/all, POST /posts/system</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => void loadPosts(offset)} className={btnSecondary}>
            Обновить
          </button>
          <button onClick={() => setShowForm((prev) => !prev)} className={btnSecondary}>
            {showForm ? 'Скрыть форму' : 'Показать форму'}
          </button>
          <button
            onClick={() => void loadPosts(Math.max(offset - PAGE_SIZE, 0))}
            disabled={postsLoading || offset === 0}
            className={btnSecondary}
          >
            Назад
          </button>
          <button
            onClick={() => void loadPosts(offset + PAGE_SIZE)}
            disabled={postsLoading || !hasMore}
            className={btnSecondary}
          >
            Вперед
          </button>
        </div>
      </div>

      {showForm && (
        <PostForm
          onCreated={() => {
            setShowForm(false)
            void loadPosts(0)
          }}
        />
      )}

      <div className="bg-white rounded-2xl p-6 border border-gray-100 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-bold text-dark">Системные посты</h3>
          <span className="text-xs text-gray-400">Offset: {offset}</span>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по теме и тексту"
          className={inputCls}
        />

        {postsLoading ? (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          </div>
        ) : postsError ? (
          <p className="text-sm text-red-500 bg-red-50 px-4 py-2.5 rounded-xl">{postsError}</p>
        ) : filteredPosts.length === 0 ? (
          <p className="text-sm text-gray-400">Пока нет системных постов</p>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredPosts.map((post) => (
              <div key={post.id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                <div className="flex items-center justify-between text-[11px] text-gray-400 mb-2">
                  <span>
                    {POST_TYPES.find((t) => t.value === post.type)?.label || post.type}
                    {' • '}
                    {GRADES.find((g) => g.value === post.grade)?.label || post.grade}
                  </span>
                  <span className="font-semibold text-gray-500">{post.reward_experience ?? 0} FI</span>
                </div>
                <div className="text-[14px] font-semibold text-gray-900 mb-1">{post.topic}</div>
                <p className="text-[12px] text-gray-500 leading-relaxed">{post.content}</p>
                {post.poll_data && (
                  <div className="text-[11px] text-gray-400 mt-2">
                    Опрос: {post.poll_data.question || 'Без текста вопроса'} ({Array.isArray(post.poll_data.options) ? post.poll_data.options.length : 0} вариантов)
                  </div>
                )}
                <div className="text-[11px] text-gray-400 mt-2">Создан: {formatDate(post.created_at)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function PostForm({ onCreated }: { onCreated: () => void }) {
  const [type, setType] = useState<PostType>('education')
  const [topic, setTopic] = useState('')
  const [content, setContent] = useState('')
  const [grade, setGrade] = useState<Grade>('noob')
  const [rewardExp, setRewardExp] = useState('0')
  const [hasPoll, setHasPoll] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [correctId, setCorrectId] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const selectedPostType = POST_TYPES.find((item) => item.value === type)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    if (!topic.trim() || !content.trim()) {
      setError('Заполните тему и текст')
      return
    }

    const needsPoll = type === 'system_quiz' || (type === 'education' && hasPoll)

    if (needsPoll && (!pollQuestion.trim() || pollOptions.some((o) => !o.trim()))) {
      setError('Заполните вопрос и все варианты опроса')
      return
    }

    if (needsPoll && correctId === null) {
      setError('Выберите правильный ответ')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const payload: CreatePostPayload = {
        type,
        topic: topic.trim(),
        content: content.trim(),
        grade,
        reward_experience: Number(rewardExp || 0),
        poll_data: needsPoll
          ? {
              question: pollQuestion.trim(),
              options: pollOptions.map((opt, id) => ({ id, text: opt.trim() })),
              correct_id: correctId,
            }
          : null,
      }

      await createPost(payload)
      onCreated()
    } catch (err) {
      console.error('[admin] create post error', err)
      setError('Ошибка при создании поста')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 border border-gray-100 flex flex-col gap-4">
      <h3 className="text-sm font-bold text-dark">Новый системный пост</h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Тип</label>
          <select
            value={type}
            onChange={(e) => {
              const nextType = e.target.value as PostType
              setType(nextType)
              if (nextType === 'system_quiz' && correctId === null) setCorrectId(0)
            }}
            className={selectCls}
          >
            {POST_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-gray-400">{selectedPostType?.description}</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Уровень</label>
          <select value={grade} onChange={(e) => setGrade(e.target.value as Grade)} className={selectCls}>
            {GRADES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelCls}>Заголовок</label>
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Например: Как сократить импульсивные траты"
          className={inputCls}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelCls}>Текст поста</label>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          placeholder="Основной текст поста..."
          className={inputCls + ' resize-none'}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelCls}>Награда (FI)</label>
        <input
          type="number"
          value={rewardExp}
          onChange={(e) => setRewardExp(e.target.value)}
          min={0}
          max={100}
          className={inputCls + ' w-40'}
        />
      </div>

      {type === 'education' && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const next = !hasPoll
              setHasPoll(next)
              if (next && correctId === null) setCorrectId(0)
            }}
            className={`w-10 h-6 rounded-full transition-colors cursor-pointer ${hasPoll ? 'bg-primary' : 'bg-gray-200'}`}
          >
            <div className={`w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${hasPoll ? 'translate-x-4.5' : 'translate-x-0.5'}`} />
          </button>
          <span className="text-sm text-gray-600">Добавить опрос к обучающему посту</span>
        </div>
      )}

      {(type === 'system_quiz' || (type === 'education' && hasPoll)) && (
        <div className="bg-gray-50 rounded-xl p-4 flex flex-col gap-3 border border-gray-100">
          <div className="flex flex-col gap-1.5">
            <label className={labelCls}>Вопрос</label>
            <input
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder="Вопрос опроса"
              className={inputCls}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className={labelCls}>Варианты</label>
            {pollOptions.map((opt, index) => (
              <div key={index} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCorrectId(index)}
                  className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[12px] font-semibold transition-all ${
                    correctId === index
                      ? 'bg-primary text-dark border-primary'
                      : 'bg-white text-gray-400 border-gray-200 hover:text-gray-600'
                  }`}
                  title={correctId === index ? 'Верный' : 'Сделать верным'}
                  aria-label={correctId === index ? 'Верный ответ' : 'Сделать ответ верным'}
                  aria-pressed={correctId === index}
                >
                  {correctId === index ? '✓' : ''}
                </button>
                <input
                  value={opt}
                  onChange={(e) => {
                    const next = [...pollOptions]
                    next[index] = e.target.value
                    setPollOptions(next)
                  }}
                  placeholder={`Вариант ${index + 1}`}
                  className={inputCls + ' flex-1'}
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPollOptions(pollOptions.filter((_, i) => i !== index))
                      if (correctId === index) setCorrectId(null)
                      else if (correctId !== null && index < correctId) setCorrectId(correctId - 1)
                    }}
                    className="text-xs text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    Удалить
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setPollOptions([...pollOptions, ''])}
              className="text-xs font-medium text-gray-500 hover:text-gray-700 self-start cursor-pointer"
            >
              + Добавить вариант
            </button>
            <p className="text-[11px] text-gray-400">
              {type === 'system_quiz' ? 'Выберите правильный ответ (обязательно)' : 'Выберите один верный ответ'}
            </p>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-500 bg-red-50 px-4 py-2.5 rounded-xl">{error}</p>}

      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={submitting} className={btnPrimary}>
          {submitting ? 'Создаю...' : 'Создать пост'}
        </button>
      </div>
    </form>
  )
}

function DailyTab() {
  const [showForm, setShowForm] = useState(true)
  const [cards, setCards] = useState<DailyCard[]>([])
  const [cardsLoading, setCardsLoading] = useState(true)
  const [cardsError, setCardsError] = useState('')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)

  const loadCards = async (nextOffset = offset) => {
    setCardsLoading(true)
    setCardsError('')
    try {
      const data = await getDailyCardsAll(nextOffset, PAGE_SIZE)
      setCards(data)
      setOffset(nextOffset)
      setHasMore(data.length === PAGE_SIZE)
    } catch (err) {
      console.error('[admin] load daily cards error', err)
      setCardsError('Не удалось загрузить daily-карточки')
    } finally {
      setCardsLoading(false)
    }
  }

  useEffect(() => {
    void loadCards(0)
  }, [])

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return cards
    return cards.filter((card) => `${card.text} ${card.question ?? ''} ${card.category}`.toLowerCase().includes(q))
  }, [cards, search])

  const challenges = filteredCards.filter((card) => card.type === 'challenge')
  const quizzes = filteredCards.filter((card) => card.type === 'quiz')

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-sm font-bold text-dark uppercase tracking-wider">Daily-карточки</h2>
          <p className="text-xs text-gray-400 mt-1">GET /daily/cards?offset=0&limit=50, POST /daily/cards</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => void loadCards(offset)} className={btnSecondary}>
            Обновить
          </button>
          <button onClick={() => setShowForm((prev) => !prev)} className={btnSecondary}>
            {showForm ? 'Скрыть форму' : 'Показать форму'}
          </button>
          <button
            onClick={() => void loadCards(Math.max(offset - PAGE_SIZE, 0))}
            disabled={cardsLoading || offset === 0}
            className={btnSecondary}
          >
            Назад
          </button>
          <button
            onClick={() => void loadCards(offset + PAGE_SIZE)}
            disabled={cardsLoading || !hasMore}
            className={btnSecondary}
          >
            Вперед
          </button>
        </div>
      </div>

      {showForm && (
        <DailyCardForm
          onCreated={() => {
            setShowForm(false)
            void loadCards(0)
          }}
        />
      )}

      <div className="bg-white rounded-2xl p-6 border border-gray-100 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-dark">Каталог daily-карточек</h3>
          <span className="text-xs text-gray-400">Offset: {offset}, на странице: {cards.length}</span>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по тексту, вопросу, категории"
          className={inputCls}
        />

        {cardsLoading ? (
          <div className="flex justify-center py-6">
            <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          </div>
        ) : cardsError ? (
          <p className="text-sm text-red-500 bg-red-50 px-4 py-2.5 rounded-xl">{cardsError}</p>
        ) : filteredCards.length === 0 ? (
          <p className="text-sm text-gray-400">Пока нет daily-карточек</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-gray-50 rounded-2xl border border-gray-100 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-dark">Challenge</h4>
                <span className="text-xs text-gray-400">{challenges.length}</span>
              </div>
              {challenges.length === 0 ? (
                <p className="text-sm text-gray-400">Нет карточек</p>
              ) : (
                <div className="flex flex-col gap-2 max-h-[520px] overflow-auto pr-1">
                  {challenges.map((card) => (
                    <div key={card.id} className="rounded-xl border border-gray-200 bg-white p-3">
                      <div className="text-[11px] text-gray-400 mb-1">
                        {CATEGORIES.find((c) => c.value === card.category)?.label || card.category}
                        {' • '}
                        {GRADES.find((g) => g.value === card.grade)?.label || card.grade}
                      </div>
                      <div className="text-sm font-semibold text-gray-900">{card.text}</div>
                      <div className="text-[11px] text-gray-500 mt-2">
                        +{card.reward_knowledge} зн. / +{card.reward_discipline} дисц. / +{card.reward_capital} кап.
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-gray-50 rounded-2xl border border-gray-100 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-dark">Quiz</h4>
                <span className="text-xs text-gray-400">{quizzes.length}</span>
              </div>
              {quizzes.length === 0 ? (
                <p className="text-sm text-gray-400">Нет карточек</p>
              ) : (
                <div className="flex flex-col gap-2 max-h-[520px] overflow-auto pr-1">
                  {quizzes.map((card) => (
                    <div key={card.id} className="rounded-xl border border-gray-200 bg-white p-3">
                      <div className="text-[11px] text-gray-400 mb-1">
                        {CATEGORIES.find((c) => c.value === card.category)?.label || card.category}
                        {' • '}
                        {GRADES.find((g) => g.value === card.grade)?.label || card.grade}
                      </div>
                      <div className="text-sm font-semibold text-gray-900">{card.text}</div>
                      <p className="text-xs text-gray-500 mt-1">{card.question}</p>
                      <div className="text-[11px] text-gray-500 mt-2">Награда: {card.reward_experience} FI</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function DailyCardForm({ onCreated }: { onCreated: () => void }) {
  const [cardType, setCardType] = useState<CardType>('quiz')
  const [category, setCategory] = useState('savings')
  const [grade, setGrade] = useState<Grade>('noob')
  const [text, setText] = useState('')
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [correctIdx, setCorrectIdx] = useState(0)
  const [explanationCorrect, setExplanationCorrect] = useState('')
  const [explanationWrong, setExplanationWrong] = useState('')
  const [rewardExp, setRewardExp] = useState('5')
  const [rewardKnow, setRewardKnow] = useState('10')
  const [rewardDisc, setRewardDisc] = useState('5')
  const [rewardCap, setRewardCap] = useState('0')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const isQuiz = cardType === 'quiz'

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    if (!text.trim()) {
      setError('Заполните текст карточки')
      return
    }

    if (isQuiz && !question.trim()) {
      setError('Добавьте вопрос для квиза')
      return
    }

    if (isQuiz && options.some((o) => !o.trim())) {
      setError('Заполните все варианты ответа')
      return
    }

    if (!explanationCorrect.trim()) {
      setError('Заполните объяснение правильного ответа')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const payload: CreateDailyCardPayload = {
        type: cardType,
        category: category.trim(),
        grade,
        text: text.trim(),
        question: isQuiz ? question.trim() : null,
        options: isQuiz ? options.map((opt, id) => ({ id, text: opt.trim() })) : null,
        correct_option_id: isQuiz ? correctIdx : null,
        explanation_correct: explanationCorrect.trim(),
        explanation_wrong: explanationWrong.trim() || null,
        reward_experience: Number(rewardExp || 0),
        reward_knowledge: Number(rewardKnow || 0),
        reward_discipline: Number(rewardDisc || 0),
        reward_capital: Number(rewardCap || 0),
      }

      await createDailyCard(payload)
      onCreated()
    } catch (err) {
      console.error('[admin] create daily card error', err)
      setError('Ошибка при создании карточки')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 border border-gray-100 flex flex-col gap-4">
      <h3 className="text-sm font-bold text-dark">Новая daily-карточка</h3>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Тип</label>
          <select value={cardType} onChange={(e) => setCardType(e.target.value as CardType)} className={selectCls}>
            {CARD_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-gray-400">{CARD_TYPES.find((item) => item.value === cardType)?.hint}</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Уровень</label>
          <select value={grade} onChange={(e) => setGrade(e.target.value as Grade)} className={selectCls}>
            {GRADES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Категория</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls}>
            {CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelCls}>Текст карточки</label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="Описание задания или утверждение"
          className={inputCls + ' resize-none'}
        />
      </div>

      {isQuiz && (
        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Вопрос</label>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Вопрос к карточке"
            className={inputCls}
          />
        </div>
      )}

      {isQuiz && (
        <div className="bg-gray-50 rounded-xl p-4 flex flex-col gap-3 border border-gray-100">
          <label className={labelCls}>Варианты ответа</label>
          {options.map((opt, index) => (
            <div key={index} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCorrectIdx(index)}
                className={`w-7 h-7 rounded-lg border flex items-center justify-center text-[12px] font-semibold transition-all ${
                  correctIdx === index
                    ? 'bg-primary text-dark border-primary'
                    : 'bg-white text-gray-400 border-gray-200 hover:text-gray-600'
                }`}
                title={correctIdx === index ? 'Верный' : 'Сделать верным'}
                aria-label={correctIdx === index ? 'Верный ответ' : 'Сделать ответ верным'}
                aria-pressed={correctIdx === index}
              >
                {correctIdx === index ? '✓' : ''}
              </button>
              <input
                value={opt}
                onChange={(e) => {
                  const next = [...options]
                  next[index] = e.target.value
                  setOptions(next)
                }}
                placeholder={`Вариант ${index + 1}`}
                className={inputCls + ' flex-1'}
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => {
                    setOptions(options.filter((_, i) => i !== index))
                    if (correctIdx === index) setCorrectIdx(0)
                    else if (index < correctIdx) setCorrectIdx(correctIdx - 1)
                  }}
                  className="text-xs text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  Удалить
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => setOptions([...options, ''])}
            className="text-xs font-medium text-gray-500 hover:text-gray-700 self-start cursor-pointer"
          >
            + Добавить вариант
          </button>
          <p className="text-[11px] text-gray-400">Выберите один верный ответ</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Объяснение (верно)</label>
          <textarea
            value={explanationCorrect}
            onChange={(e) => setExplanationCorrect(e.target.value)}
            rows={2}
            placeholder="Что должен понять пользователь"
            className={inputCls + ' resize-none'}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className={labelCls}>Объяснение (неверно) <span className="text-gray-400 font-normal">опц.</span></label>
          <textarea
            value={explanationWrong}
            onChange={(e) => setExplanationWrong(e.target.value)}
            rows={2}
            placeholder="Коротко пояснить ошибку"
            className={inputCls + ' resize-none'}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className={labelCls}>Награды</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-gray-400">FI</span>
            <input type="number" value={rewardExp} onChange={(e) => setRewardExp(e.target.value)} min={0} className={inputCls} />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-gray-400">Знания</span>
            <input type="number" value={rewardKnow} onChange={(e) => setRewardKnow(e.target.value)} min={0} className={inputCls} />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-gray-400">Дисциплина</span>
            <input type="number" value={rewardDisc} onChange={(e) => setRewardDisc(e.target.value)} min={0} className={inputCls} />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-gray-400">Капитал</span>
            <input type="number" value={rewardCap} onChange={(e) => setRewardCap(e.target.value)} min={0} className={inputCls} />
          </div>
        </div>
      </div>

      {error && <p className="text-sm text-red-500 bg-red-50 px-4 py-2.5 rounded-xl">{error}</p>}

      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={submitting} className={btnPrimary}>
          {submitting ? 'Создаю...' : 'Создать карточку'}
        </button>
        <button type="button" onClick={onCreated} className={btnSecondary}>
          Отмена
        </button>
      </div>
    </form>
  )
}
