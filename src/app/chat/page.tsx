'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Crown, LogIn, Menu, Sparkles, X } from 'lucide-react'
import { clearSessionUser, getSessionUser, saveSessionUser } from '@/lib/session'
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
  return raw
    .map((item, index) => {
      if (!item || typeof item !== 'object') return null
      const row = item as Record<string, unknown>
      const role = row.role === 'assistant' ? 'assistant' : 'user'
      const content = typeof row.content === 'string' ? row.content : ''
      if (!content.trim()) return null
      return {
        id: String(row.id || `m-${index}`),
        role,
        content,
        timestamp: row.timestamp ? new Date(String(row.timestamp)) : new Date(),
        fileName: typeof row.fileName === 'string' ? row.fileName : undefined,
      } satisfies ChatMessage
    })
    .filter((item): item is ChatMessage => Boolean(item))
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

  const canChat = isLoggedIn || chatCount < MAX_FREE_CHATS

  useEffect(() => {
    const session = getSessionUser()
    if (session) {
      setIsLoggedIn(true)
      setUser(session)
    }
    const savedChatCount = localStorage.getItem('nexus_chat_count')
    if (savedChatCount) {
      const parsed = parseInt(savedChatCount, 10)
      if (Number.isFinite(parsed) && parsed >= 0) setChatCount(parsed)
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
    if (!isLoggedIn || !historyReady) return
    try {
      localStorage.setItem('nexus_sessions', JSON.stringify(sessions.slice(0, 50)))
    } catch {
      /* quota */
    }
  }, [sessions, isLoggedIn, historyReady])

  const handleLogin = (userData: User) => {
    saveSessionUser(userData)
    setIsLoggedIn(true)
    setUser(userData)
    setShowAuthModal(false)
    setChatCount(0)
    localStorage.removeItem('nexus_chat_count')
  }

  const handleLogout = () => {
    setIsLoggedIn(false)
    setUser(null)
    setSessions([])
    setActiveSessionId(null)
    setChatCount(0)
    setChatEpoch((value) => value + 1)
    clearSessionUser()
    localStorage.removeItem('nexus_sessions')
    localStorage.removeItem('nexus_chat_count')
  }

  const handleGuestMessageSent = () => {
    if (isLoggedIn) return
    setChatCount((prev) => {
      const next = prev + 1
      localStorage.setItem('nexus_chat_count', String(next))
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
                Login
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
