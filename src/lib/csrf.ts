/**
 * NEXUS AI — CSRF double-submit protection
 * =======================================
 * - Token httpOnly **nahi** hota (JS ko readable chahiye), par session se
 *   HMAC-signed hai, so client usko forge nahi kar sakta.
 * - Har state-changing API (POST/PUT/PATCH/DELETE) ko `X-CSRF-Token` header
 *   chahiye jo cookie ke saath match kare.
 * - Saath me Origin/Referer same-origin check — defence in depth.
 */

import { createHmac, timingSafeEqual } from 'crypto'
import type { NextRequest } from 'next/server'
import { requireSecret, appUrl } from './env'
import { readCookie, newSessionToken } from './authSession'

import { CSRF_COOKIE, CSRF_HEADER } from './csrfConstants'

export { CSRF_COOKIE, CSRF_HEADER }
const CSRF_TTL_MS = 12 * 60 * 60 * 1000

export type CsrfResult =
  | { ok: true; token: string; cookie?: string }
  | { ok: false; response: Response }

function sign(value: string): string {
  return createHmac('sha256', requireSecret('SESSION_SECRET'))
    .update(`csrf|${value}`)
    .digest('base64url')
    .slice(0, 32)
}

function makeToken(): string {
  const nonce = newSessionToken().slice(0, 32)
  return `${nonce}.${sign(nonce)}`
}

function validToken(token: string): boolean {
  const [nonce, sig] = token.split('.')
  if (!nonce || !sig || nonce.length !== 32) return false
  const expected = sign(nonce)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

function csrfCookie(token: string): string {
  const secure = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
  const attrs = [
    `${CSRF_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${CSRF_TTL_MS / 1000}`,
  ]
  if (secure) attrs.push('Secure')
  return attrs.join('; ')
}

/** GET /api/auth/csrf ke liye — token issue karo (idempotent nahi, naya token). */
export function issueCsrfToken(): { token: string; cookie: string } {
  const token = makeToken()
  return { token, cookie: csrfCookie(token) }
}

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  const referer = request.headers.get('referer')
  const allowed = new Set<string>()
  try {
    allowed.add(new URL(appUrl()).origin)
  } catch {
    /* ignore */
  }
  try {
    allowed.add(request.nextUrl.origin)
  } catch {
    /* ignore */
  }

  if (origin) return allowed.has(origin)
  if (referer) {
    try {
      return allowed.has(new URL(referer).origin)
    } catch {
      return false
    }
  }
  // Same-origin fetch from older browsers may omit both; cookie check still applies.
  return true
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Verify a state-changing request.
 * Returns `{ ok: true, token, cookie }` — `cookie` present ho to response par
 * Set-Cookie lagana chahiye (first visit / rotation).
 */
export function verifyCsrf(request: NextRequest): CsrfResult {
  if (SAFE_METHODS.has(request.method)) {
    return { ok: true, token: '' }
  }

  if (!sameOrigin(request)) {
    return {
      ok: false,
      response: Response.json({ error: 'Cross-origin request blocked' }, { status: 403 }),
    }
  }

  const headerToken = (request.headers.get(CSRF_HEADER) || '').trim()
  const cookieToken = readCookie(request.headers.get('cookie'), CSRF_COOKIE) || ''

  if (headerToken && cookieToken && headerToken === cookieToken && validToken(headerToken)) {
    return { ok: true, token: headerToken }
  }

  // Pehli baar client ke paas token hi nahi — naya issue karke bata do.
  if (!cookieToken && !headerToken) {
    const issued = issueCsrfToken()
    return {
      ok: false,
      response: Response.json(
        { error: 'CSRF token missing. Retry after refreshing the token.', code: 'csrf_missing' },
        { status: 403, headers: { 'Set-Cookie': issued.cookie } },
      ),
    }
  }

  return {
    ok: false,
    response: Response.json({ error: 'Invalid CSRF token' }, { status: 403 }),
  }
}
