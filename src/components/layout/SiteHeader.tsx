'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LogOut, Menu, Sparkles, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { clearSessionUser, saveSessionUser, type SessionUser } from '@/lib/session'
import { fetchMe, logout as serverLogout } from '@/lib/apiClient'
import { useUiLang } from '@/lib/uiLang'

function userInitial(user: SessionUser) {
  const source = (user.name || user.email || 'U').trim()
  const ch = Array.from(source)[0] || 'U'
  return ch.toUpperCase()
}

export default function SiteHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [user, setUser] = useState<SessionUser | null>(null)
  const [ready, setReady] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const { t } = useUiLang()
  const LINKS = [
    { href: '/home', label: t.home },
    { href: '/chat', label: t.chat },
    { href: '/pricing', label: t.pricing },
    { href: '/dashboard', label: t.dashboard },
    { href: '/settings', label: t.settings },
    { href: '/help', label: t.help },
  ]

  useEffect(() => {
    let cancelled = false
    fetchMe()
      .then(({ user: me }) => {
        if (cancelled) return
        if (me) {
          const cached: SessionUser = { name: me.name || me.email.split('@')[0], email: me.email, role: me.role }
          saveSessionUser(cached)
          setUser(cached)
        } else {
          clearSessionUser()
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    setMenuOpen(false)
    return () => {
      cancelled = true
    }
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onDoc = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onDoc)
    return () => document.removeEventListener('pointerdown', onDoc)
  }, [menuOpen])

  const logout = async () => {
    // Server session revoke (cookie clear server par hota hai)
    await serverLogout().catch(() => {})
    clearSessionUser()
    setUser(null)
    setMenuOpen(false)
    router.push('/home')
  }

  return (
    <header className="site-header sticky top-0 z-50 border-b">
      <div className="site-header-bar">
        <Link href="/home" className="flex shrink-0 items-center gap-2">
          <div className="liquid-glass-primary flex h-8 w-8 items-center justify-center rounded-xl sm:h-9 sm:w-9">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <span className="whitespace-nowrap font-display text-sm font-bold tracking-wide text-white sm:text-base">
            NEXUS <span className="gradient-text-nexus">AI</span>
          </span>
        </Link>

        <nav className="hidden items-center justify-center gap-1.5 justify-self-center lg:flex">
          {LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'liquid-glass rounded-full px-3.5 py-2 text-sm font-medium',
                  active ? 'text-amber-100' : 'text-slate-200'
                )}
              >
                {link.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          {ready && user ? (
            <div className="user-menu" ref={menuRef}>
              <button
                type="button"
                className="user-initial"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`${user.name || user.email} menu`}
                onClick={() => setMenuOpen((v) => !v)}
              >
                {userInitial(user)}
              </button>
              {menuOpen && (
                <div className="user-menu-panel" role="menu">
                  <Link
                    href="/profile"
                    role="menuitem"
                    className="user-menu-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <User className="h-4 w-4" />
                    {t.profile}
                  </Link>
                  <button type="button" role="menuitem" className="user-menu-item logout" onClick={logout}>
                    <LogOut className="h-4 w-4" />
                    {t.logout}
                  </button>
                </div>
              )}
            </div>
          ) : ready ? (
            <>
              <Link
                href="/login"
                className="liquid-glass rounded-full px-3 py-2 text-sm font-medium text-white sm:px-3.5"
              >
                {t.login}
              </Link>
              <Link
                href="/signup"
                className="liquid-glass-primary hidden rounded-full px-4 py-2 text-sm font-semibold text-black sm:inline-flex"
              >
                {t.getStarted}
              </Link>
            </>
          ) : (
            <span className="h-9 w-9" aria-hidden />
          )}
          <button
            className="flex h-11 w-11 items-center justify-center rounded-xl text-white lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="liquid-panel border-t border-white/10 px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-1.5">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="liquid-glass rounded-xl px-3 py-2.5 text-sm text-white"
              >
                {link.label}
              </Link>
            ))}
            {user && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  logout()
                }}
                className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-red-300"
              >
                {t.logout}
              </button>
            )}
            {!user && (
              <Link
                href="/signup"
                onClick={() => setOpen(false)}
                className="liquid-glass-primary mt-1 rounded-xl px-3 py-2.5 text-center text-sm font-semibold text-black sm:hidden"
              >
                {t.getStarted}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
