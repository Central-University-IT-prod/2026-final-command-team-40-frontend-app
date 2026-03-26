import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

// ─── Data ────────────────────────────────────────────────────
const SECTIONS = [
  {
    q: 'Что такое FinIndex и на что он влияет?',
    a: [
      'FinIndex - показатель финансовой грамотности. Три компонента:',
      '- Дисциплина - регулярность входов и заданий',
      '- Знания - правильные ответы на квизы',
      '- Капитал - прогресс по финансовой цели',
      '',
      'Определяет уровень и позицию в рейтинге.',
    ],
    img: '/screenshots/finindex.png',
    small: true,
  },
  {
    q: 'Что такое вопрос дня?',
    a: [
      'Ежедневная карточка: объяснение финансового понятия + квиз.',
      '',
      'Влияет на компонент «Дисциплина».',
    ],
    img: '/screenshots/daily.png',
  },
  {
    q: 'Как работают квизы в ленте?',
    a: [
      'Два типа квизов:',
      '- Системные - от платформы, по темам и уровням',
      '- Пользовательские - от участников сообщества',
      '',
      'За верные ответы начисляется FI (компонент «Знания»). Можно оценить сложность и сохранить в избранное.',
      '',
      'Системные квизы приносят больше FI, пользовательские - меньше',

    ],
    img: '/screenshots/system-quiz.png',
    imgLabel: 'Системный пост',
    imgAlt: '/screenshots/user-quiz.png',
    imgAltLabel: 'Пользовательский пост',
  },
  {
    q: 'Как выглядит главная лента?',
    a: [
      '- Слева - FinIndex и копилка',
      '- Центр - вопрос дня, квизы и посты',
      '- Справа - топ пользователей',
    ],
    img: '/screenshots/feed.png',
  },
  {
    q: 'Как устроены лиги?',
    a: [
      'Участники распределяются по лигам на основе FinIndex.',
      '- Лучшие поднимаются, неактивные опускаются',
    ],
    img: '/screenshots/leagues.png',
  },
  {
    q: 'Что есть в профиле и как работает цель?',
    a: [
      '- FinIndex, уровень и три показателя',
      '- Финансовая цель - название + сумма, пополнение повышает «Капитал»',
      '- Вкладки: мои посты, мои квизы, избранное, история вопросов дня, настройки',
    ],
    img: '/screenshots/profile.png',
    imgLabel: 'Профиль',
    imgAlt: '/screenshots/profile-goal.png',
    imgAltLabel: 'Редактирование цели',
  },
  {
    q: 'Что значит «Сложно / Легко» под постами?',
    a: [
      'Это не оценка вашего уровня - это оценка самого поста.',
      '',
      'Как это работает:',
      '- Каждый пост имеет грейд - Новичок, Джуниор, Мидл или Сеньор',
      '- Если большинство голосует «Сложно» - грейд поста повышается',
      '- Если большинство голосует «Легко» - грейд поста понижается',
      '',
      'Это помогает ленте подбирать контент нужного уровня для каждого пользователя. Голосуйте честно - так лента станет точнее для всех.',
    ],
    img: '/screenshots/difficulty.png',
    imgLabel: 'Обычная сложность',
    imgAlt: '/screenshots/difficulty-alt.png',
    imgAltLabel: 'Изменённая сложность',
  },
  {
    q: 'Можно создавать свои посты и квизы?',
    a: [
      '- Пост - текстовая запись от пользователя',
      '- Квиз - вопрос с вариантами для сообщества',
      '',
      'Контент появляется в общей ленте.',
    ],
    img: '/screenshots/default-ugc-post.png',
    imgLabel: 'Обычный пост',
    imgAlt: '/screenshots/quiz-ugc-post.png',
    imgAltLabel: 'Пользовательский квиз',
  },
]

// ─── Rich text renderer ──────────────────────────────────────
function RichAnswer({ lines, className = '' }: { lines: string[]; className?: string }) {
  return (
    <div className={className}>
      {lines.map((line, i) => {
        if (line === '') return <div key={i} className="h-2" />
        if (line.startsWith('- ')) {
          const text = line.slice(2)
          const dashIdx = text.indexOf(' — ')
          return (
            <div key={i} className="flex gap-2 items-start mt-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFDD2D] mt-[7px] shrink-0" />
              {dashIdx > -1 ? (
                <span>
                  <span className="font-semibold text-gray-800">{text.slice(0, dashIdx)}</span>
                  <span className="text-gray-500"> — {text.slice(dashIdx + 3)}</span>
                </span>
              ) : (
                <span className="text-gray-500">{text}</span>
              )}
            </div>
          )
        }
        return <p key={i} className="text-gray-500">{line}</p>
      })}
    </div>
  )
}

// ─── Desktop: split layout ───────────────────────────────────
function DesktopView() {
  const [active, setActive] = useState(0)
  const [lightbox, setLightbox] = useState<string | null>(null)
  const item = SECTIONS[active]

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault()
        setActive(prev => Math.min(prev + 1, SECTIONS.length - 1))
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault()
        setActive(prev => Math.max(prev - 1, 0))
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <>
      <div className="h-[calc(100vh-64px)] flex">

        {/* Left — questions list */}
        <div className="w-[320px] xl:w-[360px] shrink-0 border-r border-gray-200/60 overflow-y-auto py-5 px-3">
          <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-3 px-3">
            Гид по платформе
          </p>

          <div className="flex flex-col gap-0.5">
            {SECTIONS.map((s, i) => {
              const isActive = active === i
              return (
                <button
                  key={i}
                  onClick={() => setActive(i)}
                  className={`w-full text-left px-3.5 py-3 rounded-xl transition-all duration-150 cursor-pointer flex items-center gap-3 ${
                    isActive
                      ? 'bg-gray-900 text-white'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 ${
                    isActive ? 'bg-[#FFDD2D] text-gray-900' : 'bg-gray-100 text-gray-400'
                  }`}>
                    {i + 1}
                  </span>
                  <span className={`text-[13px] font-medium leading-snug ${isActive ? 'text-white' : ''}`}>
                    {s.q}
                  </span>
                  {s.img && (
                    <svg className={`w-3.5 h-3.5 shrink-0 ml-auto ${isActive ? 'text-gray-400' : 'text-gray-300'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Right — content */}
        <div className="flex-1 overflow-y-auto bg-white">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="p-6 xl:p-8"
            >
              {/* Header */}
              <div className="mb-5">
                <h2 className="text-[20px] xl:text-[22px] font-bold text-gray-900 mb-1.5">{item.q}</h2>
                <RichAnswer lines={item.a} className="text-[14px] leading-relaxed max-w-2xl" />
              </div>

              {/* Screenshots */}
              {item.img && (
                <div className={`grid gap-4 ${item.imgAlt ? 'sm:grid-cols-2' : `grid-cols-1 ${(item as any).small ? 'max-w-sm' : 'max-w-2xl'}`}`}>
                  {([
                    { src: item.img, label: (item as any).imgLabel },
                    item.imgAlt ? { src: item.imgAlt, label: (item as any).imgAltLabel } : null,
                  ].filter(Boolean) as { src: string; label?: string }[]).map((s, i) => (
                    <div key={i}>
                      <div
                        className="group/img relative rounded-2xl overflow-hidden border border-gray-200/80 cursor-pointer"
                        onClick={() => setLightbox(s.src)}
                      >
                        <img src={s.src} alt="" className="w-full h-auto block" />
                        <div className="absolute inset-0 bg-gray-900/0 group-hover/img:bg-gray-900/25 transition-all duration-300 flex items-center justify-center">
                          <div className="opacity-0 group-hover/img:opacity-100 transition-opacity duration-200 bg-white rounded-full p-2.5 shadow-lg">
                            <svg className="w-5 h-5 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                            </svg>
                          </div>
                        </div>
                      </div>
                      {s.label && (
                        <p className="text-[11px] text-gray-400 font-medium text-center mt-2">{s.label}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <Lightbox src={lightbox} onClose={() => setLightbox(null)} />
    </>
  )
}

// ─── Mobile: accordion ───────────────────────────────────────
function MobileAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const [lightbox, setLightbox] = useState<string | null>(null)

  return (
    <>
      <div className="px-4 py-5">
        <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-4">
          Гид по платформе
        </p>

        <div className="flex flex-col gap-2">
          {SECTIONS.map((item, i) => {
            const isOpen = openIndex === i
            return (
              <div key={i} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <button
                  onClick={() => setOpenIndex(isOpen ? null : i)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer"
                >
                  <span className={`w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 ${
                    isOpen ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-400'
                  }`}>
                    {i + 1}
                  </span>
                  <span className="flex-1 text-[13px] font-semibold text-gray-900">{item.q}</span>
                  {item.img && !isOpen && (
                    <svg className="w-3.5 h-3.5 text-gray-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  )}
                  <motion.svg
                    className="w-4 h-4 text-gray-400 shrink-0"
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </motion.svg>
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4">
                        <RichAnswer lines={item.a} className="text-[12px] leading-relaxed mb-3" />
                        {item.img && (
                          <div className={`grid gap-2 ${item.imgAlt ? 'grid-cols-2' : 'grid-cols-1'}`}>
                            {[item.img, item.imgAlt].filter(Boolean).map((src, j) => (
                              <div
                                key={j}
                                className="rounded-xl overflow-hidden border border-gray-200/80 cursor-pointer active:opacity-80"
                                onClick={() => setLightbox(src!)}
                              >
                                <img src={src!} alt="" className="w-full h-auto block" />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      </div>

      <Lightbox src={lightbox} onClose={() => setLightbox(null)} />
    </>
  )
}

// ─── Shared lightbox ─────────────────────────────────────────
function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!src) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [src, onClose])

  return (
    <AnimatePresence>
      {src && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            className="relative max-w-5xl w-full"
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <button
              onClick={onClose}
              className="absolute -top-10 right-0 sm:top-3 sm:right-3 z-10 w-8 h-8 rounded-full bg-white/20 hover:bg-white/40 backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <img
              src={src}
              alt=""
              className="w-full h-auto rounded-2xl shadow-2xl object-contain max-h-[85vh]"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ─── Main export ─────────────────────────────────────────────
export default function FaqPage() {
  return (
    <>
      <div className="hidden md:block"><DesktopView /></div>
      <div className="md:hidden"><MobileAccordion /></div>
    </>
  )
}
