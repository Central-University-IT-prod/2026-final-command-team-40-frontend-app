import api from './client'

export interface LeaderboardUser {
  id: string
  username: string | null
  phone: string
  experience: number
  discipline_score: number
  knowledge_score: number
  capital_score: number
}

export async function getLeaderboard(limit = 50): Promise<LeaderboardUser[]> {
  const { data } = await api.get<LeaderboardUser[]>('/users/leaderboard', { params: { limit } })
  return data
}
