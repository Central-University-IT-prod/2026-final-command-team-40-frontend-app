import api from './client'

export interface TokenPair {
  access_token: string
  refresh_token: string
  token_type: string
}

export type Grade = 'NOOB' | 'JUNIOR' | 'MIDDLE' | 'SENIOR'

export type PostTagEnum = 'SAVE' | 'DEBT_FREE' | 'INVEST_BASICS' | 'EMERGENCY_FUND' | 'SAVINGS'

export interface UserResponse {
  id: string
  phone: string
  username: string | null
  wallet: number
  internal_wallet: number
  discipline_score: number
  knowledge_score: number
  capital_score: number
  grade: Grade
  experience: number
  is_onboarded: boolean
  is_admin: boolean
  personalization: PostTagEnum[]
  saving_goal: number | null
  goal_comment: string | null
}

/** Normalize phone to +7XXXXXXXXXX format expected by API */
function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  // Ensure it starts with 7 (replace leading 8)
  const normalized = digits.startsWith('8') ? '7' + digits.slice(1) : digits
  return '+' + normalized
}

export const register = (phone: string, password: string, username?: string) => {
  const normalized = normalizePhone(phone)
  return api.post<TokenPair>('/auth/register', {
    phone: normalized,
    password,
    ...(username ? { username } : {}),
  })
}

export const login = (phone: string, password: string) => {
  const normalized = normalizePhone(phone)
  return api.post<TokenPair>('/auth/login', { phone: normalized, password })
}

export const logout = (refresh_token: string) =>
  api.post('/auth/logout', { refresh_token })

export const getMe = () =>
  api.get<UserResponse>('/users/me')

export const updatePersonalization = (personalization: PostTagEnum[]) =>
  api.post('/users/me/personalization', { personalization })

export const updateUsername = (username: string) =>
  api.patch<UserResponse>('/users/me/username', { username })
