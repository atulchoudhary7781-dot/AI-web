/**
 * NEXUS AI — Account helpers (password hashing, lookup)
 * ====================================================
 * - bcrypt (cost 12) — `bcryptjs` already dependency me hai.
 * - Password kabhi log/response/email me nahi jaata.
 * - Timing attack se bachne ke liye unknown email par bhi dummy compare.
 */

import bcrypt from 'bcryptjs'
import { dbConfigured } from './env'

const BCRYPT_ROUNDS = 12
// Pre-computed dummy hash so unknown-email logins take similar time.
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEe.eS7XWlqBqX6b9ZbKX1kQ0Yq0Z5Xq0Ze'

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) {
    await bcrypt.compare(password, DUMMY_HASH).catch(() => false)
    return false
  }
  try {
    return await bcrypt.compare(password, hash)
  } catch {
    return false
  }
}

type DbUser = {
  id: string
  email: string
  name: string | null
  password: string | null
  role: string
  emailVerified: boolean
  subscriptionPlan: string | null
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

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const db = await loadDb()
  if (!db) return null
  try {
    return (await db.user.findUnique({ where: { email } })) as DbUser | null
  } catch {
    return null
  }
}

export async function createUser(input: {
  email: string
  name: string
  passwordHash: string
  emailVerified?: boolean
}): Promise<DbUser | null> {
  const db = await loadDb()
  if (!db) throw new Error('database-required')

  // Advisory transaction lock makes first-admin bootstrap race-safe across instances.
  return (await db.$transaction(async (tx: any) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(746582103)::text`
    const adminCount = await tx.user.count({ where: { role: 'admin' } })
    return tx.user.create({
      data: {
        email: input.email,
        name: input.name,
        password: input.passwordHash,
        role: adminCount === 0 ? 'admin' : 'user',
        emailVerified: input.emailVerified ?? false,
        emailVerifiedAt: input.emailVerified ? new Date() : null,
      },
    })
  })) as DbUser
}

export type PublicUser = {
  id: string
  email: string
  name: string | null
  role: 'user' | 'admin'
  plan: string
  emailVerified: boolean
}

export function toPublicUser(user: DbUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role === 'admin' ? 'admin' : 'user',
    plan: user.subscriptionPlan || 'free',
    emailVerified: Boolean(user.emailVerified),
  }
}
