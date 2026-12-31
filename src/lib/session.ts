/**
 * NEXUS AI — Client session helpers
 * ================================
 * IMPORTANT: yahan sirf **display cache** rehta hai (header me naam/initial
 * dikhane ke liye). Asli login httpOnly cookie + server session hai.
 *
 * Pehle `localStorage.nexus_user` hi "auth" tha — usse koi bhi khud ko
 * logged-in bana sakta tha. Ab:
 *   - Identity source: `GET /api/auth/me` (server)
 *   - Login/signup: `/api/auth/login` & `/api/auth/signup` (bcrypt + session)
 *   - Logout: `POST /api/auth/logout` (server session revoke)
 */

'use client'

export type SessionUser = { name: string; email: string; avatar?: string; role?: string }

const CACHE_KEY = 'nexus_user_cache'

/** @deprecated Cache-only. Server truth ke liye `fetchMe()` use karo. */
export function getSessionUser(): SessionUser | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const user = JSON.parse(raw) as SessionUser
    if (user?.name || user?.email) return user
  } catch {
    /* ignore */
  }
  return null
}

/** Server se mile user ka display cache — auth decision isse nahi hota. */
export function saveSessionUser(user: SessionUser) {
  if (typeof window === 'undefined') return
  localStorage.setItem(CACHE_KEY, JSON.stringify(user))
}

export function clearSessionUser() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(CACHE_KEY)
  // Purani (insecure) keys saaf karo
  localStorage.removeItem('nexus_user')
  localStorage.removeItem('nexus_auth')
  localStorage.removeItem('nexus_user_role')
  localStorage.removeItem('nexus_user_email')
}
