import axios from 'axios'

export const API_BASE = import.meta.env.VITE_API_BASE || 'https://example.com/api'

const api = axios.create({
  baseURL: API_BASE,
})

// ── Client-Side Rate Limiting ─────────────────────────────
const activeRequests = new Set<string>()

api.interceptors.request.use((config) => {
  const method = config.method?.toUpperCase() || 'GET'
  const endpoint = config.url || ''
  
  // Create a unique key for state-changing requests (to prevent double-click spam)
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const key = `${method} ${endpoint}`
    if (activeRequests.has(key)) {
      return Promise.reject(new axios.Cancel(`Повторный запрос: ${key} уже выполняется (Rate Limit на клиенте)`))
    }
    activeRequests.add(key)
    
    // Automatically free the key on completion in a response interceptor below
    // Save the key on the config to access it there
    ;(config as any)._rateLimitKey = key
  }
  return config
})

api.interceptors.response.use(
  (response) => {
    const key = (response.config as any)._rateLimitKey
    if (key) activeRequests.delete(key)
    return response
  },
  (error) => {
    const key = (error.config as any)?._rateLimitKey
    if (key) activeRequests.delete(key)
    return Promise.reject(error)
  }
)

// ── Token management ─────────────────────────────────────────

export function saveTokens(tokens: { access_token: string; refresh_token: string; token_type: string }) {
  localStorage.setItem('tokens', JSON.stringify(tokens))
  // Set directly on axios defaults — every subsequent request gets it
  api.defaults.headers.common['Authorization'] = `Bearer ${tokens.access_token}`
  console.log('[auth] token saved, Authorization header set')
}

export function clearTokens() {
  localStorage.removeItem('tokens')
  delete api.defaults.headers.common['Authorization']
}

// Restore on startup
;(function restoreToken() {
  try {
    const raw = localStorage.getItem('tokens')
    if (raw) {
      const { access_token } = JSON.parse(raw)
      if (access_token) {
        api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`
        console.log('[auth] token restored from localStorage')
      }
    }
  } catch { /* ignore */ }
})()

// ── Logout callback (set by AuthProvider) ────────────────────

let onForceLogout: (() => void) | null = null

export function setForceLogoutHandler(handler: () => void) {
  onForceLogout = handler
}

// ── Refresh queue ────────────────────────────────────────────

let isRefreshing = false
let refreshSubscribers: Array<(token: string) => void> = []

function onRefreshed(newToken: string) {
  refreshSubscribers.forEach((cb) => cb(newToken))
  refreshSubscribers = []
}

// ── Response interceptor (refresh on 401) ────────────────────

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config

    if (
      error.response?.status !== 401 ||
      original._retry ||
      original.url === '/auth/refresh'
    ) {
      return Promise.reject(error)
    }

    if (isRefreshing) {
      return new Promise((resolve) => {
        refreshSubscribers.push((newToken) => {
          original.headers['Authorization'] = `Bearer ${newToken}`
          resolve(api(original))
        })
      })
    }

    original._retry = true
    isRefreshing = true

    try {
      const raw = localStorage.getItem('tokens')
      const refresh_token = raw ? JSON.parse(raw).refresh_token : null
      if (!refresh_token) throw new Error('no refresh token')

      const { data } = await axios.post(`${API_BASE}/auth/refresh`, { refresh_token })

      // Save new tokens and update default header
      saveTokens(data)
      isRefreshing = false

      // Retry original + unblock queued
      original.headers['Authorization'] = `Bearer ${data.access_token}`
      onRefreshed(data.access_token)

      return api(original)
    } catch {
      isRefreshing = false
      refreshSubscribers = []
      clearTokens()
      onForceLogout?.()
      return Promise.reject(error)
    }
  },
)

export default api
