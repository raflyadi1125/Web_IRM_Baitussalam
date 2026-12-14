import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  clearSession,
  login,
  readSession,
  saveSession,
  updateStoredSession,
  type AuthSession,
  type LoginCredentials,
} from '../services/auth'

interface AuthContextValue {
  session: AuthSession | null
  signIn: (credentials: LoginCredentials, remember: boolean) => Promise<void>
  signOut: () => void
  /** Memperbarui nama/email pada sesi (dipakai halaman Profil). */
  updateProfile: (patch: Partial<Pick<AuthSession, 'name' | 'email'>>) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(readSession)

  const signIn = useCallback(async (credentials: LoginCredentials, remember: boolean) => {
    const nextSession = await login(credentials)
    saveSession(nextSession, remember)
    setSession(nextSession)
  }, [])

  const signOut = useCallback(() => {
    clearSession()
    setSession(null)
  }, [])

  const updateProfile = useCallback((patch: Partial<Pick<AuthSession, 'name' | 'email'>>) => {
    updateStoredSession(patch)
    setSession((current) => (current ? { ...current, ...patch } : current))
  }, [])

  const value = useMemo(
    () => ({ session, signIn, signOut, updateProfile }),
    [session, signIn, signOut, updateProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider')
  }

  return context
}