/**
 * NEXUS AI — Browser API client
 * ============================
 * - Har state-changing request par CSRF token bhejta hai (cookie double-submit).
 * - `credentials: 'include'` — session httpOnly cookie automatically jaata hai.
 * - Kabhi `x-user-email` header nahi bhejta (identity server-side hoti hai).
 */

'use client'

import { CSRF_COOKIE, CSRF_HEADER } from './csrfConstants'

let tokenCache: string | null = null
let inflight: Promise<string> | null = null

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  for (const part of document.cookie.split(';')) {
    const [k, ...rest] = part.trim().split('=')
    if (k !== name) continue
    try {
      return decodeURIComponent(rest.join('='))
    } catch {
      return null
    }
  }
  return null
}

/** CSRF token lo (cookie se, warna /api/auth/csrf se issue karao). */
export async function getCsrfToken(force = false): Promise<string> {
  const existing = force ? null : readCookie(CSRF_COOKIE) || tokenCache
  if (existing) {
    tokenCache = existing
    return existing
  }
  if (!inflight) {
    inflight = fetch('/api/auth/csrf', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!res.ok || !data?.token) {
          throw new Error(String(data?.error || `Authentication setup failed (${res.status})`))
        }
        tokenCache = String(data.token)
        return tokenCache
      })
      .finally(() => {
        inflight = null
      })
  }
  return inflight
}

type Json = Record<string, unknown> | undefined

async function request<T = any>(
  path: string,
  init: RequestInit & { json?: Json } = {},
  retry = true,
): Promise<T> {
  const method = (init.method || 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  let body = init.body

  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(init.json)
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers.set(CSRF_HEADER, await getCsrfToken())
  }

  const res = await fetch(path, {
    ...init,
    method,
    headers,
    body,
    credentials: 'include',
    cache: 'no-store',
  })

  // Token expire/rotate hua? Ek baar naya le kar retry.
  if (res.status === 403 && retry) {
    const payload = await res.clone().json().catch(() => null)
    if (payload?.code === 'csrf_missing' || /csrf/i.test(String(payload?.error || ''))) {
      await getCsrfToken(true)
      return request<T>(path, init, false)
    }
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const error = new Error(String(data?.error || data?.response || `Request failed (${res.status})`))
    ;(error as any).status = res.status
    ;(error as any).data = data
    throw error
  }
  return data as T
}

export const api = {
  get: <T = any>(path: string) => request<T>(path),
  post: <T = any>(path: string, json?: Json) => request<T>(path, { method: 'POST', json }),
  put: <T = any>(path: string, json?: Json) => request<T>(path, { method: 'PUT', json }),
  patch: <T = any>(path: string, json?: Json) => request<T>(path, { method: 'PATCH', json }),
  del: <T = any>(path: string) => request<T>(path, { method: 'DELETE' }),
}

export type SessionUser = {
  id: string
  email: string
  name: string | null
  role: 'user' | 'admin'
  plan: string
  emailVerified: boolean
}

export async function fetchMe(): Promise<{ user: SessionUser | null; accountsEnabled: boolean }> {
  try {
    const data = await api.get<{ user: SessionUser | null; accountsEnabled?: boolean }>('/api/auth/me')
    return { user: data.user ?? null, accountsEnabled: data.accountsEnabled !== false }
  } catch {
    return { user: null, accountsEnabled: false }
  }
}

export async function login(email: string, password: string) {
  return api.post<{ otpRequired: true; email: string; message: string }>('/api/auth/login', { email, password })
}

export async function signup(name: string, email: string, password: string) {
  return api.post<{ message: string }>('/api/auth/signup/request-otp', { name, email, password })
}

export async function verifyEmailOtp(email: string, code: string, purpose: 'signup' | 'login') {
  return api.post<{ user: SessionUser }>('/api/auth/verify-otp', { email, code, purpose })
}

export async function verifyAccountOtp(email: string, code: string, purpose: 'password-change' | 'email-verification') {
  return api.post<{ success: boolean; passwordChanged?: boolean; emailVerified?: boolean; message: string }>('/api/auth/verify-otp', { email, code, purpose })
}

export async function requestPasswordChangeOtp(currentPassword: string, newPassword: string) {
  return api.post<{ message: string }>('/api/auth/password-change/request-otp', { currentPassword, newPassword })
}

export async function requestEmailVerificationOtp() {
  return api.post<{ message: string; alreadyVerified?: boolean }>('/api/auth/email-verification/request-otp', {})
}

export async function requestPasswordReset(email: string) {
  return api.post<{ success: boolean; message: string }>('/api/auth/forgot-password', { email })
}

export async function completePasswordReset(email: string, code: string, newPassword: string) {
  return api.post<{ success: boolean; passwordReset?: boolean; message: string }>('/api/auth/verify-otp', {
    email,
    code,
    purpose: 'password-reset',
    newPassword,
  })
}

export async function validatePasswordResetToken(token: string) {
  return api.get<{ valid: boolean; error?: string }>(`/api/auth/reset-password?token=${encodeURIComponent(token)}`)
}

export async function resetPassword(token: string, newPassword: string) {
  return api.post<{ success: boolean; message: string }>('/api/auth/reset-password', { token, newPassword })
}

export async function logout() {
  try {
    await api.post('/api/auth/logout')
  } finally {
    tokenCache = null
  }
}
