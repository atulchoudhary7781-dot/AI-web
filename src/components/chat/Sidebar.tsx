'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useUiLang } from '@/lib/uiLang'
import {
  MessageSquare, Home, Settings, Plus, Trash2, X, User, History,
  Sparkles, LogIn, LogOut, Crown, HelpCircle, LayoutDashboard,
} from 'lucide-react'

interface ChatSession {
  id: string
  title: string
  date: Date
  messages: unknown[]
}

interface User {
  name: string
  email: string
}

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
  onToggle: () => void
  onNewChat: () => void
  sessions: ChatSession[]
  activeSessionId: string | null
  onSelectSession: (id: string) => void
  onDeleteSession: (id: string) => void
  onViewChange: (view: string) => void
  currentView: string
  isDarkMode: boolean
  onToggleTheme: () => void
  isLoggedIn?: boolean
  user?: User | null
  onLoginClick?: () => void
  onSignupClick?: () => void
  onLogoutClick: () => void
  chatCount?: number
  maxChats?: number
}

export default function Sidebar({
  isOpen,
  onClose,
  onNewChat,
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  onViewChange,
  isLoggedIn = false,
  user = null,
  onLogoutClick,
  chatCount = 0,
  maxChats = 6,
}: SidebarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { t } = useUiLang()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  const go = (href: string, view?: string) => {
    if (view) onViewChange(view)
    onClose()
    router.push(href)
  }

  const links = [
    { href: '/home', label: t.home, icon: Home },
    { href: '/chat', label: t.chat, icon: MessageSquare, view: 'chat' },
    { href: '/dashboard', label: t.dashboard, icon: LayoutDashboard },
    { href: '/settings', label: t.settings, icon: Settings },
    { href: '/help', label: t.help, icon: HelpCircle },
    ...(isLoggedIn ? [{ href: '/profile', label: t.profile, icon: User }] : []),
  ]

  const used = Math.min(chatCount, maxChats)
  const full = chatCount >= maxChats

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-40 bg-black/70" onClick={onClose} />
      )}

      <aside
        className={`nexus-sidebar flex h-full w-[min(18.5rem,88vw)] flex-col border-r border-[#2a2a2a] bg-black transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
        }`}
        style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
          <button type="button" onClick={() => go('/home')} className="flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white">
              <Sparkles className="h-4 w-4 text-black" />
            </span>
            <span className="truncate text-[15px] font-bold tracking-wide text-white">
              NEXUS <span className="text-gray-400">AI</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-white"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="shrink-0 space-y-2 px-3 pb-3">
          <button
            type="button"
            onClick={() => {
              onNewChat()
              onClose()
            }}
            className="liquid-glass-primary flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-black"
          >
            <Plus className="h-4 w-4" />
            {t.newChat}
          </button>
          <button
            type="button"
            onClick={() => go('/pricing')}
            className="flex h-11 w-full items-center gap-2 rounded-full border border-[#2a2a2a] px-4 text-sm font-medium text-white"
          >
            <Crown className="h-4 w-4" />
            <span className="flex-1 text-left">{t.upgradePro}</span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-black">{t.pro}</span>
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <p className="mb-1 px-3 pt-2 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
            {t.mainMenu}
          </p>
          <div className="space-y-0.5">
            {links.map((link) => {
              const Icon = link.icon
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
              return (
                <button
                  key={link.href}
                  type="button"
                  onClick={() => go(link.href, 'view' in link ? link.view : undefined)}
                  className={`flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm ${
                    active ? 'bg-[#1a1a1a] font-semibold text-white' : 'font-medium text-gray-300'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{link.label}</span>
                </button>
              )
            })}
          </div>

          {sessions.length > 0 && (
            <div className="mt-5">
              <div className="mb-1 flex items-center justify-between px-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{t.recentChats}</p>
                <span className="text-[10px] text-gray-500">{sessions.length}</span>
              </div>
              <div className="space-y-0.5">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onSelectSession(session.id)
                      onClose()
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onSelectSession(session.id)
                        onClose()
                      }
                    }}
                    className={`group flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm ${
                      activeSessionId === session.id ? 'bg-[#1a1a1a] text-white' : 'text-gray-300'
                    }`}
                  >
                    <History className="h-4 w-4 shrink-0 opacity-70" />
                    <span className="min-w-0 flex-1 truncate">{session.title || t.newChat}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteSession(session.id)
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-300 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      aria-label="Delete chat"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </nav>

        <div className="shrink-0 border-t border-[#2a2a2a] p-3">
          {isLoggedIn && user ? (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => go('/profile')}
                className="flex h-12 w-full items-center gap-3 rounded-xl px-2 text-left"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-black">
                  {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">{user.name || user.email}</span>
                  <span className="block truncate text-xs text-gray-500">{user.email}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLogoutClick()
                  onClose()
                }}
                className="flex h-11 w-full items-center gap-2 rounded-xl px-3 text-sm text-red-300"
              >
                <LogOut className="h-4 w-4" />
                {t.logout}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="px-1 pb-1">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-gray-400">Today</span>
                  <span className={`font-semibold tabular-nums ${full ? 'text-red-300' : 'text-white'}`}>
                    {used}/{maxChats}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#222]">
                  <div
                    className={`h-full rounded-full ${full ? 'bg-red-400' : 'bg-white'}`}
                    style={{ width: `${Math.min((used / maxChats) * 100, 100)}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => go('/login')}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#2a2a2a] text-sm font-medium text-white"
              >
                <LogIn className="h-4 w-4" />
                {t.login}
              </button>
              <button
                type="button"
                onClick={() => go('/signup')}
                className="liquid-glass-primary flex h-11 w-full items-center justify-center rounded-full text-sm font-semibold text-black"
              >
                {t.getStarted}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
