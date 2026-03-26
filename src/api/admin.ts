import api from './client'
import type { DailyCard, CardType, Grade } from './daily'
import type { Post } from './feed'

export interface AdminUser {
  id: string
  phone: string
  username: string | null
  is_admin: boolean
  experience?: number
  discipline_score?: number
  knowledge_score?: number
  capital_score?: number
  grade?: string
  created_at?: string
}

// ─── Create Post ─────────────────────────────────────────────

export interface CreatePostPayload {
  type: 'education' | 'system_quiz' | 'interaction_with_wallet'
  topic: string
  content: string
  grade: Post['grade']
  reward_experience: number
  poll_data: {
    question: string
    options: { id: number; text: string }[]
    correct_id: number | null
  } | null
}

export async function createPost(payload: CreatePostPayload): Promise<Post> {
  const { data } = await api.post<Post>('/posts/system', payload)
  return data
}

export async function getPosts(limit = 20, offset = 0): Promise<Post[]> {
  const { data } = await api.get<Post[]>('/posts/', { params: { limit, offset, system: true } })
  return data
}

// System posts list (admin)
export async function getSystemPostsAll(offset = 0, limit = 50): Promise<Post[]> {
  const { data } = await api.get<Post[]>('/posts/system/all', { params: { offset, limit } })
  return data
}

// All users list (admin)
export async function getUsersAll(offset = 0, limit = 50): Promise<AdminUser[]> {
  const { data } = await api.get<AdminUser[]>('/users/all', { params: { offset, limit } })
  return data
}

export async function changeUserAdminStatus(userId: string, isAdmin: boolean): Promise<AdminUser> {
  const { data } = await api.post<AdminUser>('/users/change-admin-status', {
    user_id: userId,
    is_admin: isAdmin,
  })
  return data
}

// ─── Create Daily Card ───────────────────────────────────────

export interface CreateDailyCardPayload {
  type: CardType
  category: string
  grade: Grade
  text: string
  question: string | null
  options: { id: number; text: string }[] | null
  correct_option_id: number | null
  explanation_correct: string
  explanation_wrong: string | null
  reward_experience: number
  reward_knowledge: number
  reward_discipline: number
  reward_capital: number
}

export async function createDailyCard(payload: CreateDailyCardPayload): Promise<DailyCard> {
  const { data } = await api.post<DailyCard>('/daily/cards', payload)
  return data
}

export async function getDailyCards(limit = 20, offset = 0): Promise<DailyCard[]> {
  const { data } = await api.get<DailyCard[]>('/daily/cards', { params: { limit, offset } })
  return data
}

// Challenge cards list (admin)
export async function getChallengesAll(): Promise<DailyCard[]> {
  const { data } = await api.get<DailyCard[]>('/daily/cards', { params: { type: 'challenge' } })
  return data
}

// All daily cards list (admin)
export async function getDailyCardsAll(offset = 0, limit = 50): Promise<DailyCard[]> {
  const { data } = await api.get<DailyCard[]>('/daily/cards', { params: { offset, limit } })

  return data
}
