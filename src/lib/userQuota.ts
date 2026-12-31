/**
 * NEXUS AI — Daily quota (server-authoritative)
 * ============================================
 * Guests: 6 chats/day per IP (signed cookie + Redis + memory max).
 * Users : 30 chats/day per user id (Redis/DB) — identity session se.
 *
 * Client-controlled email/body se quota **kabhi** decide nahi hota.
 */

import { createHmac, timingSafeEqual } from 'crypto'
import { dateKeyInZone } from '@/lib/localDay'
import { requireSecret } from '@/lib/env'
import { dbConfigured } from '@/lib/env'
import { rateLimit, hashKey } from '@/lib/rateLimit'

export const LOGGED_IN_CHATS_PER_DAY = 30
export const GUEST_CHATS_PER_DAY = 6

const GUEST_COOKIE = 'nexus_g'
const mem = new Map<string, { date: string; count: number }>()

export function utcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  if (email.length < 5 || email.length > 254) return null
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null
  return email
}

function sign(payload: string) {
  return createHmac('sha256', requireSecret('SESSION_SECRET'))
    .update(payload)
    .digest('hex')
    .slice(0, 32)
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null
  for (const part of header.split(';')) {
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

function parseSignedCount(raw: string | null): number {
  if (!raw) return 0
  const [date, countRaw, sig] = raw.split('.')
  if (!date || !countRaw || !sig) return 0
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 0
  const count = Number(countRaw)
  if (!Number.isFinite(count) || count < 0 || count > 100000) return 0
  if (!safeEqual(sig, sign(`${date}|${count}`))) return 0
  return date === utcDateKey() ? count : 0
}

function signedCountCookie(date: string, count: number): string {
  const sig = sign(`${date}|${count}`)
  const secure = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
  const attrs = [
    `${GUEST_COOKIE}=${encodeURIComponent(`${date}.${count}.${sig}`)}`,
    'Path=/',
    'Max-Age=172800',
    'SameSite=Lax',
    'HttpOnly',
  ]
  if (secure) attrs.push('Secure')
  return attrs.join('; ')
}

type QuotaOutcome = { allowed: boolean; used: number; max: number; cookie?: string }

/**
 * Guest quota — IP based. `ip` caller (route) deta hai, client se nahi.
 */
export async function consumeGuestChat(ip: string, cookieHeader: string | null): Promise<QuotaOutcome> {
  const today = utcDateKey()
  const fromCookie = parseSignedCount(readCookie(cookieHeader, GUEST_COOKIE))

  // Per-UTC-day key so the counter resets with the cookie.
  const redisKey = `guest:${hashKey(ip)}:${today}`
  const rl = await rateLimit(redisKey, {
    limit: GUEST_CHATS_PER_DAY + 1, // +1 so we can still write the "blocked" cookie
    windowMs: 24 * 60 * 60 * 1000,
  })
  const redisUsed = rl.limit - rl.remaining
  const used = Math.max(fromCookie, redisUsed)

  if (used > GUEST_CHATS_PER_DAY) {
    return {
      allowed: false,
      used: GUEST_CHATS_PER_DAY,
      max: GUEST_CHATS_PER_DAY,
      cookie: signedCountCookie(today, GUEST_CHATS_PER_DAY),
    }
  }

  return {
    allowed: true,
    used,
    max: GUEST_CHATS_PER_DAY,
    cookie: signedCountCookie(today, used),
  }
}

async function loadDb() {
  if (!dbConfigured()) return null
  try {
    const mod = await import('./db')
    return mod.db || null
  } catch {
    return null
  }
}

function timedOut<T>(promise: Promise<T>, ms: number) {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('quota-db-timeout')), ms)),
  ])
}

async function dbCount(userId: string, timeZone: string): Promise<number | null> {
  try {
    const db = await loadDb()
    if (!db) return null
    const user = await timedOut(
      db.user.findUnique({ where: { id: userId }, select: { chatsToday: true, lastChatResetDate: true } }),
      1200,
    )
    if (!user) return null
    const today = dateKeyInZone(timeZone)
    const lastKey = user.lastChatResetDate ? dateKeyInZone(timeZone, user.lastChatResetDate) : ''
    return lastKey === today ? user.chatsToday || 0 : 0
  } catch {
    return null
  }
}

async function dbWrite(userId: string, used: number) {
  const db = await loadDb()
  if (!db) return
  void timedOut(
    db.user.update({
      where: { id: userId },
      data: { chatsToday: used, lastChatResetDate: new Date() },
    }),
    1200,
  ).catch(() => {})
}

/**
 * Logged-in quota — user id (session) based. Email spoof se bypass nahi hota.
 */
export async function consumeLoggedInChat(
  userId: string,
  timeZone = 'UTC',
): Promise<QuotaOutcome> {
  const max = LOGGED_IN_CHATS_PER_DAY
  const today = dateKeyInZone(timeZone)
  const fromMem = mem.get(userId)?.date === today ? mem.get(userId)!.count : 0
  const fromDb = await dbCount(userId, timeZone)
  const current = Math.max(fromMem, fromDb ?? 0)

  if (current >= max) {
    mem.set(userId, { date: today, count: current })
    return { allowed: false, used: current, max }
  }

  const used = current + 1
  mem.set(userId, { date: today, count: used })
  await dbWrite(userId, used)
  return { allowed: true, used, max }
}
