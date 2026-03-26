import { create } from 'zustand'
import { getLevelByIndex, getLevelByGrade, type LevelInfo } from '../api/finindex'
import { getTodayAssignment, answerDaily, type DailyAssignment, type AnswerResponse } from '../api/daily'
import { prefetchFeed } from '../api/feed'
import type { UserResponse } from '../api/auth'

interface Toast {
  id: number
  message: string
  type: 'success' | 'error' | 'info'
}

interface GameState {
  // Core metrics
  finIndex: number
  discipline: number
  knowledge: number
  capital: number
  savings: number
  savingsGoal: number
  savingsLabel: string
  totalDays: number
  level: LevelInfo

  // Daily state
  completedToday: boolean
  dailyAssignment: DailyAssignment | null
  dailyLoading: boolean
  lastFiDelta: number
  onboarded: boolean

  // Init state
  initialized: boolean

  // UI state
  toasts: Toast[]
  socialFlash: string | null
  pendingBoast: string | null

  // Actions
  init: (user?: UserResponse | null) => void
  loadDaily: () => Promise<void>
  answerDaily: (answerOptionId: number) => Promise<AnswerResponse>
  markDailyCompleted: (res: AnswerResponse) => void
  applyBonus: (delta: { fi?: number; knowledge?: number; capital?: number; discipline?: number; toast?: string }) => void
  addToast: (message: string, type: Toast['type']) => void
  removeToast: (id: number) => void
  clearSocialFlash: () => void
  setPendingBoast: (text: string | null) => void
  setOnboarded: (fi: number, disc: number, know: number, cap: number) => void
}

// ---------- Helpers ----------

let currentUserId: string | null = null

function storageKey() {
  return currentUserId ? `game_state_${currentUserId}` : 'game_state'
}

function loadState(userId?: string) {
  try {
    const key = userId ? `game_state_${userId}` : 'game_state'
    const saved = localStorage.getItem(key)
    if (saved) return JSON.parse(saved)
  } catch { /* ignore */ }
  return null
}

function persistState(state: Partial<GameState>) {
  const toSave = {
    finIndex: state.finIndex,
    discipline: state.discipline,
    knowledge: state.knowledge,
    capital: state.capital,
    savings: state.savings,
    totalDays: state.totalDays,
    completedToday: state.completedToday,
    onboarded: state.onboarded,
  }
  localStorage.setItem(storageKey(), JSON.stringify(toSave))
}

let toastId = 0

/** Compute score as percentage of total (discipline + knowledge + capital) */
export function scorePercent(value: number, discipline: number, knowledge: number, capital: number): number {
  const total = discipline + knowledge + capital
  if (total === 0) return 0
  return (value / total) * 100
}

// ---------- Store ----------

export const useGameStore = create<GameState>((set, get) => ({
  finIndex: 0,
  discipline: 0,
  knowledge: 0,
  capital: 0,
  savings: 0,
  savingsGoal: 500000,
  savingsLabel: 'На поездку в Сочи',
  totalDays: 0,
  level: getLevelByIndex(0),
  completedToday: false,
  dailyAssignment: null,
  dailyLoading: false,
  lastFiDelta: 0,
  onboarded: false,
  initialized: false,
  toasts: [],
  socialFlash: null,
  pendingBoast: null,

  init: (user?: UserResponse | null) => {
    // If user provided, always re-sync (handles account switch)
    // Guard only for no-user fallback (StrictMode double-mount)
    if (!user && get().initialized) return

    if (user) {
      currentUserId = user.id
      // Sync from backend — source of truth
      const fi = user.experience
      const level = user.grade ? getLevelByGrade(user.grade) : getLevelByIndex(fi)
      set({
        finIndex: fi,
        discipline: user.discipline_score,
        knowledge: user.knowledge_score,
        capital: user.capital_score,
        savings: user.wallet ?? 0,
        savingsGoal: user.saving_goal ?? 500000,
        savingsLabel: user.goal_comment || 'Моя цель',
        onboarded: user.is_onboarded,
        level,
        initialized: true,
      })
      persistState(get())
    } else {
      // Fallback to localStorage (no user id — guest)
      const saved = loadState()
      if (saved) {
        const level = getLevelByIndex(saved.finIndex || 0)
        set({ ...saved, level, initialized: true })
      } else {
        set({ initialized: true })
      }
    }
    // Load daily + prefetch feed in background — don't block rendering
    get().loadDaily()
    prefetchFeed()
  },

  loadDaily: async () => {
    // Guard against double-call
    if (get().dailyLoading) return

    set({ dailyLoading: true })
    try {
      const assignment = await getTodayAssignment()
      if (assignment) {
        set({
          dailyAssignment: assignment,
          completedToday: assignment.status === 'completed',
        })
      } else {
        set({ dailyAssignment: null })
      }
    } catch (e) {
      console.error('[daily] load error', e)
    } finally {
      set({ dailyLoading: false })
    }
  },

  answerDaily: async (answerOptionId: number) => {
    const { dailyAssignment } = get()
    if (!dailyAssignment) throw new Error('No daily assignment')

    const res = await answerDaily(dailyAssignment.id, answerOptionId)
    return res
  },

  markDailyCompleted: (res: AnswerResponse) => {
    const state = get()
    const newFi = state.finIndex + res.reward_experience
    const newDisc = state.discipline + res.reward_discipline
    const newKnow = state.knowledge + res.reward_knowledge
    const newCap = state.capital + Math.round(res.reward_capital / 100)
    const newSavings = state.savings + res.reward_capital
    const newLevel = getLevelByIndex(newFi)

    set({
      finIndex: newFi,
      discipline: newDisc,
      knowledge: newKnow,
      capital: newCap,
      savings: newSavings,
      totalDays: state.totalDays + 1,
      completedToday: true,
      lastFiDelta: res.reward_experience,
      level: newLevel,
    })
    persistState(get())
  },

  setOnboarded: (fi, disc, know, cap) => {
    const level = getLevelByIndex(fi)
    set({ finIndex: fi, discipline: disc, knowledge: know, capital: cap, onboarded: true, level, totalDays: 1 })
    persistState(get())
  },

  applyBonus: (delta) => {
    const state = get()
    const newFi = state.finIndex + (delta.fi || 0)
    const newDisc = state.discipline + (delta.discipline || 0)
    const newKnow = state.knowledge + (delta.knowledge || 0)
    const newCap = state.capital + (delta.capital || 0)
    const newLevel = getLevelByIndex(newFi)

    set({
      finIndex: newFi,
      discipline: newDisc,
      knowledge: newKnow,
      capital: newCap,
      level: newLevel,
    })
    persistState(get())
    if (delta.toast) {
      get().addToast(delta.toast, 'success')
    }
  },

  addToast: (message, type) => {
    const id = ++toastId
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }))
    setTimeout(() => get().removeToast(id), 4000)
  },

  removeToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
  },

  clearSocialFlash: () => set({ socialFlash: null }),
  setPendingBoast: (text) => set({ pendingBoast: text }),
}))

// Auto-persist when key fields change
useGameStore.subscribe((state, prev) => {
  if (state.savings !== prev.savings || state.capital !== prev.capital || state.finIndex !== prev.finIndex) {
    persistState(state)
  }
})
