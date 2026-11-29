'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Activity,
  ArrowUpRight,
  Clock,
  Crown,
  Download,
  MessageSquare,
  RefreshCw,
  Settings,
  Sparkles,
  User,
} from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { getSessionUser, type SessionUser } from '@/lib/session'
import { browserTimeZone, dateKeyInZone } from '@/lib/localDay'
import { formatClock } from '@/lib/clock'
import { LOGGED_IN_CHATS_PER_DAY } from '@/lib/userQuota'

const GUEST_MAX = 6

type ChatMessage = {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

type ChatSession = {
  id: string
  title: string
  date: Date
  messages: ChatMessage[]
}

function hydrateMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return []
  const out: ChatMessage[] = []
  raw.forEach((item, index) => {
    if (!item || typeof item !== 'object') return
    const row = item as Record<string, unknown>
    const content = typeof row.content === 'string' ? row.content : ''
    if (!content.trim()) return
    out.push({
      id: String(row.id || `m-${index}`),
      role: row.role === 'assistant' ? 'assistant' : 'user',
      content,
      timestamp: row.timestamp ? new Date(String(row.timestamp)) : new Date(),
    })
  })
  return out
}

function loadSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem('nexus_sessions')
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .map((row: Record<string, unknown>, index: number) => ({
        id: String(row.id || `c-${index}`),
        title: String(row.title || 'New Chat'),
        date: new Date(String(row.date || Date.now())),
        messages: hydrateMessages(row.messages),
      }))
      .filter((row: ChatSession) => row.id)
  } catch {
    return []
  }
}

function readGuestCount() {
  const today = dateKeyInZone(browserTimeZone())
  const stamped = localStorage.getItem('nexus_guest_quota')
  if (stamped) {
    const [date, raw] = stamped.split(':')
    if (date === today) {
      const n = parseInt(raw, 10)
      return Number.isFinite(n) && n >= 0 ? n : 0
    }
    return 0
  }
  const legacy = parseInt(localStorage.getItem('nexus_chat_count') || '0', 10)
  return Number.isFinite(legacy) && legacy >= 0 ? legacy : 0
}

function readPlan(): 'Free' | 'Pro' {
  try {
    const raw = localStorage.getItem('nexus_subscription')
    if (!raw) return 'Free'
    const parsed = JSON.parse(raw) as { plan?: string; status?: string }
    if (parsed.plan === 'pro' || parsed.plan === 'Pro') return 'Pro'
  } catch {
    /* ignore */
  }
  return 'Free'
}

function ago(date: Date) {
  const s = Math.max(0, (Date.now() - date.getTime()) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [guestCount, setGuestCount] = useState(0)
  const [plan, setPlan] = useState<'Free' | 'Pro'>('Free')
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('week')
  const [now, setNow] = useState(() => new Date())
  const [tick, setTick] = useState(0)

  const tz = browserTimeZone()
  const todayKey = dateKeyInZone(tz, now)

  const refresh = useCallback(() => {
    setUser(getSessionUser())
    setSessions(loadSessions())
    setGuestCount(readGuestCount())
    setPlan(readPlan())
    setNow(new Date())
    setTick((n) => n + 1)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const loggedIn = Boolean(user)
  const maxToday = loggedIn ? LOGGED_IN_CHATS_PER_DAY : GUEST_MAX

  const userMessages = useMemo(
    () => sessions.flatMap((session) => session.messages.filter((m) => m.role === 'user')),
    [sessions, tick],
  )

  const chatsToday = loggedIn
    ? userMessages.filter((m) => dateKeyInZone(tz, m.timestamp) === todayKey).length
    : guestCount
  const remaining = Math.max(0, maxToday - chatsToday)

  const chart = useMemo(() => {
    const buckets: { label: string; key: string; count: number }[] = []
    if (period === 'year') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now)
        d.setMonth(d.getMonth() - i, 1)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        buckets.push({
          label: d.toLocaleDateString(undefined, { month: 'short' }),
          key,
          count: 0,
        })
      }
      for (const msg of userMessages) {
        const key = `${msg.timestamp.getFullYear()}-${String(msg.timestamp.getMonth() + 1).padStart(2, '0')}`
        const hit = buckets.find((b) => b.key === key)
        if (hit) hit.count += 1
      }
    } else {
      const days = period === 'week' ? 7 : 30
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now)
        d.setDate(d.getDate() - i)
        const key = dateKeyInZone(tz, d)
        buckets.push({
          label:
            period === 'week'
              ? d.toLocaleDateString(undefined, { weekday: 'short' })
              : String(d.getDate()),
          key,
          count: 0,
        })
      }
      for (const msg of userMessages) {
        const key = dateKeyInZone(tz, msg.timestamp)
        const hit = buckets.find((b) => b.key === key)
        if (hit) hit.count += 1
      }
    }
    return buckets
  }, [period, userMessages, now, tz])

  const maxBar = Math.max(1, ...chart.map((d) => d.count))
  const clock = formatClock(now, tz)

  const openSession = (id: string) => {
    try {
      sessionStorage.setItem('nexus_open_session', id)
    } catch {
      /* ignore */
    }
    router.push('/chat')
  }

  const exportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      timeZone: tz,
      user: user ? { name: user.name, email: user.email } : null,
      sessions,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'nexus-dashboard.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl px-3 py-5 sm:px-4 sm:py-8 md:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-white sm:text-3xl">Dashboard</h1>
            <p className="mt-1 text-sm text-gray-400">
              {loggedIn ? `Live for ${user?.name || user?.email}` : 'Guest view — login to keep chats'}
            </p>
            <p className="mt-2 flex items-center gap-2 text-sm text-white">
              <Clock className="h-4 w-4 text-gray-400" />
              <span className="tabular-nums">{clock}</span>
              <span className="text-gray-500">· {tz}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              className="liquid-glass inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm text-white"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <Link
              href="/chat"
              className="liquid-glass-primary inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-black"
            >
              <Sparkles className="h-4 w-4" />
              Open Chat
            </Link>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <article className="liquid-panel rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-gray-400">Chats today</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-white sm:text-3xl">
              {chatsToday}
              <span className="text-base font-medium text-gray-500"> / {maxToday}</span>
            </p>
            <p className="mt-2 text-xs text-gray-500">Resets at local midnight</p>
          </article>
          <article className="liquid-panel rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-gray-400">Left today</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-white sm:text-3xl">{remaining}</p>
            <p className="mt-2 text-xs text-gray-500">{loggedIn ? 'Signed-in cap' : 'Guest cap'}</p>
          </article>
          <article className="liquid-panel rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-gray-400">Conversations</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-white sm:text-3xl">{sessions.length}</p>
            <p className="mt-2 text-xs text-gray-500">{userMessages.length} messages sent</p>
          </article>
          <article className="liquid-panel rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-gray-400">Plan</p>
            <p className="mt-2 text-2xl font-bold text-white sm:text-3xl">{plan}</p>
            <Link href="/pricing" className="mt-2 inline-flex items-center gap-1 text-xs text-amber-200">
              View plans <ArrowUpRight className="h-3 w-3" />
            </Link>
          </article>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <section className="liquid-panel rounded-2xl p-4 sm:p-6 lg:col-span-2">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-white">Your chat volume</h2>
                <p className="text-sm text-gray-400">Live from this account on this device</p>
              </div>
              <div className="flex rounded-full border border-[#2a2a2a] p-1">
                {(['week', 'month', 'year'] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPeriod(item)}
                    className={`h-9 min-w-[4.2rem] rounded-full px-3 text-sm capitalize ${
                      period === item ? 'bg-white text-black' : 'text-gray-300'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex h-44 items-end gap-1 sm:h-52 sm:gap-1.5">
              {chart.map((bar) => (
                <div key={bar.key} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <div className="flex h-36 w-full items-end sm:h-44">
                    <div
                      className="w-full rounded-t bg-white"
                      style={{ height: `${Math.max(bar.count ? 8 : 2, (bar.count / maxBar) * 100)}%`, opacity: bar.count ? 1 : 0.18 }}
                      title={`${bar.label}: ${bar.count}`}
                    />
                  </div>
                  <span className="max-w-full truncate text-[10px] text-gray-500">{bar.label}</span>
                </div>
              ))}
            </div>
            {!userMessages.length && (
              <p className="mt-3 text-center text-sm text-gray-500">No messages yet. Open Chat to start.</p>
            )}
          </section>

          <section className="liquid-panel rounded-2xl p-4 sm:p-6">
            <h2 className="mb-4 font-semibold text-white">Quick actions</h2>
            <div className="flex flex-col gap-2">
              <Link href="/chat" className="liquid-glass-primary inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-black">
                <MessageSquare className="h-4 w-4" />
                New chat
              </Link>
              <Link href="/profile" className="liquid-glass inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm text-white">
                <User className="h-4 w-4" />
                Profile
              </Link>
              <Link href="/settings" className="liquid-glass inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm text-white">
                <Settings className="h-4 w-4" />
                Settings
              </Link>
              <Link href="/pricing" className="liquid-glass inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm text-white">
                <Crown className="h-4 w-4" />
                Upgrade
              </Link>
              <button
                type="button"
                onClick={exportData}
                className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-left text-sm text-gray-300"
              >
                <Download className="h-4 w-4" />
                Export my chats
              </button>
            </div>
          </section>
        </div>

        <section className="liquid-panel overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-6">
            <div>
              <h2 className="font-semibold text-white">Recent chats</h2>
              <p className="text-sm text-gray-400">Tap a thread to open it</p>
            </div>
            <Activity className="h-5 w-5 text-gray-500" />
          </div>
          {sessions.length === 0 ? (
            <div className="px-4 py-10 text-center sm:px-6">
              <p className="text-sm text-gray-400">No saved chats yet.</p>
              <Link href="/chat" className="mt-3 inline-flex text-sm font-medium text-white underline">
                Start chatting
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {sessions.slice(0, 12).map((session) => (
                <li key={session.id}>
                  <button
                    type="button"
                    onClick={() => openSession(session.id)}
                    className="flex w-full min-h-[52px] items-center gap-3 px-4 py-3 text-left sm:px-6"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-black">
                      {(session.title || 'N').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{session.title || 'New Chat'}</p>
                      <p className="text-xs text-gray-500">
                        {session.messages.length} messages · {ago(session.date)}
                      </p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-gray-500" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
