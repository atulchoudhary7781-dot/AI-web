/**
 * NEXUS AI — Request identity (server only)
 * =========================================
 * Ek hi source of truth:
 *   1. httpOnly session cookie (asli login)
 *   2. legacy `x-user-email` header — sirf tab jab DB configured NA ho
 *      (guest/demo mode), aur sirf `anonymousUser()` se allowed routes par.
 *
 * Admin / profile / subscription / payment routes legacy header accept
 * NAHI karte — unke liye `requireUser()` / `requireAdmin()` use karo.
 */

import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { dbConfigured } from './env'
import { getSessionUser, type AuthUser } from './authSession'
import { normalizeEmail } from './userQuota'

export type Identity =
  | { kind: 'user'; user: AuthUser }
  | { kind: 'guest'; email: string | null }

export function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim().slice(0, 60) || 'unknown'
  const realIp = request.headers.get('x-real-ip')
  return (realIp || 'unknown').trim().slice(0, 60)
}

/** Identify the caller. Session cookie wins; header fallback is guest-only. */
export async function identify(request: NextRequest): Promise<Identity> {
  const user = await getSessionUser(request.headers.get('cookie'))
  if (user) return { kind: 'user', user }

  const legacy = normalizeEmail(request.headers.get('x-user-email'))
  return { kind: 'guest', email: dbConfigured() ? null : legacy }
}

/** Auth required. Returns NextResponse (401) on failure so routes can `return`. */
export async function requireUser(
  request: NextRequest,
): Promise<{ ok: true; user: AuthUser } | { ok: false; response: NextResponse }> {
  const user = await getSessionUser(request.headers.get('cookie'))
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Login required' }, { status: 401 }),
    }
  }
  return { ok: true, user }
}

/** Admin required — role DB se aata hai, client se kabhi nahi. */
export async function requireAdmin(
  request: NextRequest,
): Promise<{ ok: true; user: AuthUser } | { ok: false; response: NextResponse }> {
  const user = await getSessionUser(request.headers.get('cookie'))
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: 'Login required' }, { status: 401 }) }
  }
  if (user.role !== 'admin') {
    return { ok: false, response: NextResponse.json({ error: 'Admin access required' }, { status: 403 }) }
  }
  return { ok: true, user }
}

/**
 * Demo/guest identity for non-sensitive routes (chat quota, history sync
 * when DB is absent). Never use for admin/profile/payments.
 */
export function anonymousUser(request: NextRequest): string | null {
  if (dbConfigured()) return null
  return normalizeEmail(request.headers.get('x-user-email'))
}
