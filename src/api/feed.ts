import api from './client'
import type { PostTagEnum } from './auth'

// ── Types ────────────────────────────────────────────────────

export interface PollOption {
  id: number
  text: string
}

export interface PollData {
  question: string
  options: PollOption[]
  correct_id: number | null
  // interaction_with_wallet fields
  capital_score_reward?: number
  internal_wallet_reward_coefficient?: number
}

export interface PostAuthor {
  id: string
  username: string | null
}

export interface Post {
  id: string
  author_id: string | null
  author: PostAuthor | null
  is_system_post: boolean
  type: 'ugc' | 'ugc_quiz' | 'education' | 'system_quiz' | 'interaction_with_wallet'
  topic: string
  content: string
  grade: 'noob' | 'junior' | 'middle' | 'senior'
  tags?: string[]
  difficulty_avg: number
  votes_up?: number
  votes_down?: number
  reward_experience?: number
  poll_data: PollData | null
  created_at: string
}

export interface FeedPost {
  id: string
  post_id: string
  user_id: string
  is_watched: boolean
  difficulty_vote: number | null
  post: Post
}

let feedBurstTimestamps: number[] = []

function shouldBlockFeedBurst(): boolean {
  if (typeof window === 'undefined') return false

  const context = (window as any).__pulseFeedContext as string | undefined
  if (!context || context === 'home') return false

  const now = Date.now()
  feedBurstTimestamps = feedBurstTimestamps.filter((ts) => now - ts <= 2500)
  feedBurstTimestamps.push(now)

  // Coarse hack: while user is not on feed/home, kill suspiciously fast feed polling bursts.
  return feedBurstTimestamps.length >= 4
}

// ── API ──────────────────────────────────────────────────────

export async function getFeed(limit = 10): Promise<FeedPost[]> {
  if (shouldBlockFeedBurst()) {
    return []
  }
  const params: Record<string, string> = { limit: String(limit) }
  const { data } = await api.get<FeedPost[]>('/posts/feed', { params })
  return data
}

export interface CreateUgcPostPayload {
  topic: string
  content: string
  type: 'ugc' | 'ugc_quiz'
  grade: Post['grade']
  tags: PostTagEnum[]
  poll_data?: {
    question: string
    options: { id: number; text: string }[]
    correct_id: number
  } | null
}

export async function createUgcPost(payload: CreateUgcPostPayload): Promise<FeedPost> {
  const { data } = await api.post<FeedPost>('/posts/', payload)
  return data
}

export async function getMyPosts(): Promise<Post[]> {
  const { data } = await api.get<Post[]>('/posts/me')
  return data
}

export async function deletePost(postId: string): Promise<void> {
  await api.delete(`/posts/${postId}`)
}

export interface VoteDifficultyResponse {
  difficulty_avg: number
  now_grade?: Post['grade']
  new_grade?: Post['grade']
}

export async function voteDifficulty(postUserId: string, vote: -1 | 1): Promise<VoteDifficultyResponse> {
  const { data } = await api.post<VoteDifficultyResponse>('/posts/vote-difficulty', { post_user_id: postUserId, vote })
  return data
}

export interface QuizAnswerResponse {
  is_correct: boolean
  experience_reward: number
  discipline_score_reward: number
  knowledge_score_reward: number
  capital_score_reward: number
  internal_wallet_reward: number
}

export async function answerQuiz(postUserId: string, answerId: number): Promise<QuizAnswerResponse> {
  const { data } = await api.post<QuizAnswerResponse>('/posts/quiz/answer', { post_user_id: postUserId, answer_id: answerId })
  return data
}

export interface WalletInteractResponse {
  capital_score_reward: number
  internal_wallet_reward: number
  wallet_top_up_id: string
}

export async function interactWallet(postUserId: string, amount: number): Promise<WalletInteractResponse> {
  const { data } = await api.post<WalletInteractResponse>('/posts/interact-wallet', { post_user_id: postUserId, amount })
  return data
}

// ── Favorites ───────────────────────────────────────────

export interface FavoriteItem {
  id: string
  post_user_id: string
  user_id: string
  post_user: FeedPost
}

export async function addFavorite(postUserId: string): Promise<FavoriteItem> {
  const { data } = await api.post<FavoriteItem>('/posts/favorite', { post_user_id: postUserId })
  return data
}

export async function removeFavorite(favoriteId: string): Promise<void> {
  await api.post('/posts/unfavorite', { favorite_id: favoriteId })
}

export async function getMyFavorites(): Promise<FavoriteItem[]> {
  const { data } = await api.get<FavoriteItem[]>('/users/me/favorites')
  return data
}

// ── Prefetch ─────────────────────────────────────────────
// Start loading the first page before React mounts feed components

let prefetchPromise: Promise<FeedPost[]> | null = null

export function prefetchFeed(): void {
  if (!prefetchPromise) {
    prefetchPromise = getFeed(10).catch(() => [])
  }
}

export function consumePrefetch(): Promise<FeedPost[]> | null {
  const p = prefetchPromise
  prefetchPromise = null
  return p
}
