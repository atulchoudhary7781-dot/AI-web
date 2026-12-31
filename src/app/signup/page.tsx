'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Eye, EyeOff, Loader2, Sparkles } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { saveSessionUser } from '@/lib/session'
import { signup } from '@/lib/apiClient'

export default function SignupPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [agreedToTerms, setAgreedToTerms] = useState(false)

  const strength = !password
    ? 0
    : (password.length >= 6 ? 1 : 0) +
      (password.length >= 8 ? 1 : 0) +
      (/[A-Z]/.test(password) ? 1 : 0) +
      (/[0-9]/.test(password) ? 1 : 0)

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!name.trim()) {
      setError('Name is required')
      return
    }
    if (!email.trim()) {
      setError('Email is required')
      return
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address')
      return
    }
    if (!password || password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }
    if (!agreedToTerms) {
      setError('Please confirm you understand NEXUS AI can make mistakes')
      return
    }

    setIsLoading(true)
    try {
      const { user } = await signup(name.trim(), email.trim(), password)
      saveSessionUser({ name: user.name || '', email: user.email, role: user.role })
      router.push('/home')
    } catch (err: any) {
      setError(err?.message || 'Failed to create account')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-8 sm:py-12">
        <div className="liquid-panel rounded-2xl p-5 sm:p-8">
          <Link
            href="/home"
            className="liquid-glass-primary mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-2xl sm:h-14 sm:w-14"
            aria-label="NEXUS AI home"
          >
            <Sparkles className="h-5 w-5" />
          </Link>

          <h1 className="text-center text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Create account
          </h1>
          <p className="mt-2 text-center text-sm text-slate-400">
            Free · 30 chats a day after you join
          </p>

          {error && (
            <p
              className="mt-5 rounded-xl border border-[#3a1a1a] bg-[#1a0a0a] px-4 py-3 text-sm text-red-400"
              role="alert"
            >
              {error}
            </p>
          )}

          <form onSubmit={handleSignup} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-white">Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
                autoComplete="name"
                className="input-dark"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-white">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                required
                autoComplete="email"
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
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                  autoComplete="new-password"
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
              {password ? (
                <span className="mt-2 flex gap-1" aria-hidden>
                  {[1, 2, 3, 4].map((n) => (
                    <span
                      key={n}
                      className={`h-1 flex-1 rounded-full ${n <= strength ? 'bg-white' : 'bg-[#2a2a2a]'}`}
                    />
                  ))}
                </span>
              ) : null}
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-white">Confirm password</span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Type it again"
                required
                autoComplete="new-password"
                className="input-dark"
              />
            </label>

            <div className="flex w-full items-start gap-3 rounded-xl border border-[#2a2a2a] bg-[#111111] px-3 py-3">
              <button
                type="button"
                onClick={() => setAgreedToTerms((v) => !v)}
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                  agreedToTerms ? 'border-white bg-white' : 'border-[#555] bg-black'
                }`}
                aria-pressed={agreedToTerms}
                aria-label="Confirm you understand NEXUS AI can make mistakes"
              >
                {agreedToTerms ? <Check className="h-3 w-3 text-black" /> : null}
              </button>
              <p className="text-sm leading-5 text-slate-400">
                I understand{' '}
                <Link href="/accuracy" className="font-medium text-white underline underline-offset-2">
                  NEXUS AI can make mistakes
                </Link>
                . Check important info.
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading || !agreedToTerms}
              className="liquid-glass-primary mt-1 flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-400">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-white underline underline-offset-2">
              Log in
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
