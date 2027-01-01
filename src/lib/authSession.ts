/**
 * NEXUS AI — Server session (httpOnly cookie)
 * ===========================================
 * Design:
 *  - Cookie me sirf ek opaque random token jaata hai (koi email/role nahi).
 *  - DB me token ka SHA-256 hash + expiry store hota hai, plaintext nahi.
 *  - Client kabhi session ko "claim" nahi kar sakta — identity sirf isse aati hai.
 *  - Token rotate hota hai login par, delete logout par.
 *
 * Ye module sirf server par chalega (route handlers / middleware helpers).
 */

import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import { dbConfigured } from './env'

export const SESSION_COOKIE = 'nexus_session'
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 din
const SESSION_CACHE_MS = 30_000

export type AuthUser = {
  id: string
  email: string
  name: string | null
  role: 'user' | 'admin'
  plan: string
  emailVerified: boolean
}

type CacheRow = { user: AuthUser; expiresAt: number }

// Per-instance micro-cache — DB ko har request par nahi maarna.
const cache = new Map<string, CacheRow>()

export function newSessionToken(): string {
  return randomBytes(32).toString('hex')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function safeEqualHex(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8')
  const right = Buffer.from(b, 'utf8')
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

/** Cookie header se ek cookie value nikaalo (koi dependency nahi). */
export function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim()
    if (!trimmed.startsWith(`${name}=`)) continue
    try {
      return decodeURIComponent(trimmed.slice(name.length + 1))
    } catch {
      return null
    }
  }
  return null
}

export function sessionCookieHeader(token: string, maxAgeSeconds = SESSION_TTL_MS / 1000): string {
  const secure = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(maxAgeSeconds)}`,
  ]
  if (secure) attrs.push('Secure')
  return attrs.join('; ')
}

export function clearSessionCookieHeader(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`
}

type PrismaLike = {
  session: {
    findUnique: (args: any) => Promise<any>
    create: (args: any) => Promise<any>
    deleteMany: (args: any) => Promise<any>
    delete: (args: any) => Promise<any>
  }
  user: { findUnique: (args: any) => Promise<any>; update: (args: any) => Promise<any> }
}

async function loadDb(): Promise<PrismaLike | null> {
  if (!dbConfigured()) return null
  try {
    const mod = await import('./db')
    return (mod.db as unknown as PrismaLike) || null
  } catch {
    return null
  }
}

function toAuthUser(user: any): AuthUser {
  return {
    id: String(user.id),
    email: String(user.email),
    name: user.name ?? null,
    role: user.role === 'admin' ? 'admin' : 'user',
    plan: user.subscriptionPlan || 'free',
    emailVerified: Boolean(user.emailVerified),
  }
}

function withTimeout<T>(promise: Promise<T>, ms = 2500): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('session-db-timeout')), ms)),
  ])
}

/**
 * Session banão. `db.user` already verified ho (password check ke baad).
 * Returns cookie value + Set-Cookie header.
 */
export async function createSession(userId: string, meta?: { userAgent?: string; ip?: string }) {
  const db = await loadDb()
  if (!db) throw new Error('database-required')

  const token = newSessionToken()
  const now = Date.now()
  await withTimeout(
    db.session.create({
      data: {
        id: hashToken(token),
        userId,
        expiresAt: new Date(now + SESSION_TTL_MS),
        userAgent: (meta?.userAgent || '').slice(0, 200) || null,
        ip: (meta?.ip || '').slice(0, 60) || null,
      },
    }),
  )

  return { token, cookie: sessionCookieHeader(token), expiresAt: now + SESSION_TTL_MS }
}

/** Cookie se user resolve karo. Invalid/expired → null. */
export async function getSessionUser(cookieHeader: string | null): Promise<AuthUser | null> {
  const token = readCookie(cookieHeader, SESSION_COOKIE)
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null

  const id = hashToken(token)
  const cached = cache.get(id)
  const now = Date.now()
  if (cached && cached.expiresAt > now) return cached.user

  const db = await loadDb()
  if (!db) return null

  try {
    const row = await withTimeout(
      db.session.findUnique({ where: { id }, include: { user: true } }),
    )
    if (!row || !row.user) return null
    if (new Date(row.expiresAt).getTime() <= now) {
      void db.session.deleteMany({ where: { id } }).catch(() => {})
      cache.delete(id)
      return null
    }

    const user = toAuthUser(row.user)
    cache.set(id, { user, expiresAt: now + SESSION_CACHE_MS })
    return user
  } catch {
    return null
  }
}

/** Clear cached identity after security-sensitive account changes. */
export function invalidateUserSessionCache(userId: string) {
  for (const [key, row] of cache.entries()) {
    if (row.user.id === userId) cache.delete(key)
  }
}

/** Logout / token revoke. */
export async function destroySession(cookieHeader: string | null) {
  const token = readCookie(cookieHeader, SESSION_COOKIE)
  if (!token) return
  const id = hashToken(token)
  cache.delete(id)
  if (!/^[a-f0-9]{64}$/.test(token)) return
  const db = await loadDb()
  if (!db) return
  await db.session.deleteMany({ where: { id } }).catch(() => {})
}

/** Password change / account delete par sab tokens uda do. */
export async function destroyAllSessions(userId: string) {
  cache.clear()
  const db = await loadDb()
  if (!db) return
  await db.session.deleteMany({ where: { userId } }).catch(() => {})
}

/** Expired session rows cleanup (cron / lazy call). */
export async function purgeExpiredSessions() {
  const db = await loadDb()
  if (!db) return
  await db.session
    .deleteMany({ where: { expiresAt: { lt: new Date() } } })
    .catch(() => {})
}

export { safeEqualHex }
