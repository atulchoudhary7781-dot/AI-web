import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/authSession'
import { verifyCsrf } from '@/lib/csrf'
import { dbConfigured } from '@/lib/env'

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
  return dbConfigured()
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
  // Identity sirf session cookie se — query me email bhej ke kisi ka history padhna band.
  const authUser = await getSessionUser(request.headers.get('cookie'))
  if (!authUser) return NextResponse.json({ sessions: null, synced: false }, { status: 401 })
  const db = await loadDb()
  if (!db) return NextResponse.json({ sessions: null, synced: false })
  try {
    const user = await db.user.findUnique({
      where: { id: authUser.id },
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
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response

  const authUser = await getSessionUser(request.headers.get('cookie'))
  if (!authUser) return NextResponse.json({ ok: false, synced: false }, { status: 401 })

  const body = await request.json().catch(() => null)
  const sessions = clipSessions(body?.sessions)
  const db = await loadDb()
  if (!db) return NextResponse.json({ ok: true, synced: false })
  try {
    const user = { id: authUser.id }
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
