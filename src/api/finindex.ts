import axios from 'axios'
import api from './client'
import type { UserResponse } from './auth'

export interface OnboardingQuestion {
  question: string
  options: string[]
}

export type UserLevel = 'noob' | 'junior' | 'middle' | 'senior'

export interface LevelInfo {
  level: UserLevel
  number: 1 | 2 | 3 | 4
  title: string
  subtitle: string
  description: string
  minIndex: number
  maxIndex: number
}

export const LEVELS: LevelInfo[] = [
  {
    level: 'noob',
    number: 1,
    title: 'Новичок',
    subtitle: 'Noob',
    description: 'Первые шаги в мире финансов',
    minIndex: 0,
    maxIndex: 159,
  },
  {
    level: 'junior',
    number: 2,
    title: 'Джуниор',
    subtitle: 'Junior',
    description: 'Формируй привычку не тратить всё в ноль',
    minIndex: 160,
    maxIndex: 359,
  },
  {
    level: 'middle',
    number: 3,
    title: 'Мидл',
    subtitle: 'Middle',
    description: 'Пойми, как деньги могут работать на тебя',
    minIndex: 360,
    maxIndex: 759,
  },
  {
    level: 'senior',
    number: 4,
    title: 'Сеньор',
    subtitle: 'Senior',
    description: 'Первая реальная прибыль от инвестиций',
    minIndex: 760,
    maxIndex: 1000,
  },
]

export function getLevelByIndex(finIndex: number): LevelInfo {
  if (finIndex >= 760) return LEVELS[3]
  if (finIndex >= 360) return LEVELS[2]
  if (finIndex >= 160) return LEVELS[1]
  return LEVELS[0]
}

export function getLevelByGrade(grade: string): LevelInfo {
  const g = grade.toLowerCase()
  return LEVELS.find((l) => l.level === g) || LEVELS[0]
}

export async function getOnboardingQuestions(): Promise<OnboardingQuestion[]> {
  // Public endpoint — no auth needed, use raw axios to avoid interceptor issues
  const { data } = await axios.get<OnboardingQuestion[]>(
    `${api.defaults.baseURL}/users/onboarding/questions`
  )
  return data
}

export const submitOnboarding = (answers: number[]) =>
  api.post<UserResponse>('/users/me/onboarding', { answers })
