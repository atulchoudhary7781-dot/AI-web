'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Crown, LogIn, Menu, Sparkles, X } from 'lucide-react'
import { clearSessionUser, saveSessionUser } from '@/lib/session'
import { api, fetchMe, logout as serverLogout } from '@/lib/apiClient'
import { browserTimeZone, dateKeyInZone } from '@/lib/localDay'
import { useUiLang } from '@/lib/uiLang'
import Sidebar from '@/components/chat/Sidebar'
import FullScreenChat from '@/components/chat/FullScreenChat'
import AuthModal from '@/components/chat/AuthModal'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  fileName?: string
}

interface ChatSession {
  id: string
  title: string
  date: Date
  messages: ChatMessage[]
}

function titleFrom(messages: ChatMessage[]) {
  const first = messages.find((item) => item.role === 'user' && item.content.trim())
  if (!first) return 'New Chat'
  const text = first.content.trim().replace(/\s+/g, ' ')
  return text.length > 42 ? `${text.slice(0, 42)}…` : text
}

function hydrateMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return []
  const out: ChatMessage[] = []
  raw.forEach((item, index) => {
    if (!item || typeof item !== 'object') return
    const row = item as Record<string, unknown>
    const content = typeof row.content === 'string' ? row.content : ''
    if (!content.trim()) return
    const message: ChatMessage = {
      id: String(row.id || `m-${index}`),
      role: row.role === 'assistant' ? 'assistant' : 'user',
      content,
      timestamp: row.timestamp ? new Date(String(row.timestamp)) : new Date(),
    }
    if (typeof row.fileName === 'string' && row.fileName) message.fileName = row.fileName
    out.push(message)
  })
  return out
}

function loadSessions(): ChatSession[] {
  const read = (key: string) => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return []
      return parsed
        .map((row: Record<string, unknown>, index: number) => ({
          id: String(row.id || `c-${index}`),
          title: String(row.title || 'New Chat'),
          date: new Date(String(row.date || row.updatedAt || row.createdAt || Date.now())),
          messages: hydrateMessages(row.messages),
        }))
        .filter((row: ChatSession) => row.id)
    } catch {
      return []
    }
  }
  const current = read('nexus_sessions')
  if (current.length) return current.slice(0, 50)
  return read('nexus-chat-history').slice(0, 50)
}

function storeMessages(messages: ChatMessage[]): ChatMessage[] {
  return messages.map((item) => ({
    id: item.id,
    role: item.role,
    content: item.content,
    timestamp: item.timestamp,
    fileName: item.fileName,
  }))
}

interface User {
  name: string
  email: string
}

const MAX_FREE_CHATS = 6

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

function writeGuestCount(count: number) {
  const today = dateKeyInZone(browserTimeZone())
  localStorage.setItem('nexus_guest_quota', `${today}:${count}`)
  localStorage.setItem('nexus_chat_count', String(count))
}

function mergeSessions(local: ChatSession[], remote: unknown): ChatSession[] {
  const map = new Map<string, ChatSession>()
  const remoteList = Array.isArray(remote) ? remote : []
  for (const row of remoteList) {
    if (!row || typeof row !== 'object') continue
    const item = row as Record<string, unknown>
    const id = String(item.id || '')
    if (!id) continue
    map.set(id, {
      id,
      title: String(item.title || 'New Chat'),
      date: item.date ? new Date(String(item.date)) : new Date(),
      messages: hydrateMessages(item.messages),
    })
  }
  for (const session of local) {
    const prev = map.get(session.id)
    if (!prev || session.messages.length >= prev.messages.length) map.set(session.id, session)
  }
  return [...map.values()].sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 50)
}

export default function ChatPage() {
  const router = useRouter()
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [chatEpoch, setChatEpoch] = useState(0)
  const [chatCount, setChatCount] = useState(0)
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authModalReason, setAuthModalReason] = useState<'chat_limit' | 'file_attach'>('chat_limit')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [historyReady, setHistoryReady] = useState(false)
  const syncSkip = useRef(true)
  const { t } = useUiLang()

  const canChat = isLoggedIn || chatCount < MAX_FREE_CHATS

  useEffect(() => {
    // Auth truth sirf server se — localStorage cache ko "login" maan lena
    // pehle security hole tha.
    let cancelled = false
    fetchMe()
      .then(({ user: me }) => {
        if (cancelled) return
        if (me) {
          const display = { name: me.name || me.email.split('@')[0], email: me.email, role: me.role }
          saveSessionUser(display)
          setIsLoggedIn(true)
          setUser(display as User)
        } else {
          clearSessionUser()
          setIsLoggedIn(false)
          setUser(null)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setChatCount(readGuestCount())
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!isLoggedIn) {
      setHistoryReady(false)
      return
    }
    setSessions(loadSessions())
    setHistoryReady(true)
  }, [isLoggedIn])

  useEffect(() => {
    let id = ''
    try {
      id = sessionStorage.getItem('nexus_open_session') || ''
      if (id) sessionStorage.removeItem('nexus_open_session')
    } catch {
      return
    }
    if (!id) return
    setSessions(loadSessions())
    setActiveSessionId(id)
    setChatEpoch((value) => value + 1)
  }, [])

  useEffect(() => {
    if (!isLoggedIn || !historyReady) return
    try {
      localStorage.setItem('nexus_sessions', JSON.stringify(sessions.slice(0, 50)))
    } catch {
      /* quota */
    }
  }, [sessions, isLoggedIn, historyReady])

  useEffect(() => {
    if (!isLoggedIn || !historyReady) return
    let cancelled = false
    syncSkip.current = true
    fetch('/api/history', { credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !Array.isArray(data?.sessions) || !data.sessions.length) return
        setSessions((prev) => mergeSessions(prev, data.sessions))
      })
      .catch(() => {
        /* local history still works */
      })
      .finally(() => {
        if (!cancelled) syncSkip.current = false
      })
    return () => {
      cancelled = true
    }
  }, [isLoggedIn, user?.email, historyReady])

  useEffect(() => {
    if (!isLoggedIn || !historyReady || syncSkip.current) return
    if (!user?.email || sessions.length === 0) return
    const timer = window.setTimeout(() => {
      api.put('/api/history', { sessions }).catch(() => {
        /* keep local */
      })
    }, 900)
    return () => window.clearTimeout(timer)
  }, [sessions, isLoggedIn, historyReady, user?.email])

  const handleLogin = (userData: User) => {
    saveSessionUser(userData)
    setIsLoggedIn(true)
    setUser(userData)
    setShowAuthModal(false)
    setChatCount(0)
    localStorage.removeItem('nexus_chat_count')
    localStorage.removeItem('nexus_guest_quota')
  }

  const handleLogout = async () => {
    await serverLogout().catch(() => {})
    setIsLoggedIn(false)
    setUser(null)
    setSessions([])
    setActiveSessionId(null)
    setChatCount(0)
    setChatEpoch((value) => value + 1)
    clearSessionUser()
    localStorage.removeItem('nexus_sessions')
    localStorage.removeItem('nexus_chat_count')
    localStorage.removeItem('nexus_guest_quota')
  }

  const handleGuestMessageSent = () => {
    if (isLoggedIn) return
    setChatCount((prev) => {
      const next = prev + 1
      writeGuestCount(next)
      if (next >= MAX_FREE_CHATS) {
        setTimeout(() => {
          setAuthModalReason('chat_limit')
          setShowAuthModal(true)
        }, 400)
      }
      return next
    })
  }

  const handleNewChat = useCallback(() => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'New Chat',
      date: new Date(),
      messages: [],
    }
    setSessions((prev) => [newSession, ...prev])
    setActiveSessionId(newSession.id)
    setChatEpoch((value) => value + 1)
    setSidebarOpen(false)
  }, [])

  const handleSelectSession = useCallback((id: string) => {
    setActiveSessionId(id)
    setChatEpoch((value) => value + 1)
    setSidebarOpen(false)
  }, [])

  const handleDeleteSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((session) => session.id !== id))
    setActiveSessionId((current) => {
      if (current !== id) return current
      setChatEpoch((value) => value + 1)
      return null
    })
  }, [])

  const persistMessages = useCallback((msgs: ChatMessage[]) => {
    if (!isLoggedIn) return
    setActiveSessionId((currentId) => {
      const id = currentId || (msgs.length ? `c-${Date.now()}` : null)
      if (!id) return currentId
      setSessions((prev) => {
        const stored = storeMessages(msgs)
        const title = titleFrom(msgs)
        const exists = prev.some((session) => session.id === id)
        if (exists) {
          return prev.map((session) =>
            session.id === id
              ? { ...session, messages: stored, title: msgs.length ? title : session.title }
              : session
          )
        }
        if (!stored.length) return prev
        return [{ id, title, date: new Date(), messages: stored }, ...prev].slice(0, 50)
      })
      return id
    })
  }, [isLoggedIn])

  return (
    <div className="nexus-shell">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onToggle={() => setSidebarOpen((open) => !open)}
        onNewChat={handleNewChat}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onViewChange={() => {}}
        currentView="chat"
        isDarkMode
        onToggleTheme={() => {}}
        isLoggedIn={isLoggedIn}
        user={user}
        onLoginClick={() => router.push('/login')}
        onSignupClick={() => router.push('/signup')}
        onLogoutClick={handleLogout}
        chatCount={chatCount}
        maxChats={MAX_FREE_CHATS}
      />

      <div className="nexus-main">
        <header className="nexus-topbar">
          <div className="nexus-topbar-left">
            <button
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
              className={`liquid-glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                sidebarOpen ? 'rotate-90' : ''
              }`}
              title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {sidebarOpen ? (
                <X className="h-[18px] w-[18px] text-red-400" />
              ) : (
                <Menu className="h-[18px] w-[18px] text-amber-100" />
              )}
            </button>
            <button
              type="button"
              onClick={() => router.push('/chat')}
              className="flex shrink-0 items-center gap-2"
              title="Open chat"
            >
              <div className="liquid-glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                <Sparkles className="h-4 w-4 text-amber-100" />
              </div>
              <span className="hidden whitespace-nowrap text-[15px] font-semibold tracking-wide text-white min-[360px]:inline">
                NEXUS AI
              </span>
            </button>
          </div>

          <div className="nexus-topbar-right">
            {isLoggedIn ? (
              <Link
                href="/pricing"
                className="liquid-glass inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-white sm:px-4"
              >
                <Crown className="h-3.5 w-3.5 text-yellow-300" />
                PRO
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => router.push('/login')}
                className="liquid-glass inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-white sm:gap-2 sm:px-4"
              >
                <LogIn className="h-4 w-4" />
                {t.login}
              </button>
            )}
          </div>
        </header>

        <div className="nexus-content">
          <FullScreenChat
            key={chatEpoch}
            onToggleSidebar={() => setSidebarOpen((open) => !open)}
            onNewChat={handleNewChat}
            sessionId={activeSessionId || undefined}
            initialMessages={sessions.find((session) => session.id === activeSessionId)?.messages || []}
            onMessagesChange={persistMessages}
            isLoggedIn={isLoggedIn}
            canChat={canChat}
            onGuestMessageSent={handleGuestMessageSent}
            onLoginRequired={() => {
              setAuthModalReason('chat_limit')
              setShowAuthModal(true)
            }}
            onLoginClick={() => router.push('/login')}
            onSignupClick={() => router.push('/signup')}
            onSettingsClick={() => router.push('/settings')}
            userName={user?.name}
            userEmail={user?.email}
          />
        </div>
      </div>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onLogin={handleLogin}
        onSignup={handleLogin}
        chatCount={chatCount}
        maxChats={MAX_FREE_CHATS}
        reason={authModalReason}
      />
    </div>
  )
}
