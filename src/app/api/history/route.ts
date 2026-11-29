import { NextRequest, NextResponse } from 'next/server'
import { normalizeEmail } from '@/lib/userQuota'

type StoredMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  fileName?: string
}

type StoredSession = {
  id: string
  title: string
  date: string
  messages: StoredMessage[]
}

function dbEnabled() {
  const url = process.env.DATABASE_URL || ''
  if (!url) return false
  const lower = url.toLowerCase()
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) return false
  if (lower.includes('user:pass@')) return false
  return true
}

async function loadDb() {
  if (!dbEnabled()) return null
  try {
    const mod = await import('@/lib/db')
    return mod.db || null
  } catch {
    return null
  }
}

function clipSessions(input: unknown): StoredSession[] {
  if (!Array.isArray(input)) return []
  const out: StoredSession[] = []
  for (const row of input.slice(0, 50)) {
    if (!row || typeof row !== 'object') continue
    const item = row as Record<string, unknown>
    const id = String(item.id || '').slice(0, 80)
    if (!id) continue
    const messages: StoredMessage[] = []
    const rawMessages = Array.isArray(item.messages) ? item.messages : []
    for (const msg of rawMessages.slice(-40)) {
      if (!msg || typeof msg !== 'object') continue
      const m = msg as Record<string, unknown>
      const content = typeof m.content === 'string' ? m.content.slice(0, 8000) : ''
      if (!content.trim()) continue
      messages.push({
        id: String(m.id || `m-${messages.length}`).slice(0, 80),
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content,
        timestamp: String(m.timestamp || new Date().toISOString()).slice(0, 40),
        fileName: typeof m.fileName === 'string' ? m.fileName.slice(0, 180) : undefined,
      })
    }
    out.push({
      id,
      title: String(item.title || 'New Chat').slice(0, 80),
      date: String(item.date || new Date().toISOString()).slice(0, 40),
      messages,
    })
  }
  return out
}

export async function GET(request: NextRequest) {
  const email = normalizeEmail(request.nextUrl.searchParams.get('email'))
  if (!email) return NextResponse.json({ sessions: [], synced: false }, { status: 400 })
  const db = await loadDb()
  if (!db) return NextResponse.json({ sessions: null, synced: false })
  try {
    const user = await db.user.findUnique({
      where: { email },
      include: { chats: { orderBy: { updatedAt: 'desc' }, take: 50 } },
    })
    if (!user) return NextResponse.json({ sessions: [], synced: true })
    const sessions = clipSessions(
      user.chats.map((chat: { id: string; title: string; messages: unknown; updatedAt: Date }) => ({
        id: chat.id,
        title: chat.title,
        date: chat.updatedAt.toISOString(),
        messages: chat.messages,
      })),
    )
    return NextResponse.json({ sessions, synced: true })
  } catch {
    return NextResponse.json({ sessions: null, synced: false })
  }
}

export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const email = normalizeEmail(body?.email)
  if (!email) return NextResponse.json({ ok: false, synced: false }, { status: 400 })
  const sessions = clipSessions(body?.sessions)
  const db = await loadDb()
  if (!db) return NextResponse.json({ ok: true, synced: false })
  try {
    const user = await db.user.upsert({
      where: { email },
      create: { email, name: email.split('@')[0] },
      update: {},
    })
    await db.chat.deleteMany({ where: { userId: user.id } })
    if (sessions.length) {
      await db.chat.createMany({
        data: sessions.map((session) => ({
          id: session.id.slice(0, 64),
          userId: user.id,
          title: session.title,
          messages: session.messages,
        })),
      })
    }
    return NextResponse.json({ ok: true, synced: true })
  } catch {
    return NextResponse.json({ ok: true, synced: false })
  }
}
