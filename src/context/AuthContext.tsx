import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import type { UserResponse } from '../api/auth'
import * as authApi from '../api/auth'
import { setForceLogoutHandler, saveTokens, clearTokens } from '../api/client'

interface AuthState {
  user: UserResponse | null
  loading: boolean
  needsOnboarding: boolean
  login: (phone: string, password: string) => Promise<void>
  register: (phone: string, password: string, username?: string) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const tokens = localStorage.getItem('tokens')
    if (tokens) {
      authApi.getMe()
        .then((res) => setUser(res.data))
        .catch(() => clearTokens())
        .finally(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [])

  const forceLogout = useCallback(() => {
    clearTokens()
    setUser(null)
  }, [])

  useEffect(() => {
    setForceLogoutHandler(forceLogout)
  }, [forceLogout])

  const login = async (phone: string, password: string) => {
    const { data } = await authApi.login(phone, password)
    saveTokens(data)
    const me = await authApi.getMe()
    setUser(me.data)
  }

  const register = async (phone: string, password: string, username?: string) => {
    const { data } = await authApi.register(phone, password, username)
    saveTokens(data)
    const me = await authApi.getMe()
    setUser(me.data)
  }

  const refreshUser = useCallback(async () => {
    try {
      const me = await authApi.getMe()
      setUser(me.data)
    } catch { /* ignore */ }
  }, [])

  const logout = async () => {
    const stored = localStorage.getItem('tokens')
    if (stored) {
      try {
        const { refresh_token } = JSON.parse(stored)
        await authApi.logout(refresh_token)
      } catch { /* ignore */ }
    }
    clearTokens()
    setUser(null)
  }

  const needsOnboarding = user ? !user.is_onboarded : false

  return (
    <AuthContext.Provider value={{ user, loading, needsOnboarding, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}
