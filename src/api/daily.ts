import api from './client'

// ─── Types matching backend schemas ────────────────────────

export interface OptionItem {
  id: number
  text: string
}

export type CardType = 'quiz' | 'challenge'
export type Grade = 'noob' | 'junior' | 'middle' | 'senior'
export type AssignmentStatus = 'pending' | 'completed' | 'skipped'

export interface DailyCard {
  id: string
  type: CardType
  category: string
  grade: Grade
  text: string
  question: string | null
  options: OptionItem[] | null
  correct_option_id: number | null
  explanation_correct: string
  explanation_wrong: string | null
  reward_experience: number
  reward_knowledge: number
  reward_discipline: number
  reward_capital: number
  chart_data: number[] | null
}

export interface DailyAssignment {
  id: string
  card: DailyCard
  date: string
  status: AssignmentStatus
  answer_option_id: number | null
  is_correct: boolean | null
  completed_at: string | null
}

export interface AnswerResponse {
  is_correct: boolean | null
  explanation: string
  reward_experience: number
  reward_knowledge: number
  reward_discipline: number
  reward_capital: number
}

// ─── API calls ─────────────────────────────────────────────

export async function getTodayAssignment(): Promise<DailyAssignment | null> {
  const { data } = await api.get<DailyAssignment | null>('/daily/')
  return data
}

export async function getDailyHistory(): Promise<DailyAssignment[]> {
  const { data } = await api.get<DailyAssignment[]>('/daily/history')
  return data
}

export async function answerDaily(assignmentId: string, answerOptionId: number): Promise<AnswerResponse> {
  const { data } = await api.post<AnswerResponse>('/daily/answer', {
    assignment_id: assignmentId,
    answer_option_id: answerOptionId,
  })
  return data
}
