import api from './client'

export interface TopUpResponse {
  wallet_top_up_id: string
  wallet: number
  internal_wallet: number
  capital_score: number
  capital_score_reward: number
}

export async function topUpWallet(amount: number): Promise<TopUpResponse> {
  const { data } = await api.post<TopUpResponse>('/users/me/top-up-wallet', { amount })
  return data
}

export interface WalletComment {
  id: string
  user_id: string
  comment: string
  username?: string | null
}

export async function addTopUpComment(walletTopUpId: string, comment: string): Promise<void> {
  await api.post('/users/me/top-up-wallet/comment', { wallet_top_up_id: walletTopUpId, comment })
}

export async function getRandomComments(limit = 10): Promise<WalletComment[]> {
  const { data } = await api.get<WalletComment[]>('/users/top-up-wallet/comment/random/many', { params: { limit } })
  return data
}

export async function setSavingGoal(goal: number | null, comment: string | null): Promise<void> {
  await api.patch('/users/me/saving-goal', { goal, comment })
}
