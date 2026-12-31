/**
 * NEXUS AI — Rate limiting & abuse control
 * =======================================
 * Two layers:
 *   1. Distributed (Upstash Redis REST) jab `UPSTASH_REDIS_REST_URL` +
 *      `UPSTASH_REDIS_REST_TOKEN` set ho — serverless par asli protection.
 *   2. In-memory fallback (per instance) — bina Redis ke bhi basic shield.
 *
 * Fail-closed on sensitive endpoints (auth, payments) jab Redis configured
 * ho par down ho — warna brute-force ka mauka milta hai.
 */

import { createHash } from 'crypto'

export type RateRule = { limit: number; windowMs: number }

export const RATE_RULES = {
  auth: { limit: 8, windowMs: 60_000 }, // 8/min per IP — login/signup/reset
  otpRequest: { limit: 4, windowMs: 10 * 60_000 }, // 4 OTP emails per 10 minutes
  otpVerify: { limit: 10, windowMs: 10 * 60_000 }, // 10 code attempts per 10 minutes
  chat: { limit: 30, windowMs: 60_000 }, // 30/min per IP
  tools: { limit: 15, windowMs: 60_000 }, // 15/min per IP
  upload: { limit: 10, windowMs: 60_000 },
  admin: { limit: 60, windowMs: 60_000 },
  general: { limit: 120, windowMs: 60_000 },
} satisfies Record<string, RateRule>

export type RateResult = {
  allowed: boolean
  remaining: number
  resetAt: number
  limit: number
  backend: 'redis' | 'memory'
}

const memory = new Map<string, { count: number; resetAt: number }>()

function memoryLimit(key: string, rule: RateRule): RateResult {
  const now = Date.now()
  const record = memory.get(key)
  if (!record || record.resetAt <= now) {
    const resetAt = now + rule.windowMs
    memory.set(key, { count: 1, resetAt })
    if (memory.size > 20_000) {
      for (const [k, v] of memory.entries()) if (v.resetAt <= now) memory.delete(k)
    }
    return { allowed: true, remaining: rule.limit - 1, resetAt, limit: rule.limit, backend: 'memory' }
  }
  if (record.count >= rule.limit) {
    return { allowed: false, remaining: 0, resetAt: record.resetAt, limit: rule.limit, backend: 'memory' }
  }
  record.count += 1
  return {
    allowed: true,
    remaining: rule.limit - record.count,
    resetAt: record.resetAt,
    limit: rule.limit,
    backend: 'memory',
  }
}

function redisConfigured(): boolean {
  return Boolean(
    (process.env.UPSTASH_REDIS_REST_URL || '').trim() &&
      (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim(),
  )
}

/** Key ko hash kar do — Redis me PII (IP/email) plaintext na jaye. */
export function hashKey(parts: string): string {
  return createHash('sha256').update(parts).digest('hex').slice(0, 40)
}

async function upstash(command: unknown[]): Promise<any> {
  const url = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '')
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || ''
  const res = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([command]),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`upstash-${res.status}`)
  const data = await res.json()
  return data?.[0]?.result
}

/**
 * Fixed-window counter. `failClosed` = sensitive routes.
 */
export async function rateLimit(
  key: string,
  rule: RateRule,
  options: { failClosed?: boolean } = {},
): Promise<RateResult> {
  if (!redisConfigured()) return memoryLimit(key, rule)

  const safeKey = `rl:${hashKey(key)}`
  const windowSec = Math.max(1, Math.round(rule.windowMs / 1000))

  try {
    const count = Number(await upstash(['INCR', safeKey]))
    if (count === 1) await upstash(['EXPIRE', safeKey, windowSec])
    const ttl = Number(await upstash(['TTL', safeKey]))
    const resetAt = Date.now() + Math.max(0, ttl) * 1000
    return {
      allowed: count <= rule.limit,
      remaining: Math.max(0, rule.limit - count),
      resetAt,
      limit: rule.limit,
      backend: 'redis',
    }
  } catch {
    if (options.failClosed) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: Date.now() + rule.windowMs,
        limit: rule.limit,
        backend: 'redis',
      }
    }
    return memoryLimit(key, rule)
  }
}

export function rateLimitHeaders(result: RateResult): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  }
}

export function tooManyResponse(result: RateResult, message: string): Response {
  return Response.json(
    { error: message, response: message, retryAfter: Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000)) },
    { status: 429, headers: { ...rateLimitHeaders(result), 'Retry-After': String(Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000))) } },
  )
}
