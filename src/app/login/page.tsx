'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2, Sparkles } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { saveSessionUser } from '@/lib/session'
import { login } from '@/lib/apiClient'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!email.trim()) {
      setError('Email is required')
      return
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address')
      return
    }
    if (!password || password.length < 4) {
      setError('Password must be at least 4 characters')
      return
    }

    setIsLoading(true)
    try {
      const { user } = await login(email.trim(), password)
      saveSessionUser({ name: user.name || email.split('@')[0], email: user.email, role: user.role })
      // Admin ho to seedha admin panel
      router.push(user.role === 'admin' ? '/admin' : '/home')
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-8 sm:py-14">
        <div className="liquid-panel rounded-2xl p-5 sm:p-8">
          <Link
            href="/home"
            className="liquid-glass-primary mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-2xl sm:h-14 sm:w-14"
            aria-label="NEXUS AI home"
          >
            <Sparkles className="h-5 w-5" />
          </Link>

          <h1 className="text-center text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Log in
          </h1>
          <p className="mt-2 text-center text-sm text-slate-400">
            Welcome back to NEXUS AI
          </p>

          {error && (
            <p
              className="mt-5 rounded-xl border border-[#3a1a1a] bg-[#1a0a0a] px-4 py-3 text-sm text-red-400"
              role="alert"
            >
              {error}
            </p>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-white">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                required
                autoComplete="email"
                autoFocus
                className="input-dark"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-white">Password</span>
              <span className="relative block">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  required
                  autoComplete="current-password"
                  className="input-dark with-icon-right"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-slate-400"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>

            <button
              type="submit"
              disabled={isLoading}
              className="liquid-glass-primary mt-2 flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:opacity-70"
            >
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Log in'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-400">
            New here?{' '}
            <Link href="/signup" className="font-semibold text-white underline underline-offset-2">
              Create account
            </Link>
          </p>
        </div>

        <p className="mt-5 text-center text-sm text-slate-400">
          Or{' '}
          <Link href="/chat" className="font-medium text-white underline underline-offset-2">
            continue as guest
          </Link>
          {' · '}
          6 chats a day
        </p>
      </main>
    </div>
  )
}
